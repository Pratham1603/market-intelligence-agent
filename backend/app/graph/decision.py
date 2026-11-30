"""Phase 4 — Jev Decision Engine node + iterate-if-needed routing.

Builds a state summary from the evidence, generates dynamic Jev questions (Phase 6), runs Jev, and
decides whether more research is needed (low confidence / thin evidence) or we can synthesize.
"""
from __future__ import annotations

from typing import Literal

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langchain_google_genai import ChatGoogleGenerativeAI

from app.config import settings
from app.graph.state import IntelligenceState
from app.prompts import DYNAMIC_QUESTIONS_SYSTEM, render_dynamic_questions_user
from app.schemas import DynamicQuestions, JevQuestionSpec
from app.tools.jev import run_decision

MAX_ITERATIONS = 1  # Conserve Laya trial credits (limits each query to 1 decision evaluation)
CONFIDENCE_FLOOR = 0.55  # below this on the "is this real" signal, we try one more research pass


async def _dynamic_questions(state: IntelligenceState, config: RunnableConfig) -> list[JevQuestionSpec]:
    """Phase 6: ask the LLM to propose 1-2 query-specific Jev questions."""
    try:
        llm = ChatGoogleGenerativeAI(
            model=settings.GEMINI_MODEL, google_api_key=settings.GEMINI_API_KEY, temperature=0.3, max_retries=5
        ).with_structured_output(DynamicQuestions)
        entities = (state.get("plan") or {}).get("entities", [])
        out: DynamicQuestions = await llm.ainvoke(
            [
                SystemMessage(content=DYNAMIC_QUESTIONS_SYSTEM),
                HumanMessage(content=render_dynamic_questions_user(state["query"], entities)),
            ],
            config,
        )
        return out.questions[:2]
    except Exception:
        return []


def _build_state_text(state: IntelligenceState) -> str:
    lines = [f"Question: {state['query']}", ""]
    lines.append("Evidence:")
    for e in state.get("evidence", [])[:40]:
        lines.append(f"- {e.get('claim')} [{e.get('source_type')}] ({e.get('source_url')})")
    contradictions = state.get("contradictions", [])
    if contradictions:
        lines.append("")
        lines.append("Contradictions:")
        lines.extend(f"- {c}" for c in contradictions)
    return "\n".join(lines)


async def decision_node(state: IntelligenceState, config: RunnableConfig) -> dict:
    iterations = state.get("iterations", 0) + 1
    specs = await _dynamic_questions(state, config)
    state_text = _build_state_text(state)

    decision, usage, jev_debug = await run_decision(state_text, specs)

    # Decide whether we still have gaps worth another research pass.
    gaps: list[str] = []
    if not state.get("evidence"):
        gaps.append("No evidence was extracted — need to find primary sources.")
    if decision.is_real_change is not None and 0.45 <= decision.is_real_change <= CONFIDENCE_FLOOR:
        gaps.append("The change could not be confirmed with confidence — find corroborating sources.")
    if decision.change_type_confidence is not None and decision.change_type_confidence < 0.5:
        gaps.append("The type of change is ambiguous — gather more specific evidence.")

    out = {
        "decisions": [decision.model_dump()],
        "research_gaps": gaps,
        "iterations": iterations,
        "jev_usage": usage,
        "jev_debug": jev_debug,
        "status": "deciding",
    }
    return out


def route_after_decision(state: IntelligenceState) -> Literal["researcher_model", "synthesizer"]:
    """Iterate-if-needed: loop back to research when there are gaps and we're under the cap."""
    gaps = state.get("research_gaps", [])
    iterations = state.get("iterations", 0)
    if gaps and iterations < MAX_ITERATIONS:
        return "researcher_model"
    return "synthesizer"


def gap_feedback_message(state: IntelligenceState) -> HumanMessage:
    gaps = "\n".join(f"- {g}" for g in state.get("research_gaps", []))
    return HumanMessage(
        content=f"Additional research needed to close these gaps:\n{gaps}\n"
        "Search and scrape to resolve them, then stop."
    )

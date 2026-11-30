"""Phase 5 — Synthesizer node.

Produces the final structured report (executive summary, key changes with impact, recommended
actions) from the evidence + Jev decision signals, via structured output.
"""
from __future__ import annotations

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langchain_google_genai import ChatGoogleGenerativeAI

from app.config import settings
from app.graph.guardrails import guard_output
from app.graph.state import IntelligenceState
from app.prompts import SYNTHESIZER_SYSTEM, render_synthesizer_user
from app.schemas import SynthesizedReport


async def synthesizer_node(state: IntelligenceState, config: RunnableConfig) -> dict:
    llm = ChatGoogleGenerativeAI(
        model=settings.GEMINI_MODEL, google_api_key=settings.GEMINI_API_KEY, temperature=0.3, max_retries=5
    ).with_structured_output(SynthesizedReport)

    evidence = state.get("evidence", [])
    decisions = state.get("decisions", [])
    messages = [
        SystemMessage(content=SYNTHESIZER_SYSTEM),
        HumanMessage(content=render_synthesizer_user(state["query"], evidence, decisions)),
    ]
    report: SynthesizedReport = await llm.ainvoke(messages, config)

    report_dict = report.model_dump()
    report_dict["executive_summary"] = guard_output(report_dict.get("executive_summary", ""))
    return {
        "report": report_dict,
        "answer": report_dict["executive_summary"],
        "status": "synthesizing",
    }

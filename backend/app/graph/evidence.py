"""Phase 3 — Evidence Analyst node.

Reads scraped documents and extracts atomic, sourced claims + contradictions via structured output.
Context engineering (Phase 7): we cap the number/size of documents fed to the model (pruning).
"""
from __future__ import annotations

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langchain_google_genai import ChatGoogleGenerativeAI

from app.config import settings
from app.graph.state import IntelligenceState
from app.prompts import EVIDENCE_SYSTEM, render_evidence_user
from app.schemas import EvidenceExtraction

MAX_DOCS = 6  # context pruning: only the most relevant scraped docs


async def evidence_node(state: IntelligenceState, config: RunnableConfig) -> dict:
    documents = state.get("documents", [])[:MAX_DOCS]
    if not documents:
        return {"evidence": [], "contradictions": [], "status": "validating"}

    llm = ChatGoogleGenerativeAI(
        model=settings.GEMINI_MODEL, google_api_key=settings.GEMINI_API_KEY, temperature=0, max_retries=5
    ).with_structured_output(EvidenceExtraction)

    messages = [
        SystemMessage(content=EVIDENCE_SYSTEM),
        HumanMessage(content=render_evidence_user(state["query"], documents)),
    ]
    result: EvidenceExtraction = await llm.ainvoke(messages, config)
    return {
        "evidence": [e.model_dump() for e in result.evidence],
        "contradictions": result.contradictions,
        "status": "validating",
    }

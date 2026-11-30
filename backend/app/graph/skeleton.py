"""Phase 1 walking-skeleton LangGraph.

A single-node graph that answers the query with gpt-4o-mini. Deliberately minimal — Phase 2+
replaces the single node with Planner -> Researcher -> Evidence -> Decision -> Synthesizer.

Uses the real LangGraph primitives (StateGraph / START / END / compile) so the streaming and
tracing wiring we build here carries straight into later phases.
"""
from __future__ import annotations

from typing import TypedDict

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.graph import END, START, StateGraph

from app.config import settings

SYSTEM_PROMPT = (
    "You are a market intelligence analyst. Answer the user's question concisely and factually, "
    "focused on what changed, why it matters, and the impact. Use short paragraphs and, where "
    "useful, bullet points. If you are uncertain, say so plainly."
)


class SkeletonState(TypedDict):
    """Working state that flows through the graph. Grows into the full IntelligenceState later."""

    query: str
    answer: str


def _make_llm() -> ChatGoogleGenerativeAI:
    return ChatGoogleGenerativeAI(
        model=settings.GEMINI_MODEL,
        google_api_key=settings.GEMINI_API_KEY,
        temperature=0.2,
        max_retries=5,
    )


def build_skeleton_graph():
    """Compile and return the single-node skeleton graph."""
    llm = _make_llm()

    async def respond(state: SkeletonState) -> dict:
        messages = [
            SystemMessage(content=SYSTEM_PROMPT),
            HumanMessage(content=state["query"]),
        ]
        result = await llm.ainvoke(messages)
        return {"answer": result.content}

    graph = StateGraph(SkeletonState)
    graph.add_node("respond", respond)
    graph.add_edge(START, "respond")
    graph.add_edge("respond", END)
    return graph.compile()


# Compiled once at import; reused across requests.
skeleton_graph = build_skeleton_graph()

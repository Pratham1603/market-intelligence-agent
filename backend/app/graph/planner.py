"""Planner node: turns the query into a typed ResearchPlan via structured output."""
from __future__ import annotations

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langchain_google_genai import ChatGoogleGenerativeAI

from app.config import settings
from app.graph.state import IntelligenceState
from app.prompts import PLANNER_SYSTEM, render_planner_user
from app.schemas import ResearchPlan


def _planner_llm() -> ChatGoogleGenerativeAI:
    # temperature 0 for stable, cache-friendly planning.
    return ChatGoogleGenerativeAI(
        model=settings.GEMINI_MODEL,
        google_api_key=settings.GEMINI_API_KEY,
        temperature=0,
        max_retries=5,
    )


async def planner_node(state: IntelligenceState, config: RunnableConfig) -> dict:
    """Produce a ResearchPlan. The stable PLANNER_SYSTEM prefix is cache-eligible.

    `config` is forwarded so the child LLM run inherits callbacks (Langfuse tracing + astream_events).
    """
    llm = _planner_llm().with_structured_output(ResearchPlan)
    mode = state.get("mode", "deep")
    messages = [
        SystemMessage(content=PLANNER_SYSTEM),
        HumanMessage(content=render_planner_user(state["query"], mode=mode)),
    ]
    plan: ResearchPlan = await llm.ainvoke(messages, config)
    return {"plan": plan.model_dump()}

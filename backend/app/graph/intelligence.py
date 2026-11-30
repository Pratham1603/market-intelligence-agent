"""Phase 2 intelligence graph.

    START -> guard_input -> planner -> researcher_model <-> research_tools -> finalize -> END

- guard_input / finalize are the input & output guardrail "middleware" nodes.
- researcher_model + research_tools form the canonical LangGraph tool-calling agent loop, using the
  Context.dev tools. research_tools is guarded (SSRF) and accumulates sources/documents into state.
- Bounded by MAX_TOOL_ROUNDS so the agent can't loop forever.
"""
from __future__ import annotations

import json
from typing import Literal

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage
from langchain_core.runnables import RunnableConfig
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.graph import END, START, StateGraph

from app.config import settings
from app.graph.guardrails import guard_tool_args, guard_user_input
from app.graph.state import IntelligenceState
from app.prompts import RESEARCHER_SYSTEM
from app.prompts.library import sanitize_untrusted
from app.tools.context_tools import RESEARCH_TOOLS, RESEARCH_TOOLS_BY_NAME

MAX_TOOL_ROUNDS = 4


def _researcher_llm() -> ChatGoogleGenerativeAI:
    return ChatGoogleGenerativeAI(
        model=settings.GEMINI_MODEL,
        google_api_key=settings.GEMINI_API_KEY,
        temperature=0.2,
        max_retries=5,
    )


# --- Nodes -----------------------------------------------------------------------------------

async def guard_input_node(state: IntelligenceState) -> dict:
    result = guard_user_input(state["query"])
    return {"query": result.value, "input_flags": result.flags}


def _plan_summary(plan: dict) -> str:
    entities = ", ".join(plan.get("entities", [])) or "n/a"
    tasks = "\n".join(f"- ({t['type']}) {t['description']}" for t in plan.get("tasks", []))
    return f"Entities: {entities}\nTasks:\n{tasks}"


async def researcher_model_node(state: IntelligenceState, config: RunnableConfig) -> dict:
    """Decide the next tool call, or (when enough evidence is gathered / rounds exhausted) write the
    final synthesis. `config` is forwarded so LLM token/tool events stream out and reach Langfuse."""
    messages = list(state.get("messages", []))
    rounds = sum(
        1 for m in messages if isinstance(m, AIMessage) and getattr(m, "tool_calls", None)
    )
    mode = state.get("mode", "deep")
    max_rounds = 2 if mode == "search" else MAX_TOOL_ROUNDS

    seed_messages: list = []
    # Seed the conversation on the first pass with the system prompt (stable prefix) + task.
    if not messages:
        mode_descriptions = {
            "search": "FAST WEB SEARCH: Find the answer quickly with 1-2 focused web searches or web answers.",
            "company": "COMPANY FOCUS: Deep-dive into the target company's official site, docs, brand profile, and pricing.",
            "market": "MARKET ANALYSIS: Analyze competitive positioning, market dynamics, and pricing benchmarks across alternatives.",
            "deep": "DEEP RESEARCH: Multi-step investigation producing thoroughly sourced evidence.",
        }
        mode_desc = mode_descriptions.get(mode, mode_descriptions["deep"])
        seed_messages = [
            SystemMessage(content=RESEARCHER_SYSTEM),
            HumanMessage(
                content=(
                    f"Research this question and produce a sourced synthesis ({mode_desc}).\n"
                    f"<user_query>\n{sanitize_untrusted(state['query'], max_chars=2000)}\n</user_query>\n"
                    f"<research_plan>\n{_plan_summary(state.get('plan', {}))}\n</research_plan>"
                )
            ),
        ]
        messages = list(seed_messages)

    llm = _researcher_llm()
    # Past the round budget: force a final answer by not offering tools.
    if rounds >= max_rounds:
        llm_final = llm  # no tools bound
        ai = await llm_final.ainvoke(
            messages + [HumanMessage(content="Stop researching. Write the final sourced answer now.")],
            config,
        )
    else:
        ai = await llm.bind_tools(RESEARCH_TOOLS).ainvoke(messages, config)
    return {"messages": seed_messages + [ai]}


async def research_tools_node(state: IntelligenceState, config: RunnableConfig) -> dict:
    """Execute the tool calls from the last AI message, guard their args, and accumulate
    sources/documents into state."""
    last = state["messages"][-1]
    tool_calls = getattr(last, "tool_calls", None) or []
    tool_messages: list[ToolMessage] = []
    new_sources: list[dict] = []
    new_documents: list[dict] = []

    for call in tool_calls:
        name = call["name"]
        args = call.get("args", {}) or {}
        guard = guard_tool_args(name, args)
        if guard.flagged:
            tool_messages.append(ToolMessage(
                content=json.dumps({"error": f"blocked by guardrail: {guard.flags}"}),
                tool_call_id=call["id"], name=name,
            ))
            continue

        tool = RESEARCH_TOOLS_BY_NAME.get(name)
        if tool is None:
            tool_messages.append(ToolMessage(
                content=json.dumps({"error": f"unknown tool {name}"}),
                tool_call_id=call["id"], name=name,
            ))
            continue

        result = await tool.ainvoke(args, config)
        tool_messages.append(ToolMessage(content=result, tool_call_id=call["id"], name=name))

        # Harvest structured sources/documents from the tool output.
        try:
            parsed = json.loads(result)
        except Exception:
            parsed = {}
        if name == "search_web":
            for r in parsed.get("results", []):
                if r.get("url"):
                    new_sources.append({"url": r["url"], "title": r.get("title"),
                                        "type": "web", "description": r.get("description")})
        elif name == "scrape_url" and parsed.get("markdown"):
            new_documents.append({"url": parsed.get("url"), "content": parsed["markdown"]})
            new_sources.append({"url": parsed.get("url"), "type": "scraped"})

    return {
        "messages": tool_messages,
        "sources": state.get("sources", []) + new_sources,
        "documents": state.get("documents", []) + new_documents,
    }


def route_after_model(state: IntelligenceState) -> Literal["research_tools", "evidence_analyst"]:
    """When the researcher stops calling tools, move on to evidence extraction."""
    last = state["messages"][-1]
    if isinstance(last, AIMessage) and getattr(last, "tool_calls", None):
        return "research_tools"
    return "evidence_analyst"


async def apply_gaps_node(state: IntelligenceState) -> dict:
    """On a re-research loop, inject the decision's research gaps as a new instruction so the
    researcher does targeted follow-up before evidence is re-extracted."""
    return {"messages": [gap_feedback_message(state)], "status": "researching"}


async def finalize_node(state: IntelligenceState) -> dict:
    # Dedupe sources by url; carry through the synthesized report/answer.
    seen: set[str] = set()
    deduped: list[dict] = []
    for s in state.get("sources", []):
        u = s.get("url")
        if u and u not in seen:
            seen.add(u)
            deduped.append(s)
    return {"sources": deduped, "status": "complete"}


# --- Graph -----------------------------------------------------------------------------------

def build_intelligence_graph():
    g = StateGraph(IntelligenceState)
    g.add_node("guard_input", guard_input_node)
    g.add_node("planner", _planner_wrapper)
    g.add_node("researcher_model", researcher_model_node)
    g.add_node("research_tools", research_tools_node)
    g.add_node("evidence_analyst", evidence_node)
    g.add_node("decision", decision_node)
    g.add_node("apply_gaps", apply_gaps_node)
    g.add_node("synthesizer", synthesizer_node)
    g.add_node("finalize", finalize_node)

    g.add_edge(START, "guard_input")
    g.add_edge("guard_input", "planner")
    g.add_edge("planner", "researcher_model")
    g.add_conditional_edges("researcher_model", route_after_model,
                            {"research_tools": "research_tools", "evidence_analyst": "evidence_analyst"})
    g.add_edge("research_tools", "researcher_model")
    g.add_edge("evidence_analyst", "decision")
    g.add_conditional_edges("decision", route_after_decision,
                            {"researcher_model": "apply_gaps", "synthesizer": "synthesizer"})
    g.add_edge("apply_gaps", "researcher_model")
    g.add_edge("synthesizer", "finalize")
    g.add_edge("finalize", END)
    return g.compile()


# Imports here to avoid circular imports at module top.
from app.graph.planner import planner_node as _planner_wrapper  # noqa: E402
from app.graph.evidence import evidence_node  # noqa: E402
from app.graph.decision import decision_node, route_after_decision, gap_feedback_message  # noqa: E402
from app.graph.synthesizer import synthesizer_node  # noqa: E402

intelligence_graph = build_intelligence_graph()

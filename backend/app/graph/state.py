"""Shared LangGraph state that flows through the intelligence workflow.

Phase 2 uses: query, plan, messages (researcher scratchpad), sources, documents, answer.
Later phases extend this with evidence, decisions, report, status, research_gaps.
"""
from __future__ import annotations

from typing import Annotated, Any, TypedDict

from langgraph.graph.message import add_messages


class IntelligenceState(TypedDict, total=False):
    query: str
    mode: str                                    # research mode: "deep", "search", "company", "market"
    input_flags: list[str]                       # guardrail flags on the user input
    plan: dict[str, Any]                          # ResearchPlan (as dict)
    messages: Annotated[list, add_messages]       # researcher tool-calling scratchpad
    sources: list[dict[str, Any]]                 # discovered web sources
    documents: list[dict[str, Any]]               # scraped page content
    evidence: list[dict[str, Any]]                # Phase 3: extracted claims
    contradictions: list[str]                     # Phase 3: source conflicts
    decisions: list[dict[str, Any]]               # Phase 4: Jev decisions
    research_gaps: list[str]                      # Phase 4/6: what's missing -> re-research
    iterations: int                               # Phase 4: research loop counter
    report: dict[str, Any]                        # Phase 5: structured report
    answer: str                                   # synthesized executive summary (compat)
    jev_usage: dict[str, int]                     # Phase 7: Jev token usage
    status: str                                   # Phase 6: workflow status

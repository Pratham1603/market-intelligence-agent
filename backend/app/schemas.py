"""Pydantic models — the backend's source of truth for the data model.

Mirrored by `frontend/lib/types.ts`. Keep the two in sync. These map onto the Firestore
collections written client-side: research_runs, sources, documents, evidence, changes,
decisions, reports.
"""
from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field


# --- Workflow status (the LangGraph state machine) ------------------------------------------

class RunStatus(str, Enum):
    PLANNING = "planning"
    RESEARCHING = "researching"
    VALIDATING = "validating"
    DECIDING = "deciding"
    SYNTHESIZING = "synthesizing"
    COMPLETE = "complete"
    ERROR = "error"


# --- Planning (Planner node structured output) ----------------------------------------------

class ResearchTask(BaseModel):
    type: Literal["search", "scrape", "news", "docs", "pricing", "compare", "analyze"]
    description: str


class ResearchPlan(BaseModel):
    entities: list[str] = Field(default_factory=list, description="Companies/products/topics")
    tasks: list[ResearchTask] = Field(default_factory=list)


# --- Request / response envelopes -----------------------------------------------------------

class ResearchRequest(BaseModel):
    """Body of POST /api/research. `context_slice` is the pruned prior context the frontend
    selects from Firestore (context engineering happens here)."""
    query: str
    run_id: str
    mode: str = "deep"
    context_slice: dict[str, Any] = Field(default_factory=dict)


class SSEEvent(BaseModel):
    """Typed streaming envelope sent to the frontend over SSE."""
    type: Literal["status", "node", "token", "data", "error", "done"]
    node: Optional[str] = None
    status: Optional[RunStatus] = None
    payload: dict[str, Any] = Field(default_factory=dict)


# --- Domain models (mirror Firestore collections) -------------------------------------------

class Source(BaseModel):
    id: str
    url: str
    title: Optional[str] = None
    type: Optional[str] = None            # web | news | docs | blog | github ...
    company_id: Optional[str] = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class Document(BaseModel):
    id: str
    url: str
    title: Optional[str] = None
    content: str = ""                     # markdown/extracted text
    source_id: Optional[str] = None


class Evidence(BaseModel):
    id: str
    claim: str
    source_url: str
    source_type: Optional[str] = None
    entity: Optional[str] = None
    topic: Optional[str] = None
    excerpt: Optional[str] = None
    published_at: Optional[str] = None
    reliability_score: Optional[float] = None


class Decision(BaseModel):
    """Typed output from Jev."""
    id: str
    is_real_change: Optional[float] = None            # Noul 0..1
    change_type: Optional[str] = None                 # Choice label
    change_type_probabilities: dict[str, float] = Field(default_factory=dict)
    change_type_confidence: Optional[float] = None
    impact_score: Optional[float] = None              # normalized 0..100
    impact_label: Optional[str] = None                # legend label at the score
    impact_confidence: Optional[float] = None
    recommended_action: Optional[str] = None
    extra: dict[str, Any] = Field(default_factory=dict)  # dynamic Jev question answers


# --- Evidence extraction (Evidence Analyst structured output) --------------------------------

class ExtractedEvidence(BaseModel):
    claim: str = Field(description="A single factual claim, self-contained")
    source_url: str = Field(description="URL this claim came from")
    source_type: Optional[str] = Field(default=None, description="pricing|docs|news|blog|web")
    entity: Optional[str] = Field(default=None, description="Company/product the claim is about")
    topic: Optional[str] = Field(default=None, description="e.g. pricing, model, feature")
    excerpt: Optional[str] = Field(default=None, description="Short supporting quote")
    published_at: Optional[str] = Field(default=None, description="ISO date if stated")
    reliability_score: Optional[float] = Field(default=None, description="0..1 source reliability")


class EvidenceExtraction(BaseModel):
    evidence: list[ExtractedEvidence] = Field(default_factory=list)
    contradictions: list[str] = Field(default_factory=list, description="Conflicts between sources")


# --- Dynamic Jev questions (Phase 6) --------------------------------------------------------

class JevQuestionSpec(BaseModel):
    name: str = Field(description="snake_case key, e.g. affects_enterprise")
    kind: Literal["noul", "choice", "score"]
    instructions: str
    criteria: Optional[dict[str, str]] = Field(default=None, description="for choice")
    scale: Optional[list[str]] = Field(default=None, description="for score, low->high")


class DynamicQuestions(BaseModel):
    questions: list[JevQuestionSpec] = Field(default_factory=list)


# --- Synthesizer structured output ----------------------------------------------------------

class SynthesizedReport(BaseModel):
    title: str
    executive_summary: str
    key_changes: list["ReportKeyChange"] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)


# --- Cost accounting (Phase 7) --------------------------------------------------------------

class CostBreakdown(BaseModel):
    gemini_input_tokens: int = 0
    gemini_output_tokens: int = 0
    openai_input_tokens: int = 0
    openai_output_tokens: int = 0
    laya_input_tokens: int = 0
    laya_output_tokens: int = 0
    jev_input_tokens: int = 0
    jev_output_tokens: int = 0
    gemini_usd: float = 0.0
    openai_usd: float = 0.0
    laya_usd: float = 0.0
    jev_usd: float = 0.0
    total_usd: float = 0.0


class ReportKeyChange(BaseModel):
    title: str
    bullets: list[str] = Field(default_factory=list)
    impact: Literal["high", "medium", "low", "monitor"] = "medium"
    quote: Optional[str] = None
    quote_attribution: Optional[str] = None


class Report(BaseModel):
    id: str
    title: str
    executive_summary: str
    key_changes: list[ReportKeyChange] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    created_at: Optional[datetime] = None


# Resolve the forward reference in SynthesizedReport now that ReportKeyChange exists.
SynthesizedReport.model_rebuild()

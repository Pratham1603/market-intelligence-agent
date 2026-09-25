"""TypeSafe AI 'Jev' decision engine wrapper.

Builds typed questions (Noul / Choice / Score), calls system_one over the evidence state, and parses
the response into our Decision schema. Also accepts dynamically-generated questions (Phase 6).
"""
from __future__ import annotations

import uuid
from typing import Any

from typesafe_sdk import AsyncTypeSafeClient, Choice, Noul, Score

from app.schemas import Decision, JevQuestionSpec

# Core questions asked on every run.
CORE_CHANGE_TYPES = {
    "pricing": "A change to prices, tiers, or billing",
    "model": "A new or updated model / capability",
    "feature": "A new product feature or API capability",
    "docs": "A documentation or policy change",
    "other": "Something else",
}
IMPACT_SCALE = ["negligible", "minor", "moderate", "major", "critical"]


def _build_core_questions() -> dict[str, Any]:
    return {
        "is_real": Noul(
            instructions="Based ONLY on the evidence, is this a genuine, verifiable change (not "
            "speculation or an old fact)?"
        ),
        "change_type": Choice(
            instructions="Classify the primary type of change described by the evidence.",
            criteria=CORE_CHANGE_TYPES,
        ),
        "impact": Score(
            instructions="How impactful is this change for developers and product teams who use "
            "the affected product?",
            criteria=IMPACT_SCALE,
        ),
    }


def _build_dynamic_questions(specs: list[JevQuestionSpec]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for s in specs:
        name = s.name.strip().replace(" ", "_")
        if not name or name in ("is_real", "change_type", "impact"):
            continue
        if s.kind == "noul":
            out[name] = Noul(instructions=s.instructions)
        elif s.kind == "choice" and s.criteria:
            out[name] = Choice(instructions=s.instructions, criteria=s.criteria)
        elif s.kind == "score":
            out[name] = Score(instructions=s.instructions, criteria=s.scale or ["low", "medium", "high"])
    return out


def _recommend(is_real: float, impact_100: float) -> str:
    if is_real < 0.5:
        return "Disregard — evidence does not confirm a real change."
    if impact_100 >= 66:
        return "Act now — high-impact change; review and respond."
    if impact_100 >= 33:
        return "Monitor closely — moderate impact; plan a response."
    return "Note only — low impact; no immediate action needed."


def _questions_to_json(questions: dict[str, Any]) -> dict[str, Any]:
    """Human-readable view of the exact questions sent to Jev (for the UI timeline)."""
    out: dict[str, Any] = {}
    for name, q in questions.items():
        kind = type(q).__name__.lower()  # 'noul' | 'choice' | 'score'
        entry: dict[str, Any] = {"kind": kind, "instructions": getattr(q, "instructions", None)}
        crit = getattr(q, "criteria", None)
        if crit is not None:
            entry["criteria"] = crit
        out[name] = entry
    return out


async def run_decision(
    state_text: str,
    dynamic_specs: list[JevQuestionSpec] | None = None,
) -> tuple[Decision, dict[str, int], dict[str, Any]]:
    """Run Jev over the evidence state. Returns (Decision, usage, debug).

    `debug` carries the exact state, questions, and typed response for display in the UI timeline.
    """
    questions = _build_core_questions()
    if dynamic_specs:
        questions.update(_build_dynamic_questions(dynamic_specs))

    client = AsyncTypeSafeClient()
    try:
        resp = await client.system_one(state_text, questions)
    finally:
        await client.aclose()

    noul = resp.nouls.get("is_real")
    choice = resp.choices.get("change_type")
    score = resp.scores.get("impact")

    is_real = float(noul.noul) if noul else None
    impact_100 = None
    impact_label = None
    if score is not None:
        max_idx = max(score.legend.keys()) if score.legend else 4
        impact_100 = round((score.score / max_idx) * 100, 1) if max_idx else None
        impact_label = score.legend.get(round(score.score)) if score.legend else None

    # Dynamic answers → extra.
    core = {"is_real", "change_type", "impact"}
    extra: dict[str, Any] = {}
    for k, v in resp.nouls.items():
        if k not in core:
            extra[k] = {"kind": "noul", "value": v.noul}
    for k, v in resp.choices.items():
        if k not in core:
            extra[k] = {"kind": "choice", "value": v.choice, "confidence": v.confidence}
    for k, v in resp.scores.items():
        if k not in core:
            extra[k] = {"kind": "score", "value": v.score, "confidence": v.confidence}

    decision = Decision(
        id=str(uuid.uuid4()),
        is_real_change=is_real,
        change_type=choice.choice if choice else None,
        change_type_probabilities=dict(choice.probabilities) if choice else {},
        change_type_confidence=float(choice.confidence) if choice else None,
        impact_score=impact_100,
        impact_label=impact_label,
        impact_confidence=float(score.confidence) if score else None,
        recommended_action=_recommend(is_real or 0.0, impact_100 or 0.0),
        extra=extra,
    )
    usage = {
        "input_tokens": getattr(resp.usage, "input_tokens", 0) or 0,
        "output_tokens": getattr(resp.usage, "output_tokens", 0) or 0,
    }

    # Exact typed response, for the UI timeline.
    response_json: dict[str, Any] = {"nouls": {}, "choices": {}, "scores": {}}
    for k, v in resp.nouls.items():
        response_json["nouls"][k] = {"noul": round(v.noul, 3)}
    for k, v in resp.choices.items():
        response_json["choices"][k] = {
            "choice": v.choice,
            "confidence": round(v.confidence, 3),
            "probabilities": {kk: round(pp, 3) for kk, pp in v.probabilities.items()},
        }
    for k, v in resp.scores.items():
        response_json["scores"][k] = {
            "score": round(v.score, 3),
            "confidence": round(v.confidence, 3),
            "legend": v.legend,
        }

    debug = {
        "state": state_text,
        "questions": _questions_to_json(questions),
        "response": response_json,
        "model": getattr(resp, "model", None),
        "request_id": getattr(resp, "request_id", None),
    }
    return decision, usage, debug

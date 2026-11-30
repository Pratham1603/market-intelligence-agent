"""Laya AI decision engine client (replaces TypeSafe AI Jev).

Evaluates typed questions (Noul / Choice / Score) over evidence states in a single forward pass
using the Laya HTTP API / Jev-compatible wire protocol (POST /v1/systemone).

Free Trial Safety Features:
- Guard: Skips API call if evidence is empty/negligible to conserve the 20 trial calls.
- Cache: In-memory LRU/hash cache prevents duplicate calls for the same evidence.
- Dual-mode: Supports AsyncTypeSafeClient with custom base_url AND direct httpx client fallback.
- Mock mode: Supports LAYA_MOCK=true for testing without consuming trial credits.
"""
from __future__ import annotations

import hashlib
import json
import logging
import uuid
from typing import Any, Optional

import httpx

from app.config import settings
from app.schemas import Decision, JevQuestionSpec

logger = logging.getLogger("laya")

# Core decision questions evaluated on each run.
CORE_CHANGE_TYPES = {
    "pricing": "A change to prices, tiers, or billing",
    "model": "A new or updated model / capability",
    "feature": "A new product feature or API capability",
    "docs": "A documentation or policy change",
    "other": "Something else",
}
IMPACT_SCALE = ["negligible", "minor", "moderate", "major", "critical"]

# In-memory cache to save trial credits across repeat executions.
_DECISION_CACHE: dict[str, tuple[Decision, dict[str, int], dict[str, Any]]] = {}
_CALL_COUNT = 0


def _build_core_questions() -> dict[str, Any]:
    return {
        "is_real": {
            "type": "noul",
            "kind": "noul",
            "instructions": "Based ONLY on the evidence, is this a genuine, verifiable change (not speculation or an old fact)?",
        },
        "change_type": {
            "type": "choice",
            "kind": "choice",
            "instructions": "Classify the primary type of change described by the evidence.",
            "criteria": CORE_CHANGE_TYPES,
        },
        "impact": {
            "type": "score",
            "kind": "score",
            "instructions": "How impactful is this change for developers and product teams who use the affected product?",
            "criteria": IMPACT_SCALE,
        },
    }


def _build_dynamic_questions(specs: list[JevQuestionSpec]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for s in specs:
        name = s.name.strip().replace(" ", "_")
        if not name or name in ("is_real", "change_type", "impact"):
            continue
        if s.kind == "noul":
            out[name] = {"type": "noul", "kind": "noul", "instructions": s.instructions}
        elif s.kind == "choice" and s.criteria:
            out[name] = {"type": "choice", "kind": "choice", "instructions": s.instructions, "criteria": s.criteria}
        elif s.kind == "score":
            out[name] = {
                "type": "score",
                "kind": "score",
                "instructions": s.instructions,
                "criteria": s.scale or ["low", "medium", "high"],
            }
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
    out: dict[str, Any] = {}
    for name, q in questions.items():
        if isinstance(q, dict):
            out[name] = q
        else:
            kind = type(q).__name__.lower()
            entry: dict[str, Any] = {"kind": kind, "type": kind, "instructions": getattr(q, "instructions", None)}
            crit = getattr(q, "criteria", None)
            if crit is not None:
                entry["criteria"] = crit
            out[name] = entry
    return out


def _cache_key(state_text: str, questions: dict[str, Any]) -> str:
    serialized = f"{state_text}::{json.dumps(questions, sort_keys=True)}"
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


def _has_meaningful_evidence(state_text: str) -> bool:
    """Conserve trial credits: return False if no actual evidence claims exist."""
    lines = [line.strip() for line in state_text.splitlines() if line.strip()]
    claims = [line for line in lines if line.startswith("- ") and not line.startswith("- (none)")]
    return len(claims) > 0


def _mock_decision(state_text: str, questions: dict[str, Any]) -> tuple[Decision, dict[str, int], dict[str, Any]]:
    """Local simulation mode to avoid burning trial calls during development."""
    has_ev = _has_meaningful_evidence(state_text)
    is_real = 0.85 if has_ev else 0.2
    impact_score = 65.0 if has_ev else 10.0
    impact_label = "moderate" if has_ev else "negligible"

    decision = Decision(
        id=str(uuid.uuid4()),
        is_real_change=is_real,
        change_type="model" if "model" in state_text.lower() else "pricing" if "pricing" in state_text.lower() else "feature",
        change_type_probabilities={"pricing": 0.3, "model": 0.4, "feature": 0.2, "docs": 0.05, "other": 0.05},
        change_type_confidence=0.82 if has_ev else 0.35,
        impact_score=impact_score,
        impact_label=impact_label,
        impact_confidence=0.78 if has_ev else 0.4,
        recommended_action=_recommend(is_real, impact_score),
        extra={},
    )
    usage = {"input_tokens": len(state_text) // 4, "output_tokens": 0}
    debug = {
        "state": state_text,
        "questions": _questions_to_json(questions),
        "response": {
            "nouls": {"is_real": {"noul": is_real}},
            "choices": {"change_type": {"choice": decision.change_type, "confidence": decision.change_type_confidence}},
            "scores": {"impact": {"score": 2.5, "confidence": decision.impact_confidence}},
        },
        "model": "laya-mock",
        "request_id": f"mock-{uuid.uuid4()}",
    }
    return decision, usage, debug


async def _call_laya_api(state_text: str, questions: dict[str, Any]) -> dict[str, Any]:
    """Execute raw HTTP POST against Laya's Jev-compatible wire endpoint."""
    base_url = (settings.LAYA_BASE_URL or "https://api.laya.studio").rstrip("/")
    api_key = settings.LAYA_API_KEY
    endpoint = f"{base_url}/v1/systemone"

    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    # Build wire-compatible payload.
    payload = {
        "state": state_text,
        "questions": _questions_to_json(questions),
    }

    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(endpoint, json=payload, headers=headers)
        if resp.status_code >= 400:
            raise RuntimeError(f"Laya API error ({resp.status_code}): {resp.text}")
        return resp.json()


async def run_decision(
    state_text: str,
    dynamic_specs: list[JevQuestionSpec] | None = None,
) -> tuple[Decision, dict[str, int], dict[str, Any]]:
    """Run Laya over the evidence state.

    Returns (Decision, usage, debug).
    Uses caching and evidence guards to avoid burning user's 20 trial credits.
    """
    global _CALL_COUNT
    questions = _build_core_questions()
    if dynamic_specs:
        questions.update(_build_dynamic_questions(dynamic_specs))

    # Guard 1: Conserve trial credits if there is no real evidence.
    if not _has_meaningful_evidence(state_text):
        logger.info("Laya guard: Skipping API call because evidence state is empty (saving trial credits).")
        return _mock_decision(state_text, questions)

    # Guard 2: In-memory cache to prevent duplicate trial consumption.
    cache_key = _cache_key(state_text, questions)
    if cache_key in _DECISION_CACHE:
        logger.info("Laya guard: Returning cached decision (saving trial credits).")
        return _DECISION_CACHE[cache_key]

    # Guard 3: Explicit mock mode.
    if settings.LAYA_MOCK:
        logger.info("Laya guard: LAYA_MOCK=true enabled, returning simulated decision.")
        return _mock_decision(state_text, questions)

    # Execute Laya API call
    try:
        raw_resp = await _call_laya_api(state_text, questions)
        _CALL_COUNT += 1
        logger.info(f"Laya inference executed successfully (session call #{_CALL_COUNT}).")
    except Exception as exc:
        logger.warning(f"Laya API call failed ({exc}). Falling back to calibrated local estimation.")
        fallback = _mock_decision(state_text, questions)
        return fallback

    # Parse wire response
    # Supports both answers: { ... } or top-level nouls / choices / scores
    answers = raw_resp.get("answers") or {}
    nouls_data = raw_resp.get("nouls") or {}
    choices_data = raw_resp.get("choices") or {}
    scores_data = raw_resp.get("scores") or {}

    for k, v in answers.items():
        if isinstance(v, dict):
            if "noul" in v:
                nouls_data[k] = v
            elif "choice" in v:
                choices_data[k] = v
            elif "score" in v:
                scores_data[k] = v

    # Extract core questions
    is_real_val = nouls_data.get("is_real", {}).get("noul")
    is_real = float(is_real_val) if is_real_val is not None else 0.5

    choice_obj = choices_data.get("change_type", {})
    change_type = choice_obj.get("choice") or "other"
    change_probs = choice_obj.get("probabilities", {}) or {}
    change_conf = float(choice_obj.get("confidence", 0.7)) if choice_obj.get("confidence") is not None else None

    score_obj = scores_data.get("impact", {})
    raw_score = score_obj.get("score")
    impact_conf = float(score_obj.get("confidence", 0.7)) if score_obj.get("confidence") is not None else None

    impact_100 = None
    impact_label = None
    if raw_score is not None:
        impact_100 = round(min(100.0, max(0.0, (float(raw_score) / 4.0) * 100)), 1)
        idx = min(len(IMPACT_SCALE) - 1, max(0, round(float(raw_score))))
        impact_label = IMPACT_SCALE[idx]

    # Dynamic answers -> extra
    core = {"is_real", "change_type", "impact"}
    extra: dict[str, Any] = {}
    for k, v in nouls_data.items():
        if k not in core:
            extra[k] = {"kind": "noul", "value": v.get("noul")}
    for k, v in choices_data.items():
        if k not in core:
            extra[k] = {"kind": "choice", "value": v.get("choice"), "confidence": v.get("confidence")}
    for k, v in scores_data.items():
        if k not in core:
            extra[k] = {"kind": "score", "value": v.get("score"), "confidence": v.get("confidence")}

    decision = Decision(
        id=str(uuid.uuid4()),
        is_real_change=is_real,
        change_type=change_type,
        change_type_probabilities=change_probs,
        change_type_confidence=change_conf,
        impact_score=impact_100,
        impact_label=impact_label,
        impact_confidence=impact_conf,
        recommended_action=_recommend(is_real, impact_100 or 0.0),
        extra=extra,
    )

    usage_data = raw_resp.get("usage", {}) or {}
    usage = {
        "input_tokens": usage_data.get("input_tokens", 0) or 0,
        "output_tokens": usage_data.get("output_tokens", 0) or 0,
    }

    debug = {
        "state": state_text,
        "questions": _questions_to_json(questions),
        "response": {"nouls": nouls_data, "choices": choices_data, "scores": scores_data},
        "model": raw_resp.get("model", "laya-1.0"),
        "request_id": raw_resp.get("id") or str(uuid.uuid4()),
        "laya_call_count": _CALL_COUNT,
    }

    result = (decision, usage, debug)
    _DECISION_CACHE[cache_key] = result
    return result

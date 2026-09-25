"""Live structured-output tests for the Planner (OpenAI) and the Jev decision engine.

These call real APIs (marked integration) and assert on the TYPED output — the value of typed
primitives is that we can make deterministic assertions.
"""
import pytest

from app.graph.planner import planner_node
from app.tools.jev import run_decision


@pytest.mark.integration
async def test_planner_produces_entities_and_tasks():
    out = await planner_node({"query": "What changed in Anthropic's API pricing recently?"}, {})
    plan = out["plan"]
    assert plan["tasks"], "planner should produce at least one task"
    ents = " ".join(plan["entities"]).lower()
    assert "anthropic" in ents


@pytest.mark.integration
async def test_jev_classifies_pricing_change():
    state = (
        "Question: What changed in Anthropic pricing?\n"
        "Evidence:\n"
        "- Anthropic reduced Claude API input price to $3 per million tokens (from $6) on Sep 12. "
        "[pricing] (https://anthropic.com/pricing)\n"
        "- Output price reduced to $15 per million tokens (from $24). [pricing]"
    )
    decision, usage = await run_decision(state)
    assert decision.change_type == "pricing"
    assert decision.change_type_confidence and decision.change_type_confidence > 0.6
    assert decision.impact_score is not None
    assert usage["input_tokens"] > 0


@pytest.mark.integration
async def test_jev_low_confidence_on_empty_evidence():
    decision, _ = await run_decision("Question: Did anything change?\nEvidence:\n(none)")
    # With no evidence, the "is this real" signal should not be strongly positive.
    assert decision.is_real_change is not None
    assert decision.is_real_change < 0.8

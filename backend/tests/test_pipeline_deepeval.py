"""DeepEval end-to-end quality gates on the full intelligence pipeline.

Runs the graph ONCE on a golden query, then evaluates the synthesized report with:
  - AnswerRelevancyMetric: is the report actually about the question?
  - FaithfulnessMetric: are the report's claims grounded in the gathered evidence (no hallucination)?

Judge model is gpt-4o-mini (see conftest.JUDGE_MODEL) to keep eval cost low.
"""
import pytest
import pytest_asyncio

from deepeval import assert_test
from deepeval.metrics import AnswerRelevancyMetric, FaithfulnessMetric
from deepeval.test_case import LLMTestCase

from app.graph.intelligence import intelligence_graph
from tests.conftest import JUDGE_MODEL

GOLDEN_QUERY = "What changed in Anthropic's API pricing recently?"


@pytest_asyncio.fixture(scope="module")
async def pipeline_result():
    """Run the full pipeline once and share the result across the eval tests."""
    final = await intelligence_graph.ainvoke({"query": GOLDEN_QUERY}, config={"recursion_limit": 30})
    return final


@pytest.mark.integration
def test_report_produced(pipeline_result):
    assert pipeline_result.get("status") == "complete"
    assert pipeline_result.get("report", {}).get("executive_summary")
    assert pipeline_result.get("evidence"), "pipeline should extract at least one evidence item"


@pytest.mark.integration
def test_answer_relevancy(pipeline_result):
    report = pipeline_result["report"]
    summary = report.get("executive_summary", "")
    key_points = " ".join(
        f"{k.get('title', '')}: {' '.join(k.get('bullets', []))}" for k in report.get("key_changes", [])
    )
    actual = f"{summary}\n{key_points}".strip()

    test_case = LLMTestCase(input=GOLDEN_QUERY, actual_output=actual)
    metric = AnswerRelevancyMetric(model=JUDGE_MODEL, threshold=0.5)
    assert_test(test_case, [metric])


@pytest.mark.integration
def test_faithfulness_to_evidence(pipeline_result):
    report = pipeline_result["report"]
    summary = report.get("executive_summary", "")
    evidence_claims = [e.get("claim", "") for e in pipeline_result.get("evidence", []) if e.get("claim")]

    test_case = LLMTestCase(
        input=GOLDEN_QUERY,
        actual_output=summary,
        retrieval_context=evidence_claims or ["(no evidence)"],
    )
    metric = FaithfulnessMetric(model=JUDGE_MODEL, threshold=0.5)
    assert_test(test_case, [metric])

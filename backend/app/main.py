"""FastAPI entrypoint.

Phase 1: health check + the /api/research SSE endpoint that streams a walking-skeleton LangGraph
run (gpt-4o-mini), traced in Langfuse. The frontend consumes the typed SSE envelope and persists
results to Firestore.
"""
from __future__ import annotations

from typing import AsyncGenerator, Optional

from fastapi import FastAPI, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from sse_starlette.sse import EventSourceResponse

from app.auth import verify_firebase_token
from app.config import settings
from app.cost import compute_cost
from app.graph.intelligence import intelligence_graph
from app.observability import make_langfuse_handler
from app.schemas import ResearchRequest, RunStatus, SSEEvent

# Friendly labels + workflow status for each graph node (drives the UI timeline).
NODE_META: dict[str, tuple[str, RunStatus]] = {
    "guard_input": ("Analyzing your query", RunStatus.PLANNING),
    "planner": ("Planner: creating research plan", RunStatus.PLANNING),
    "researcher_model": ("Researcher: reasoning over evidence", RunStatus.RESEARCHING),
    "research_tools": ("Gathering web data", RunStatus.RESEARCHING),
    "apply_gaps": ("Following up on research gaps", RunStatus.RESEARCHING),
    "evidence_analyst": ("Evidence Analyst: extracting claims", RunStatus.VALIDATING),
    "decision": ("Laya Decision Engine: evaluating", RunStatus.DECIDING),
    "synthesizer": ("Synthesizing final report", RunStatus.SYNTHESIZING),
    "finalize": ("Finalizing", RunStatus.SYNTHESIZING),
}

app = FastAPI(title="Market Intelligence API", version="0.1.0")

allow_all = "*" in settings.FRONTEND_ORIGINS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if allow_all else settings.FRONTEND_ORIGINS,
    allow_credentials=not allow_all,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, object]:
    """Liveness + which integrations are configured (no secret values)."""
    return {
        "status": "ok",
        "config": {
            "gemini_key_set": bool(settings.GEMINI_API_KEY),
            "openai_key_set": bool(settings.GEMINI_API_KEY or settings.OPENAI_API_KEY),
            "context_dev_key_set": bool(settings.CONTEXT_DEV_API_KEY),
            "laya_key_set": bool(settings.LAYA_API_KEY),
            "typesafe_key_set": bool(settings.LAYA_API_KEY or settings.TYPESAFE_API_KEY),
            "langfuse_enabled": settings.langfuse_enabled,
            "model": settings.GEMINI_MODEL,
        },
    }


def _sse(event: SSEEvent) -> dict:
    """Format an SSEEvent for sse-starlette (JSON payload in the data field)."""
    return {"data": event.model_dump_json()}


def _summarize_tool_output(tool: str, output: object) -> str:
    """One-line, human-readable summary of a tool result for the UI timeline."""
    import json as _json

    text = output if isinstance(output, str) else getattr(output, "content", str(output))
    try:
        parsed = _json.loads(text)
    except Exception:
        return "done"
    if "error" in parsed:
        return f"error: {parsed['error']}"
    if tool == "search_web":
        return f"{len(parsed.get('results', []))} sources found"
    if tool == "scrape_url":
        md = parsed.get("markdown", "")
        return f"extracted {len(md)} chars from {parsed.get('url', '')}"
    if tool == "map_site_urls":
        return f"{len(parsed.get('urls', []))} URLs mapped"
    return "done"


def _extract_sources_from_tool(tool: str, output: object) -> list[dict]:
    """Pull source rows from a tool result so the UI can show sources live as they're found."""
    import json as _json

    text = output if isinstance(output, str) else getattr(output, "content", str(output))
    try:
        parsed = _json.loads(text)
    except Exception:
        return []
    if "error" in parsed:
        return []
    if tool == "search_web":
        return [
            {"url": r.get("url"), "title": r.get("title"), "type": "web",
             "description": r.get("description")}
            for r in parsed.get("results", []) if r.get("url")
        ]
    if tool == "scrape_url" and parsed.get("url"):
        return [{"url": parsed["url"], "type": "scraped"}]
    return []


async def _run_stream(req: ResearchRequest, uid: Optional[str]) -> AsyncGenerator[dict, None]:
    """Drive the skeleton graph and translate LangChain events into our typed SSE envelope."""
    # Guard: without a Gemini key the graph can't run. Fail loudly but gracefully so the
    # frontend can render a clear message (and the rest of the pipe is still exercised).
    if not (settings.GEMINI_API_KEY or settings.OPENAI_API_KEY):
        yield _sse(SSEEvent(
            type="error",
            status=RunStatus.ERROR,
            payload={"message": "GEMINI_API_KEY is not set on the backend. Add it to .env and restart."},
        ))
        yield _sse(SSEEvent(type="done", status=RunStatus.ERROR, payload={}))
        return

    handler = make_langfuse_handler(run_id=req.run_id, user_id=uid, query=req.query)
    config = {
        "callbacks": [handler] if handler else [],
        "run_name": "intelligence",
        "metadata": {"run_id": req.run_id, "uid": uid},
        "recursion_limit": 25,
    }

    yield _sse(SSEEvent(type="status", status=RunStatus.PLANNING, payload={"query": req.query}))

    final_report: dict = {}
    final_sources: list[dict] = []
    final_evidence: list[dict] = []
    final_decisions: list[dict] = []
    final_answer = ""
    llm_in = llm_out = jev_in = jev_out = 0

    try:
        async for ev in intelligence_graph.astream_events(
            {"query": req.query, "mode": getattr(req, "mode", "deep")}, config=config, version="v2"
        ):
            kind = ev.get("event")
            name = ev.get("name", "")
            data = ev.get("data", {}) or {}

            if kind == "on_chain_start" and name in NODE_META:
                label, status = NODE_META[name]
                yield _sse(SSEEvent(type="node", node=name, status=status, payload={"label": label}))

            elif kind == "on_chat_model_end":
                # Accumulate Gemini LLM token usage.
                out = data.get("output")
                usage = getattr(out, "usage_metadata", None) if out is not None else None
                if usage:
                    llm_in += usage.get("input_tokens", 0) or 0
                    llm_out += usage.get("output_tokens", 0) or 0

            elif kind == "on_chain_end" and name == "planner":
                plan = (data.get("output") or {}).get("plan", {})
                if plan:
                    yield _sse(SSEEvent(type="data", node="planner", status=RunStatus.PLANNING,
                                        payload={"plan": plan}))

            elif kind == "on_chain_end" and name == "evidence_analyst":
                out = data.get("output") or {}
                final_evidence = out.get("evidence", final_evidence)
                yield _sse(SSEEvent(type="data", node="evidence", status=RunStatus.VALIDATING,
                                    payload={"evidence": final_evidence,
                                             "contradictions": out.get("contradictions", [])}))

            elif kind == "on_chain_end" and name == "decision":
                out = data.get("output") or {}
                final_decisions = out.get("decisions", final_decisions)
                ju = out.get("jev_usage", {})
                jev_in += ju.get("input_tokens", 0) or 0
                jev_out += ju.get("output_tokens", 0) or 0
                yield _sse(SSEEvent(type="data", node="decision", status=RunStatus.DECIDING,
                                    payload={"decisions": final_decisions,
                                             "research_gaps": out.get("research_gaps", []),
                                             "jev_debug": out.get("jev_debug", {})}))

            elif kind == "on_tool_start":
                yield _sse(SSEEvent(type="node", node=name, status=RunStatus.RESEARCHING,
                                    payload={"label": f"Tool: {name}", "tool": name,
                                             "args": data.get("input", {})}))

            elif kind == "on_tool_end":
                summary = _summarize_tool_output(name, data.get("output"))
                srcs = _extract_sources_from_tool(name, data.get("output"))
                yield _sse(SSEEvent(type="data", node=name, status=RunStatus.RESEARCHING,
                                    payload={"tool": name, "summary": summary, "sources": srcs}))

            elif kind == "on_chat_model_stream":
                chunk = data.get("chunk")
                token = getattr(chunk, "content", "") if chunk is not None else ""
                if token:
                    yield _sse(SSEEvent(type="token", node="synthesizer", payload={"token": token}))

            elif kind == "on_chain_end" and name == "synthesizer":
                out = data.get("output") or {}
                final_report = out.get("report", {})
                final_answer = out.get("answer", final_answer)

            elif kind == "on_chain_end" and name == "finalize":
                out = data.get("output") or {}
                final_sources = out.get("sources", [])

        cost = compute_cost(llm_in, llm_out, jev_in, jev_out).model_dump()
        yield _sse(SSEEvent(type="data", node="finalize", status=RunStatus.COMPLETE,
                            payload={"report": final_report, "answer": final_answer,
                                     "sources": final_sources, "evidence": final_evidence,
                                     "decisions": final_decisions, "cost": cost}))
        yield _sse(SSEEvent(type="done", status=RunStatus.COMPLETE, payload={}))
    except Exception as exc:  # surface backend errors to the UI
        yield _sse(SSEEvent(
            type="error", status=RunStatus.ERROR,
            payload={"message": f"{type(exc).__name__}: {exc}"},
        ))
        yield _sse(SSEEvent(type="done", status=RunStatus.ERROR, payload={}))


@app.post("/api/research")
async def research(
    body: ResearchRequest,
    request: Request,
    authorization: Optional[str] = Header(default=None),
) -> EventSourceResponse:
    """Stream a research run as Server-Sent Events."""
    uid = await verify_firebase_token(authorization)
    return EventSourceResponse(_run_stream(body, uid))

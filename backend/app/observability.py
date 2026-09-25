"""Langfuse tracing setup.

Provides a per-request LangChain CallbackHandler so every LangGraph/LangChain call in a research
run shows up as a single Langfuse trace. Uses langfuse v2's LangChain integration.
"""
from __future__ import annotations

from typing import Optional

from app.config import settings

try:
    from langfuse.callback import CallbackHandler  # langfuse v2 LangChain integration
except Exception:  # pragma: no cover - import guard so the app still boots without langfuse
    CallbackHandler = None  # type: ignore[assignment]


def make_langfuse_handler(
    *,
    run_id: str,
    user_id: Optional[str] = None,
    query: Optional[str] = None,
) -> Optional["CallbackHandler"]:
    """Build a Langfuse callback handler for one research run, or None if not configured.

    Pass the returned handler in the LangChain/LangGraph config `callbacks` list.
    """
    if not settings.langfuse_enabled or CallbackHandler is None:
        return None

    return CallbackHandler(
        public_key=settings.LANGFUSE_PUBLIC_KEY,
        secret_key=settings.LANGFUSE_SECRET_KEY,
        host=settings.LANGFUSE_BASE_URL,
        session_id=run_id,
        user_id=user_id,
        trace_name="market-intelligence-run",
        metadata={"run_id": run_id, "query": query, "phase": "1-skeleton"},
    )

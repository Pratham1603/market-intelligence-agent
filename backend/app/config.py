"""Central configuration and environment loading.

Reads the repo-root `.env` (one level above /backend) so backend and frontend share one secrets
file. Also aliases TYPESAFE_AI_API_KEY -> TYPESAFE_API_KEY, which is what the typesafe-sdk expects.
"""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

# Repo root is the parent of the /backend directory.
REPO_ROOT = Path(__file__).resolve().parents[2]
ENV_PATH = REPO_ROOT / ".env"
load_dotenv(ENV_PATH)

# Decisions: Laya AI (replaces TypeSafe AI Jev)
_laya_key = os.getenv("LAYA_API_KEY") or os.getenv("TYPESAFE_AI_API_KEY") or os.getenv("TYPESAFE_API_KEY", "")
_laya_base = os.getenv("LAYA_BASE_URL") or os.getenv("TYPESAFE_BASE_URL", "https://api.laya.studio")
if _laya_key:
    os.environ.setdefault("LAYA_API_KEY", _laya_key)
    os.environ.setdefault("TYPESAFE_API_KEY", _laya_key)
if _laya_base:
    os.environ.setdefault("LAYA_BASE_URL", _laya_base)
    os.environ.setdefault("TYPESAFE_BASE_URL", _laya_base)

# Google GenAI SDK reads GOOGLE_API_KEY or GEMINI_API_KEY. Ensure both are set.
_gemini_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY", "")
if _gemini_key:
    os.environ.setdefault("GOOGLE_API_KEY", _gemini_key)
    os.environ.setdefault("GEMINI_API_KEY", _gemini_key)


class Settings:
    """Lightweight settings accessor. Reads from the environment loaded above."""

    # LLM (Google Gemini)
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "") or os.getenv("GOOGLE_API_KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-flash-lite-latest")

    # Legacy LLM compatibility
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

    # Data / research
    CONTEXT_DEV_API_KEY: str = os.getenv("CONTEXT_DEV_API_KEY", "")

    # Decisions: Laya AI
    LAYA_API_KEY: str = os.getenv("LAYA_API_KEY", "") or os.getenv("TYPESAFE_AI_API_KEY", "") or os.getenv("TYPESAFE_API_KEY", "")
    LAYA_BASE_URL: str = os.getenv("LAYA_BASE_URL", "https://api.laya.studio")
    LAYA_MOCK: bool = os.getenv("LAYA_MOCK", "false").lower() in ("true", "1", "yes")

    # Backward compatibility
    TYPESAFE_API_KEY: str = os.getenv("TYPESAFE_API_KEY", "")

    # Tracing
    LANGFUSE_SECRET_KEY: str = os.getenv("LANGFUSE_SECRET_KEY", "")
    LANGFUSE_PUBLIC_KEY: str = os.getenv("LANGFUSE_PUBLIC_KEY", "")
    LANGFUSE_BASE_URL: str = os.getenv("LANGFUSE_BASE_URL", "https://us.cloud.langfuse.com")

    # Firebase (used only to verify ID tokens; no service account)
    FIREBASE_PROJECT_ID: str = os.getenv("FIREBASE_PROJECT_ID", "market-research-agent-84560")

    # CORS — the Next.js dev origin
    FRONTEND_ORIGINS: list[str] = [
        o.strip()
        for o in os.getenv("FRONTEND_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
        if o.strip()
    ]

    @property
    def langfuse_enabled(self) -> bool:
        return bool(self.LANGFUSE_SECRET_KEY and self.LANGFUSE_PUBLIC_KEY)


settings = Settings()

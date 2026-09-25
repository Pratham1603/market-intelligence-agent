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

# The typesafe-sdk reads TYPESAFE_API_KEY, but our .env names it TYPESAFE_AI_API_KEY.
# Alias it here so `TypeSafeClient()` picks it up with no extra wiring.
if not os.getenv("TYPESAFE_API_KEY") and os.getenv("TYPESAFE_AI_API_KEY"):
    os.environ["TYPESAFE_API_KEY"] = os.environ["TYPESAFE_AI_API_KEY"]


class Settings:
    """Lightweight settings accessor. Reads from the environment loaded above."""

    # LLM
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

    # Data / research
    CONTEXT_DEV_API_KEY: str = os.getenv("CONTEXT_DEV_API_KEY", "")

    # Decisions
    TYPESAFE_API_KEY: str = os.getenv("TYPESAFE_API_KEY", "")

    # Tracing
    LANGFUSE_SECRET_KEY: str = os.getenv("LANGFUSE_SECRET_KEY", "")
    LANGFUSE_PUBLIC_KEY: str = os.getenv("LANGFUSE_PUBLIC_KEY", "")
    LANGFUSE_BASE_URL: str = os.getenv("LANGFUSE_BASE_URL", "https://us.cloud.langfuse.com")

    # Firebase (used only to verify ID tokens; no service account)
    FIREBASE_PROJECT_ID: str = os.getenv("FIREBASE_PROJECT_ID", "market-intelligence-2145e")

    # CORS — the Next.js dev origin
    FRONTEND_ORIGINS: list[str] = os.getenv(
        "FRONTEND_ORIGINS", "http://localhost:3000"
    ).split(",")

    @property
    def langfuse_enabled(self) -> bool:
        return bool(self.LANGFUSE_SECRET_KEY and self.LANGFUSE_PUBLIC_KEY)


settings = Settings()

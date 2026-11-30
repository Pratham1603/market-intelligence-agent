"""Test configuration.

Ensures the app is importable, loads the repo-root .env (keys), and opts DeepEval out of telemetry.
The DeepEval judge is pinned to gpt-4o-mini to keep eval cost low (see JUDGE_MODEL).
"""
import os
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

# Loading app.config triggers dotenv + the TYPESAFE_API_KEY alias.
from app.config import settings  # noqa: E402,F401

os.environ.setdefault("DEEPEVAL_TELEMETRY_OPT_OUT", "YES")
os.environ.setdefault("DEEPEVAL_RESULTS_FOLDER", str(BACKEND_ROOT / ".deepeval"))

# LLM judge model for DeepEval metrics.
JUDGE_MODEL = "gemini-flash-lite-latest"

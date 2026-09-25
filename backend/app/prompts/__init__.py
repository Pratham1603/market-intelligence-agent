"""Centralized prompt library.

All prompts live here (not scattered across nodes) so they can be reviewed, versioned, and reused.
Conventions:
  - XML-style delimiters (<role>, <instructions>, <untrusted_web_content>, ...) structure every
    prompt and clearly separate trusted instructions from untrusted data.
  - Untrusted content (the user query, scraped web text) is always wrapped in <untrusted_*> tags
    and passed through `sanitize_untrusted()` to defeat prompt-injection / delimiter break-out.
  - System prompts are stable module-level constants so their long static prefix is eligible for
    OpenAI automatic prompt caching (identical prefix across calls).
"""
from app.prompts.library import (  # noqa: F401
    PLANNER_SYSTEM,
    RESEARCHER_SYSTEM,
    SUMMARIZER_SYSTEM,
    EVIDENCE_SYSTEM,
    SYNTHESIZER_SYSTEM,
    DYNAMIC_QUESTIONS_SYSTEM,
    INJECTION_GUARD,
    sanitize_untrusted,
    wrap_untrusted,
    render_planner_user,
    render_summarizer_user,
    render_evidence_user,
    render_synthesizer_user,
    render_dynamic_questions_user,
)

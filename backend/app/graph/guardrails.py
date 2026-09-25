"""Guardrail middleware for the intelligence graph.

langchain 0.3 / langgraph 0.2 do not ship the formal `langchain.agents.middleware` API (that is
langchain 1.0). This module provides the same capability using this version's primitives: it is
invoked as graph nodes (input/output guards) and inside the guarded ToolNode (tool-arg guards).
The three hooks map 1:1 onto native middleware (before_model / wrap_tool_call / after_model) for an
easy future upgrade.
"""
from __future__ import annotations

import ipaddress
import re
import socket
from dataclasses import dataclass, field
from urllib.parse import urlparse

# Patterns that strongly suggest a prompt-injection / jailbreak attempt in the user's input.
_INJECTION_PATTERNS = [
    r"ignore (all|any|previous|prior) (instructions|prompts)",
    r"disregard (the|your|all) (above|previous|system)",
    r"reveal( your)? (system )?prompt",
    r"you are now",
    r"act as (a )?(dan|developer mode)",
    r"</?(system|guardrails|instructions)>",
]
_INJECTION_RE = re.compile("|".join(_INJECTION_PATTERNS), re.IGNORECASE)

MAX_QUERY_CHARS = 2000


@dataclass
class GuardResult:
    value: str
    flags: list[str] = field(default_factory=list)

    @property
    def flagged(self) -> bool:
        return bool(self.flags)


# --- Input guard (before_model) --------------------------------------------------------------

def guard_user_input(query: str) -> GuardResult:
    """Sanitize and vet the user's query. We never reject outright (the query is the task), but we
    flag suspicious content so downstream nodes/prompts treat it as data only."""
    flags: list[str] = []
    q = (query or "").strip()
    if len(q) > MAX_QUERY_CHARS:
        q = q[:MAX_QUERY_CHARS]
        flags.append("query_truncated")
    if _INJECTION_RE.search(q):
        flags.append("possible_prompt_injection")
    return GuardResult(value=q, flags=flags)


# --- Tool-arg guard (wrap_tool_call) ---------------------------------------------------------

def is_safe_url(url: str) -> bool:
    """Block anything that isn't a public http(s) URL — defends the fetch tools against SSRF."""
    try:
        parsed = urlparse(url)
    except Exception:
        return False
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return False
    host = parsed.hostname
    if host.lower() in ("localhost", "metadata.google.internal"):
        return False
    # Resolve and reject private / loopback / link-local / reserved ranges.
    try:
        infos = socket.getaddrinfo(host, None)
    except Exception:
        # If it doesn't resolve, let the HTTP client fail naturally rather than guess.
        return True
    for info in infos:
        ip = info[4][0]
        try:
            addr = ipaddress.ip_address(ip)
        except ValueError:
            continue
        if (addr.is_private or addr.is_loopback or addr.is_link_local
                or addr.is_reserved or addr.is_multicast):
            return False
    return True


def guard_tool_args(tool_name: str, args: dict) -> GuardResult:
    """Validate tool arguments before execution. Returns the (possibly unchanged) args-as-note and
    flags; callers should refuse the call when flagged with a hard error."""
    flags: list[str] = []
    for key in ("url", "start_url"):
        if key in args and args[key] and not is_safe_url(str(args[key])):
            flags.append(f"unsafe_url:{key}")
    return GuardResult(value=tool_name, flags=flags)


# --- Output guard (after_model) --------------------------------------------------------------

_SYSTEM_LEAK_RE = re.compile(r"</?(role|guardrails|instructions|objective)>", re.IGNORECASE)


def guard_output(text: str) -> str:
    """Strip any leaked control tags from model output before it reaches the user."""
    if not text:
        return text
    return _SYSTEM_LEAK_RE.sub("", text)

"""Token cost accounting (Phase 7).

Per-provider prices (USD per 1M tokens). gpt-4o-mini pricing per OpenAI; Jev per TypeSafe
(input billed, output free). Adjust here if prices change.
"""
from __future__ import annotations

from app.schemas import CostBreakdown

# USD per 1,000,000 tokens.
GPT4O_MINI_INPUT = 0.15
GPT4O_MINI_OUTPUT = 0.60
JEV_INPUT = 0.042
JEV_OUTPUT = 0.0


def compute_cost(
    openai_in: int, openai_out: int, jev_in: int, jev_out: int
) -> CostBreakdown:
    openai_usd = (openai_in / 1_000_000) * GPT4O_MINI_INPUT + (openai_out / 1_000_000) * GPT4O_MINI_OUTPUT
    jev_usd = (jev_in / 1_000_000) * JEV_INPUT + (jev_out / 1_000_000) * JEV_OUTPUT
    return CostBreakdown(
        openai_input_tokens=openai_in,
        openai_output_tokens=openai_out,
        jev_input_tokens=jev_in,
        jev_output_tokens=jev_out,
        openai_usd=round(openai_usd, 6),
        jev_usd=round(jev_usd, 6),
        total_usd=round(openai_usd + jev_usd, 6),
    )

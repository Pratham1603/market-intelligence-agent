"""Token cost accounting (Phase 7).

Per-provider prices (USD per 1M tokens). Gemini Free tier is free ($0.00).
Laya AI 20-call trial is free ($0.00).
"""
from __future__ import annotations

from app.schemas import CostBreakdown

# USD per 1,000,000 tokens (Gemini free tier = 0.0, Laya free trial = 0.0).
GEMINI_INPUT = 0.0
GEMINI_OUTPUT = 0.0
LAYA_INPUT = 0.0
LAYA_OUTPUT = 0.0


def compute_cost(
    llm_in: int, llm_out: int, dec_in: int, dec_out: int
) -> CostBreakdown:
    gemini_usd = (llm_in / 1_000_000) * GEMINI_INPUT + (llm_out / 1_000_000) * GEMINI_OUTPUT
    laya_usd = (dec_in / 1_000_000) * LAYA_INPUT + (dec_out / 1_000_000) * LAYA_OUTPUT
    return CostBreakdown(
        gemini_input_tokens=llm_in,
        gemini_output_tokens=llm_out,
        openai_input_tokens=llm_in,
        openai_output_tokens=llm_out,
        laya_input_tokens=dec_in,
        laya_output_tokens=dec_out,
        jev_input_tokens=dec_in,
        jev_output_tokens=dec_out,
        gemini_usd=round(gemini_usd, 6),
        openai_usd=round(gemini_usd, 6),
        laya_usd=round(laya_usd, 6),
        jev_usd=round(laya_usd, 6),
        total_usd=round(gemini_usd + laya_usd, 6),
    )

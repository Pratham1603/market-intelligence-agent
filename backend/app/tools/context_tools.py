"""Context.dev capabilities exposed as LangChain tools for the Researcher agent.

Each tool returns a compact JSON string (so the tool node can parse sources/documents into graph
state) and applies tool-arg guardrails (SSRF-safe URLs). The LLM calls these via tool-calling.
"""
from __future__ import annotations

import json

from langchain_core.tools import tool

from app.graph.guardrails import guard_tool_args, is_safe_url
from app.tools.context_dev import ContextDevError, context_client

SCRAPE_CHAR_CAP = 6000


@tool
async def search_web(query: str) -> str:
    """Search the live web for a query and return ranked results (url, title, description).
    Use this first to discover the most relevant and authoritative pages."""
    try:
        results = await context_client.search_web(query)
    except ContextDevError as e:
        return json.dumps({"error": str(e)})
    slim = [
        {"url": r.get("url"), "title": r.get("title"),
         "description": r.get("description"), "relevance": r.get("relevance")}
        for r in results[:8]
    ]
    return json.dumps({"query": query, "results": slim})


@tool
async def scrape_url(url: str) -> str:
    """Fetch a single web page and return its clean Markdown content. Use this on the most relevant
    URLs from search to read their actual text (prices, model names, dates)."""
    guard = guard_tool_args("scrape_url", {"url": url})
    if guard.flagged:
        return json.dumps({"error": f"Refused unsafe URL ({', '.join(guard.flags)})", "url": url})
    try:
        doc = await context_client.scrape(url, markdown=True)
    except ContextDevError as e:
        return json.dumps({"error": str(e), "url": url})
    md = (doc.get("markdown") or "")[:SCRAPE_CHAR_CAP]
    return json.dumps({"url": doc.get("url", url), "markdown": md})


@tool
async def map_site_urls(domain: str) -> str:
    """Discover the available URLs on a website/domain, with page titles and descriptions.
    Use this to find the right page (e.g. a pricing or docs page) on a known company site."""
    try:
        urls = await context_client.map_urls(domain, max_links=40)
    except ContextDevError as e:
        return json.dumps({"error": str(e), "domain": domain})
    return json.dumps({"domain": domain, "urls": urls[:40]})


@tool
async def web_answers(task: str) -> str:
    """Ask the web a focused research question and get a synthesized answer with source URLs.
    Use for quick factual lookups when a full scrape is unnecessary."""
    try:
        data = await context_client.answers(task, mode="fast")
    except ContextDevError as e:
        return json.dumps({"error": str(e)})
    return json.dumps(data)[:SCRAPE_CHAR_CAP]


@tool
async def get_brand(domain: str) -> str:
    """Retrieve a company's brand profile (logos, colors, description, social links) by domain."""
    if not is_safe_url(f"https://{domain}"):
        return json.dumps({"error": "unsafe domain", "domain": domain})
    try:
        data = await context_client.retrieve_brand(domain, lookup="domain")
    except ContextDevError as e:
        return json.dumps({"error": str(e), "domain": domain})
    return json.dumps(data)[:SCRAPE_CHAR_CAP]


# Tools the Researcher agent is allowed to use.
RESEARCH_TOOLS = [search_web, scrape_url, map_site_urls, web_answers, get_brand]
RESEARCH_TOOLS_BY_NAME = {t.name: t for t in RESEARCH_TOOLS}

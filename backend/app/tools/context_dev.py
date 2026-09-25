"""Async client for the Context.dev API (https://api.context.dev/v1).

Base URL + Bearer auth. Response caching is provided server-side by Context.dev (scrape is cached
by default), which doubles as our web-fetch prompt cache. The `search` and `scrape` request/response
shapes here are verified against the live API; the remaining endpoints follow the documented shapes.
"""
from __future__ import annotations

from typing import Any, Optional

import httpx

from app.config import settings

BASE_URL = "https://api.context.dev/v1"


class ContextDevError(RuntimeError):
    """Raised when the Context.dev API returns an error payload."""


class ContextDevClient:
    def __init__(self, api_key: Optional[str] = None, timeout: float = 90.0) -> None:
        self._key = api_key or settings.CONTEXT_DEV_API_KEY
        self._timeout = timeout

    @property
    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self._key}", "Content-Type": "application/json"}

    async def _request(self, method: str, path: str, **kw: Any) -> dict[str, Any]:
        async with httpx.AsyncClient(timeout=self._timeout) as client:
            resp = await client.request(method, f"{BASE_URL}{path}", headers=self._headers, **kw)
        try:
            data = resp.json()
        except Exception:
            resp.raise_for_status()
            raise ContextDevError(f"Non-JSON response ({resp.status_code}) from {path}")
        if resp.status_code >= 400:
            msg = data.get("message") or data.get("error_code") or "unknown error"
            raise ContextDevError(f"{path} -> {resp.status_code}: {msg}")
        return data

    # --- Web data -----------------------------------------------------------------------------

    async def search_web(self, query: str) -> list[dict[str, Any]]:
        """POST /web/search -> ranked results [{url,title,description,relevance}]."""
        data = await self._request("POST", "/web/search", json={"query": query})
        return data.get("results", [])

    async def scrape(self, url: str, *, markdown: bool = True, html: bool = False) -> dict[str, Any]:
        """POST /web/scrape -> clean content. Returns {url, markdown, title?}."""
        formats: dict[str, Any] = {}
        if markdown:
            formats["markdown"] = True
        if html:
            formats["html"] = True
        data = await self._request("POST", "/web/scrape", json={"url": url, "formats": formats})
        md = (data.get("markdown") or {}).get("data")
        return {"url": data.get("url", url), "markdown": md or "", "raw": data}

    async def map_urls(self, domain: str, max_links: int = 50) -> list[dict[str, Any]]:
        """GET /web/urls -> discovered URLs with metadata."""
        data = await self._request(
            "GET", "/web/urls", params={"domain": domain, "maxLinks": max_links}
        )
        return data.get("urls") or data.get("results") or []

    async def crawl(self, url: str) -> dict[str, Any]:
        """POST /web/crawl -> pages as markdown following site links."""
        return await self._request("POST", "/web/crawl", json={"url": url})

    async def answers(self, task: str, schema: Optional[dict] = None, mode: str = "fast") -> dict[str, Any]:
        """POST /web/answers -> JSON-shaped answer with source URLs."""
        body: dict[str, Any] = {"query": task, "mode": mode}
        if schema:
            body["format"] = schema
        return await self._request("POST", "/web/answers", json=body)

    async def styleguide(self, domain: str) -> dict[str, Any]:
        """GET /web/styleguide -> colors, typography, fonts."""
        return await self._request("GET", "/web/styleguide", params={"domain": domain})

    # --- Brand & people -----------------------------------------------------------------------

    async def retrieve_brand(self, identifier: str, lookup: str = "domain") -> dict[str, Any]:
        """POST /brand/retrieve -> brand profile (logos, colors, socials)."""
        return await self._request(
            "POST", "/brand/retrieve", json={"type": lookup, "identifier": identifier}
        )

    async def search_brand(self, query: str) -> list[dict[str, Any]]:
        """GET /brand/search -> brand profiles for autocomplete."""
        data = await self._request("GET", "/brand/search", params={"query": query})
        return data.get("results") or data.get("brands") or []

    async def enrich_people(self, clues: dict[str, Any]) -> dict[str, Any]:
        """POST /people/enrich -> matched person profile (Beta)."""
        return await self._request("POST", "/people/enrich", json=clues)


# Module-level singleton (stateless / safe to share).
context_client = ContextDevClient()

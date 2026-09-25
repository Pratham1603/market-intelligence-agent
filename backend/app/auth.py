"""Verify Firebase ID tokens WITHOUT a service account.

Firebase ID tokens are RS256 JWTs signed by Google. We validate them against Google's public x509
certs, checking signature, audience (= project id) and issuer. No Admin SDK / service account key
needed — which keeps the backend stateless per our architecture.

Phase 1 note: verification is best-effort. If a token is missing or invalid we return None
(anonymous) rather than rejecting, so the walking skeleton is easy to exercise. Later phases can
flip this to hard-require a valid uid.
"""
from __future__ import annotations

import time
from typing import Optional

import httpx
import jwt

from app.config import settings

_CERTS_URL = (
    "https://www.googleapis.com/robot/v1/metadata/x509/"
    "securetoken@system.gserviceaccount.com"
)
_ISSUER = f"https://securetoken.google.com/{settings.FIREBASE_PROJECT_ID}"

# Simple in-process cert cache.
_certs: dict[str, str] = {}
_certs_expiry: float = 0.0


async def _get_certs() -> dict[str, str]:
    global _certs, _certs_expiry
    if _certs and time.time() < _certs_expiry:
        return _certs
    async with httpx.AsyncClient(timeout=10) as client:
        resp = await client.get(_CERTS_URL)
        resp.raise_for_status()
        _certs = resp.json()
        # Respect Cache-Control max-age when present; default 1h.
        cache_control = resp.headers.get("Cache-Control", "")
        max_age = 3600
        for part in cache_control.split(","):
            part = part.strip()
            if part.startswith("max-age="):
                try:
                    max_age = int(part.split("=", 1)[1])
                except ValueError:
                    pass
        _certs_expiry = time.time() + max_age
    return _certs


async def verify_firebase_token(authorization: Optional[str]) -> Optional[str]:
    """Return the uid for a valid `Authorization: Bearer <idToken>` header, else None."""
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    try:
        header = jwt.get_unverified_header(token)
        kid = header.get("kid")
        certs = await _get_certs()
        cert_pem = certs.get(kid)
        if not cert_pem:
            return None
        public_key = _load_key(cert_pem)
        claims = jwt.decode(
            token,
            public_key,
            algorithms=["RS256"],
            audience=settings.FIREBASE_PROJECT_ID,
            issuer=_ISSUER,
        )
        return claims.get("user_id") or claims.get("sub")
    except Exception:
        # Best-effort in Phase 1: treat as anonymous.
        return None


def _load_key(cert_pem: str):
    from cryptography import x509
    from cryptography.hazmat.backends import default_backend

    cert = x509.load_pem_x509_certificate(cert_pem.encode(), default_backend())
    return cert.public_key()

# Market Intelligence Platform

Agentic market-intelligence app: ask a query, an agent workflow researches the web, extracts
evidence, makes typed decisions about what changed and how impactful it is, and returns a
structured, sourced report with recommended actions.

> **New here?** Read [`CLAUDE.md`](./CLAUDE.md) — it holds the architecture, decisions, env quirks,
> and the phase roadmap with current status.

## Architecture

```
Next.js frontend (Firebase Auth + Firestore, client-side)
        │  POST /api/research  ── SSE ──▶  streams back
        ▼
FastAPI backend (stateless) — LangGraph:
   Planner → Researcher (Context.dev) → Evidence (gpt-4o-mini) → Decision (Jev) ⟲ → Synthesizer
   + Langfuse tracing
```

The backend never touches Firestore. The frontend persists everything (runs, sources, evidence,
decisions, reports) under Firestore security rules.

## Stack

Next.js · FastAPI · LangGraph/LangChain · OpenAI gpt-4o-mini · Context.dev · TypeSafe AI "Jev" ·
Langfuse · Firebase (Auth + Firestore) · DeepEval.

## Layout

```
/backend    FastAPI + LangGraph agent graph  (see backend/app)
/frontend   Next.js app (App Router, TS, Tailwind)
firestore.rules   Owner-only Firestore security rules
.env        Secrets (root, NEVER committed)
```

## Run locally

**Backend**
```bash
cd backend
python -m venv .venv
# Windows PowerShell:  .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# health: http://localhost:8000/health
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
# http://localhost:3000
```

## Configuration

Secrets live in the repo-root `.env` (read by the backend). Fill in `OPENAI_API_KEY` before running
the agent graph. The frontend reads public Firebase config from `frontend/.env.local`
(`NEXT_PUBLIC_FIREBASE_*`).

## Status

Built phase-by-phase. Current phase and roadmap are tracked in [`CLAUDE.md`](./CLAUDE.md).

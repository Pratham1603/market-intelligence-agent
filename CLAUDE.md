# CLAUDE.md — Agentic Market Intelligence Platform

> Read this first. It's the durable context for this project so any future Claude Code session
> (or human) can pick up without re-deriving decisions. Keep it updated at the end of each phase.

## What we're building

A market-intelligence platform: a user asks any query (e.g. *"What changed in Anthropic's API
pricing?"*) and an agent workflow researches the web, extracts evidence, makes typed decisions
about what changed and how impactful it is, and returns a structured, sourced intelligence report
with recommended actions. Reference UI: a chat/query box, a live research-progress timeline, and a
report with **Final Report / Sources / Evidence / Timeline** tabs plus impact cards.

## Architecture (decided — do not silently change)

```
Next.js frontend (owns Firebase Auth + ALL Firestore reads/writes under security rules)
   │  POST /api/research { query, context_slice, run_id }   (Firebase ID token in header)
   ▼
FastAPI backend  ── SSE events ──▶  Next.js  ── writes ──▶  Firestore
   │ STATELESS. No service account. Never touches Firestore directly.
   │ LangGraph: Planner → Researcher(Context.dev) → Evidence(gpt-4o-mini) → Decision(Jev) ⟲ → Synthesizer
   └ Langfuse tracing throughout
```

**Key architectural decisions (from the user):**
1. **Monorepo**: `/frontend` (Next.js) + `/backend` (FastAPI).
2. **Client-side Firestore only**: the frontend owns all persistence under Firestore security
   rules. The **backend is stateless** — no Firebase Admin SDK, no service account key. The backend
   receives the query + a pruned context slice, runs the graph, and **streams results back via SSE**;
   the frontend writes runs/sources/evidence/decisions/reports to Firestore as events arrive.
3. **Context engineering** happens in the frontend→backend handoff: the frontend reads prior
   runs/entities from Firestore and sends only the relevant slice (pruning); Jev answers each
   question in isolation (native).

## Stack

| Concern            | Choice                                                                 |
|--------------------|-----------------------------------------------------------------------|
| Frontend           | Next.js (App Router, TypeScript, Tailwind)                             |
| Auth               | Firebase Auth — Email/Password + Google                               |
| Persistence        | Firebase Firestore (client-side writes only)                          |
| Backend            | Python FastAPI + LangGraph + LangChain                                 |
| LLM                | OpenAI **gpt-4o-mini** via `langchain-openai`                         |
| Web research/data  | **Context.dev** REST API                                               |
| Decisions          | **TypeSafe AI "Jev"** via `typesafe-sdk` (Choice / Noul / Score)      |
| Tracing            | **Langfuse**                                                          |
| Testing            | **DeepEval**                                                          |
| Streaming          | SSE (`sse-starlette`), typed envelope `{ type, node, status, payload }`|

## Firebase project

- Project ID: `market-intelligence-2145e`
- Public web config lives in `firebase.md` (safe `NEXT_PUBLIC_FIREBASE_*` values).
- Firestore collections (data model): `users`, `research_runs`, `companies`/`entities`,
  `sources`, `documents`, `evidence`, `changes`, `decisions`, `reports`, `monitors`.
- Security rule principle: owner-only — `request.auth.uid == resource.data.user_id`.

## Secrets & env (`.env` at repo root — NEVER commit)

- `OPENAI_API_KEY` — **was EMPTY at project start; must be filled before the graph runs.**
- `CONTEXT_DEV_API_KEY` — `ctxt_secret_...` (present).
- `TYPESAFE_AI_API_KEY` — present. **The SDK expects `TYPESAFE_API_KEY`** — we alias it in
  `backend/app/config.py`. Watch this mismatch.
- `LANGFUSE_SECRET_KEY`, `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_BASE_URL` (US cloud) — present.
- Frontend `.env.local` holds only `NEXT_PUBLIC_FIREBASE_*` (public config from `firebase.md`).

## API gotchas / cheat-sheet

**Jev (`typesafe-sdk`, Python):**
```python
from typesafe_sdk import Choice, Noul, Score, TypeSafeClient
client = TypeSafeClient()  # reads TYPESAFE_API_KEY
resp = client.system_one(state, {
    "is_real":     Noul(instructions="Is this a genuine change"),
    "change_type": Choice(instructions="...", criteria={"pricing":"...","docs":"..."}),
    "impact":      Score(instructions="...", criteria=["low","medium","high"]),
})
resp.nouls["is_real"].noul            # 0..1 — the value IS the certainty (0.5 = undecided)
resp.choices["change_type"].choice / .confidence / .probabilities
resp.scores["impact"].score / .confidence
resp.usage.input_tokens               # ~$0.042/M input, output free; 70–500ms; parallel+isolated
```

**Dependency quirk (resolved):** `deepeval` pins `tenacity~=8.4.1`, which conflicts with
`typesafe-sdk`'s `tenacity>=9.0.0`. DeepEval is therefore kept OUT of `requirements.txt` and lives
in `backend/requirements-dev.txt`, to be installed in a separate `.venv-test` for Phase 8. Do not
merge them back together.

**Context.dev:** Base `https://api.context.dev/v1`, header `Authorization: Bearer ctxt_secret_...`.
Strict Zod validation (unknown keys → 400). Verified live shapes:
- `POST /web/search {query}` → `{results:[{url,title,description,relevance,markdown:{markdown,code}}]}`
- `POST /web/scrape {url, formats:{markdown:true,html?,...}}` → `{url, markdown:{requested,success,data}, ...}`
Other endpoints (documented, wired best-effort in `app/tools/context_dev.py`): `GET /web/urls` (map),
`POST /web/crawl`, `POST /web/answers`, `GET /web/styleguide`, `POST /brand/retrieve`,
`GET /brand/search`, `POST /people/enrich`. NOTE: `GET /news/search` returned 404 on this key — the
news capability may not be enabled; don't rely on it.

**Guardrail middleware decision:** langchain 0.3 / langgraph 0.2 do NOT have `langchain.agents.middleware`
(that's langchain 1.0's `create_agent` + `AgentMiddleware`). We deliberately did NOT upgrade (would
ripple through the working stack + typesafe pins). Guardrails are implemented in `app/graph/guardrails.py`
as three hooks (input / tool-arg / output) wired as graph nodes + inside the guarded tool node — they
map 1:1 to native middleware (before_model / wrap_tool_call / after_model) for a future upgrade.

## Repo layout

```
/                     root: .env (secrets), firebase.md, CLAUDE.md, .gitignore, firestore.rules, README.md
/backend              FastAPI + LangGraph
  app/main.py         FastAPI app, CORS, health, /api/research (SSE)
  app/config.py       env loading + TYPESAFE alias
  app/schemas.py      Pydantic models (mirror frontend/lib/types.ts)
  app/graph/          LangGraph nodes (planner, researcher, evidence, decision, synthesizer)
  app/tools/          context_dev.py, jev.py
  requirements.txt
  tests/              DeepEval suite
/frontend             Next.js app
  lib/firebase.ts     Firebase init
  lib/types.ts        TS types (mirror backend schemas)
```

## How to run (dev)

- Backend: `cd backend && .venv\Scripts\activate && uvicorn app.main:app --port 8001`
  (Frontend `.env.local` points `NEXT_PUBLIC_API_BASE_URL` at `http://127.0.0.1:8001`.)
- Frontend: `cd frontend && npm run dev` (http://localhost:3000)

**Gotchas learned:**
- `.env` is read at startup by `config.py` — after editing `.env` you MUST restart uvicorn (`--reload`
  watches `.py`, not `.env`). If `openai_key_set` shows false after adding the key, the OLD process is
  still bound.
- On Windows, force-killing a `uvicorn --reload` parent can orphan its worker child and leave a
  zombie LISTENING socket on the port (netstat shows a PID that `tasklist` says is gone). It blocks
  re-binding. We moved to port **8001** to sidestep a stuck 8000. To avoid orphans, prefer running
  WITHOUT `--reload` in background, or kill the whole process tree.
- Streaming/tracing: LangGraph node functions MUST accept `config: RunnableConfig` and forward it to
  every `llm.ainvoke(...)` / `tool.ainvoke(...)`. Without it, `astream_events` emits only `on_chain_*`
  (no token stream, no tool events) and Langfuse loses nested spans.

## Phase roadmap & STATUS

Build **one phase at a time**; stop after each and get the user's input before the next.
Full plan: `C:\Users\Skugal\.claude\plans\agile-mapping-storm.md`.

- **Phase 0 — Scaffolding** — _DONE_. Monorepo, deps, config, Firestore rules + data model.
  Backend venv installs clean; `/health` returns 200. Frontend typechecks clean.
- **Phase 1 — Walking skeleton** — _CODE-COMPLETE_. Auth (email/pw + Google) + themed login/signup,
  Firestore `users/{uid}` + `research_runs`/`reports` (client-side), stateless FastAPI `/api/research`
  SSE endpoint driving a single-node LangGraph (gpt-4o-mini) via `astream_events`, Langfuse callback
  tracing, Firebase ID-token verification (no service account). Verified: login page theme matches
  reference, dev server compiles, auth guard redirects, SSE pipe emits typed frames.
  LIVE end-to-end (real streamed answer + Langfuse trace + Firestore writes) is PENDING user setup:
  (1) OPENAI_API_KEY in .env, (2) enable Firestore + Email/Password & Google auth in Firebase console.
  Key files: backend `app/main.py` (SSE), `app/graph/skeleton.py`, `app/observability.py`, `app/auth.py`;
  frontend `lib/{auth-context,firestore,sse}.ts(x)`, `components/{AuthForm,Sidebar,ResearchView}.tsx`,
  `app/{login,signup,page}.tsx`. Dev launch config: `.claude/launch.json` (frontend).
- **Phase 2 — Context.dev research** — _CODE-COMPLETE_. Context.dev async client + LangChain tools
  (search_web, scrape_url, map_site_urls, web_answers, get_brand); intelligence graph
  `guard_input → planner → researcher_model ⇄ research_tools → finalize` (canonical LangGraph
  tool-calling loop, bounded by MAX_TOOL_ROUNDS=4); centralized `app/prompts/` library with XML
  delimiters + prompt-injection defanging + cache-stable system prefixes; guardrail middleware
  (input sanitize, SSRF-safe tool args, output guard). SSE now streams plan, tool calls, sources,
  tokens. Frontend: plan panel + Sources tab + tool-call timeline; persists sources+plan to reports.
  VERIFIED LIVE END-TO-END (real OpenAI + Context.dev): plan (4 tasks) → researcher loop
  (search_web + 3× scrape_url) → 9 sources → grounded streamed answer; 683 token events + 4 tool
  events flowing after the config-forwarding fix. Key files: `app/graph/{intelligence,planner,guardrails,state}.py`,
  `app/tools/{context_dev,context_tools}.py`, `app/prompts/library.py`, `app/main.py` (SSE),
  `frontend/components/ResearchView.tsx`.
- **Phase 3 — Evidence extraction** — _DONE, verified live_. `app/graph/evidence.py` extracts atomic
  sourced claims + contradictions via structured output; capped to MAX_DOCS=6 (context pruning).
- **Phase 4 — Jev decision engine** — _DONE, verified live_. `app/tools/jev.py` + `app/graph/decision.py`:
  Noul(is_real)/Choice(change_type)/Score(impact 0-100). `route_after_decision` loops back to research
  when gaps exist (bounded MAX_ITERATIONS=2). Async client uses `aclose()` (not close()).
- **Phase 5 — Synthesizer + report UI** — _DONE, verified live_. `app/graph/synthesizer.py` → structured
  Report (exec summary, key_changes+impact, actions). Frontend `ResearchView.tsx` has 4 tabs
  (Final Report / Sources / Evidence / Timeline) + Jev decision stat cards + cost footer.
- **Phase 6 — Dynamic states & questions** — _DONE_. `_dynamic_questions` generates 1-2 query-specific
  Jev questions (verified). Explicit `status` state machine (planning→researching→validating→deciding→
  synthesizing→complete) streamed to the UI.
- **Phase 7 — Cost / caching / context engineering** — _DONE, verified live_. `app/cost.py` computes USD;
  every ChatOpenAI has `stream_usage=True` (REQUIRED — streaming omits usage otherwise); usage summed
  from `on_chat_model_end` + Jev `.usage`; cost streamed + persisted. Prompt caching = stable system-prompt
  prefixes (usage now exposes `cache_read` tokens). Context pruning = MAX_DOCS/evidence caps.
- **Phase 8 — DeepEval test suite** — _DONE, 13 tests pass_. DeepEval 4.2.6 relaxes tenacity (<=10) so it
  installs in the MAIN venv (no split needed) — `requirements-dev.txt`. Tests: `tests/test_guardrails.py`
  (7 fast units), `tests/test_planner_jev.py` (3 integration), `tests/test_pipeline_deepeval.py`
  (AnswerRelevancy + Faithfulness, gpt-4o-mini judge). Run: `pytest` (fast) or `pytest -m integration`.

## UI structure (post-polish)
- **No tabs** — a 3-column layout (`lg:grid-cols-12`): left = Research progress + collapsible **Jev I/O
  inspector** (exact state/questions/response JSON); center = Final report card; right = Sources +
  Evidence cards. Fills horizontal space instead of stacking.
- **Dark mode**: semantic tokens redefined under `:root[data-theme="dark"]` + `prefers-color-scheme`;
  toggle in the sidebar (`lib/theme.ts`, applied in a `useEffect` — no `<script>` in layout, that
  triggers a Next warning). System dark works flash-free via CSS.
- **Markdown**: `components/Markdown.tsx` (react-markdown + remark-gfm) renders model output — fixes
  raw `**`/`##` showing. Synthesizer prompt also told to avoid markdown in field values.
- **Live sources**: backend emits sources on each `on_tool_end`; frontend merges them (dedupe by url)
  and shows favicons (Google s2 service). Freshness: prompts told "current year is 2026".
- **Dev gotcha**: rapid edits + a transient error corrupted the Turbopack `.next` cache and killed the
  HMR socket (browser showed stale `saveReport`/`Script` errors that were NOT in the files). Fix:
  stop preview, `rm -rf frontend/.next`, restart. A FRESH browser tab shows the true console (the tab
  buffer accumulates old errors across restarts).

## Full graph (final)
`guard_input → planner → researcher_model ⇄ research_tools → evidence_analyst → decision →
{apply_gaps → researcher_model (loop) | synthesizer} → finalize`. Node names must NOT equal a state
key (that's why the evidence node is `evidence_analyst`).

## Conventions

- Types: Pydantic (backend) is mirrored by TS types (frontend) — keep them in sync.
- Streaming envelope: `{ type, node, status, payload }` over SSE.
- Backend verifies the Firebase ID token via Google public certs over HTTP (no service account).
- Never commit `.env`. Frontend only ever gets `NEXT_PUBLIC_*` values.

## When you finish a phase

Update the **STATUS** list above (mark done, note anything that changed), and record any new API
quirks in the cheat-sheet so the next session doesn't rediscover them.

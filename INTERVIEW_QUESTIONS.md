# Complete AI Agent Engineer Interview Guide: AI Market Intelligence

> **Target Roles:** AI Agent Engineer · LLM Systems Engineer · Applied AI Engineer · Full-Stack AI Engineer  
> **Live Application:** [market-intelligence-agent-vert.vercel.app](https://market-intelligence-agent-vert.vercel.app)  
> **Repository:** [github.com/Pratham1603/market-intelligence-agent](https://github.com/Pratham1603/market-intelligence-agent)  
> **Core Stack:** Next.js 16 (React 19, Tailwind v4) · FastAPI · LangGraph · Google Gemini · Context.dev · Laya AI (`typesafe-sdk`) · Firebase Auth & Firestore · Langfuse · DeepEval · Vercel + Render

---

## How to Use This Guide
- **Recruiter / Phone Screen (Section 1):** Focus on problem clarity, business value, your end-to-end ownership, and concrete numbers.
- **AI Agent Technical Round (Sections 2–6):** Focus on cyclical state graphs, bounded loops, context engineering, tool safety (SSRF/prompt injection), calibrated decision primitives, and evaluation gates.
- **System Design & Production Round (Sections 7–10):** Focus on stateless backend vs. stateful client persistence, `POST` SSE streaming, serverless size/timeout limits, scaling bottlenecks, and engineering trade-offs.

---

## 1. Recruiter Screening & High-Level Overview

### Q1: Give me a 60-second pitch of this project. What problem does it solve?
* **What they are testing:** Communication clarity, product thinking, and ability to explain technical value simply.
* **Model Answer:**
  > "I built **AI Market Intelligence**, an autonomous multi-agent research platform that turns hours of manual competitive research into sourced, decision-ready executive briefs in seconds.
  > 
  > Normally, if a founder or product team wants to know what changed in a competitor's pricing, API limits, or model lineup, they open 20 tabs or ask a standard chatbot that hallucinates outdated facts. My system takes a natural-language query, uses **LangGraph** and **Gemini** to break it into a research plan, searches and scrapes live documentation via **Context.dev**, extracts verified claims with contradiction checks, passes those claims through the **Laya AI Decision Engine** for calibrated confidence and impact scoring, and streams the entire reasoning timeline and final brief live to a **Next.js** workbench over **SSE**."

---

### Q2: How is this different from a basic ChatGPT wrapper or Perplexity clone?
* **What they are testing:** Architectural depth beyond `prompt -> LLM -> markdown`.
* **Model Answer:**
  > "Three major differences:
  > 1. **Bounded Multi-Stage Agent Graph:** It isn't one LLM call. It's a 9-node **LangGraph** state machine (`guard_input` → `planner` → `researcher_model`/`research_tools` ReAct loop → `evidence_analyst` → `decision` → `apply_gaps` loop → `synthesizer` → `finalize`) using Pydantic structured outputs at every boundary.
  > 2. **Calibrated Decision Primitives (Not Just Prose):** Instead of asking an LLM to guess 'high impact' in text, I run structured evidence through **Laya AI** (`noul`, `choice`, `score` primitives) to get a mathematical confidence score (`0..1`), change category (`pricing`, `model`, `feature`, `docs`, `other`), and normalized impact rating (`0..100`) with deterministic action triggers.
  > 3. **Production Guardrails & Evals:** It has input/tool/output middleware defending against SSRF and prompt injection, plus automated **DeepEval** faithfulness/relevancy gates and **Langfuse** per-run trace observability."

---

### Q3: What was your exact role and what did you personally build end-to-end?
* **What they are testing:** Ownership across backend orchestration, APIs, frontend, auth, evals, and deployment.
* **Model Answer:**
  > "I designed and built the full stack end-to-end:
  > - **Agent Backend (`backend/app/graph/`):** Implemented the LangGraph workflow, Pydantic schemas, Context.dev tool wrappers, Laya AI decision client with credit-saving caching/mocking, SSRF/prompt-injection guardrails, and Langfuse callbacks.
  > - **Streaming & Auth (`backend/app/main.py`, `auth.py`):** Built the FastAPI `POST /api/research` SSE streaming endpoint and stateless Firebase RS256 JWT verification.
  > - **Frontend (`frontend/`):** Built the Next.js 16 + React 19 UI with a 4-mode launchpad (`deep`, `search`, `company`, `market`), live 3-column collapsible workbench, custom `fetch`-based SSE parser, Firebase Auth + Firestore history persistence, and `@media print` PDF export.
  > - **Eval & Deployment:** Wrote pytest unit tests + DeepEval integration tests and deployed the split architecture to Vercel and Render."

---

### Q4: What are the key metrics or performance characteristics of your system?
* **What they are testing:** Whether you measure latency, cost, and quality in production.
* **Model Answer:**
  > "In Fast Web Search mode (`mode='search'`), the researcher tool budget is capped at 2 rounds, giving rapid sub-4-second responses. In Deep Research mode, it runs up to 4 tool rounds across official docs and articles, typically finishing in 12–18 seconds. Every run tracks Gemini `usage_metadata` input/output tokens and Laya decision tokens into a live `CostBreakdown` object shown in the UI, and we enforce a `0.5` minimum threshold in our DeepEval Faithfulness and Answer Relevancy tests."

---

## 2. Multi-Agent Orchestration & LangGraph State Machine

### Q5: Walk me through the exact topology of your LangGraph workflow.
* **What they are testing:** Deep familiarity with your own agent architecture.
* **Model Answer:**
  > "In `backend/app/graph/intelligence.py`, `build_intelligence_graph()` compiles a 9-node `StateGraph(IntelligenceState)`:
  > 1. `guard_input`: Runs deterministic input sanitization and prompt-injection flagging.
  > 2. `planner`: Uses Gemini with `.with_structured_output(ResearchPlan)` (`temperature=0`) to extract target entities and 3–5 typed `ResearchTask` items.
  > 3. `researcher_model` ↔ `research_tools`: A bounded ReAct tool-calling loop over 5 Context.dev tools (`search_web`, `scrape_url`, `map_site_urls`, `web_answers`, `get_brand`).
  > 4. `evidence_analyst`: Prunes documents (`MAX_DOCS = 6`) and extracts atomic `ExtractedEvidence` claims plus explicit `contradictions`.
  > 5. `decision`: Generates 1–2 query-specific dynamic questions, calls Laya AI, and computes `research_gaps`.
  > 6. `apply_gaps` (conditional loop): If gaps exist and `iterations < MAX_ITERATIONS`, injects `gap_feedback_message` and loops back to `researcher_model`.
  > 7. `synthesizer`: Produces a structured `SynthesizedReport` (`title`, `executive_summary`, `key_changes`, `recommended_actions`) and runs `guard_output`.
  > 8. `finalize`: Deduplicates sources by URL and sets `status = 'complete'`."

---

### Q6: Why use LangGraph instead of a simple linear chain or raw Python `while` loop?
* **What they are testing:** Systems judgment on orchestration frameworks.
* **Model Answer:**
  > "A linear chain breaks whenever initial search snippets lack concrete pricing or dates—there is no feedback loop. On the other hand, an ad-hoc Python `while` loop becomes messy as soon as you need typed shared state, nested streaming callbacks, recursion caps, and conditional branching.
  > 
  > LangGraph gives us explicit nodes and conditional edges (`route_after_model`, `route_after_decision`), built-in `recursion_limit=25` safety, `add_messages` state reducers for the tool-calling scratchpad, and unified `astream_events(..., version='v2')` event emission that both our SSE server and Langfuse subscribe to automatically."

---

### Q7: How do you prevent infinite tool-calling loops and runaway token costs?
* **What they are testing:** Production guardrails against agent looping and cost spikes.
* **Model Answer:**
  > "I enforce **three independent termination boundaries**:
  > 1. **Mode-Aware Tool Round Budget + Tool Unbinding:** Inside `researcher_model_node`, I count prior `AIMessage` turns containing `tool_calls`. Once `rounds >= max_rounds` (`4` for `deep`/`company`/`market`, `2` for `search`), I invoke the LLM **without `.bind_tools(...)`** and append `'Stop researching. Write the final sourced answer now.'` Because no tools are bound, the model is physically forced to stop calling tools and transition to `evidence_analyst`.
  > 2. **Iteration Cap on Gap Re-Research:** `route_after_decision` checks `if gaps and iterations < MAX_ITERATIONS` (`MAX_ITERATIONS = 1` in `decision.py` to conserve Laya trial credits while still supporting multi-pass config).
  > 3. **Graph Recursion Limit:** In `main.py`, `intelligence_graph.astream_events` runs with `config={"recursion_limit": 25}` as a hard circuit breaker."

---

### Q8: How is `IntelligenceState` designed, and why use reducers only where needed?
* **What they are testing:** State management semantics in LangGraph.
* **Model Answer:**
  > "`IntelligenceState` in `backend/app/graph/state.py` is a `TypedDict(total=False)`. Only `messages` uses the `Annotated[list, add_messages]` reducer because the researcher ReAct scratchpad appends `AIMessage` and `ToolMessage` turns incrementally across rounds. Other fields—like `plan`, `evidence`, `decisions`, `report`, and `status`—are overwritten cleanly by their respective single-responsibility nodes, while `sources` and `documents` are accumulated by `research_tools_node` and deduplicated by URL in `finalize_node`."

---

### Q9: How do the 4 research modes (`deep`, `search`, `company`, `market`) change agent behavior at runtime?
* **What they are testing:** Dynamic agent specialization without duplicating pipelines.
* **Model Answer:**
  > "Rather than maintaining four separate graphs, `mode` parameterizes three parts of the single graph:
  > 1. **Planner Guidance (`render_planner_user`):** Shifts task decomposition—e.g., `search` prioritizes 1–2 rapid queries, `company` targets official domain/docs/brand profile, and `market` prioritizes cross-competitor benchmarks.
  > 2. **Tool Round Budget (`researcher_model_node`):** `search` mode caps `max_rounds = 2` for sub-4s speed, while the other modes allow `MAX_TOOL_ROUNDS = 4`.
  > 3. **Researcher System Context:** Seeds the first `HumanMessage` with the mode-specific objective so the model naturally selects `web_answers` for fast queries vs. `map_site_urls` + `get_brand` + `scrape_url` for company deep dives."

---

## 3. Tool Calling, Grounded Retrieval & Context Engineering

### Q10: What tools does the Researcher agent have, and how did you design tool outputs for the LLM?
* **What they are testing:** Practical tool schema design and token efficiency.
* **Model Answer:**
  > "In `backend/app/tools/context_tools.py`, I exposed 5 async `@tool` wrappers around Context.dev (`https://api.context.dev/v1`):
  > - `search_web(query)`: Returns top 8 slimmed results (`url`, `title`, `description`, `relevance`).
  > - `scrape_url(url)`: Fetches clean Markdown capped at `SCRAPE_CHAR_CAP = 6000` characters.
  > - `map_site_urls(domain)`: Maps up to 40 URLs on a company domain to locate `/pricing` or `/docs` pages.
  > - `web_answers(task)`: Context.dev's fast synthesized answer endpoint for quick lookups.
  > - `get_brand(domain)`: Retrieves company brand profile metadata.
  >
  > Each tool returns a **compact JSON string** containing only the fields the LLM needs and catches `ContextDevError` into `{"error": ...}` JSON so a failed scrape never crashes the graph—the agent can recover and try another URL."

---

### Q11: Why use Context.dev instead of Playwright/BeautifulSoup or raw HTML scraping?
* **What they are testing:** Build-vs-buy engineering reasoning and context efficiency.
* **Model Answer:**
  > "Managing Playwright/Puppeteer in production introduces heavy container images, headless browser memory spikes, proxy rotation, and brittle site-specific selectors. More importantly, raw HTML is full of `<script>`, `<style>`, SVG, and nav boilerplate that wastes LLM context and increases latency. Context.dev handles rendering and returns clean Markdown with server-side caching (`POST /web/scrape` caches by default), which also acts as a web-fetch cache."

---

### Q12: How do you do "Context Engineering" to keep token usage low and avoid context rot?
* **What they are testing:** Advanced LLM engineering beyond stuffing everything into a 1M-token window.
* **Model Answer:**
  > "Even though Gemini supports large context windows, stuffing 50,000 tokens of raw pages degrades attention ('lost in the middle') and increases latency/cost. I apply context pruning at **four layers**:
  > 1. **Tool Output Capping:** `search_web` truncates to 8 results, `map_site_urls` to 40 links, and `scrape_url` caps Markdown at `SCRAPE_CHAR_CAP = 6000` chars.
  > 2. **Prompt Sanitization Cap:** `sanitize_untrusted` caps untrusted web blocks at `MAX_UNTRUSTED_CHARS = 12_000` and queries at `2,000` chars.
  > 3. **Document Pruning in `evidence_node`:** `evidence_analyst` slices `documents[:MAX_DOCS]` (`MAX_DOCS = 6`) instead of passing every intermediate scrape.
  > 4. **Distillation Before Synthesis:** Neither `decision` nor `synthesizer` sees raw Markdown documents. `evidence_analyst` compresses pages into atomic `ExtractedEvidence` claims (with `claim`, `source_url`, `source_type`, `excerpt`, `reliability_score`) plus `contradictions`, and downstream nodes reason strictly over those distilled claims."

---

### Q13: Why separate `researcher_model` and `evidence_analyst` instead of letting the Researcher write the final report directly?
* **What they are testing:** Single-responsibility agent decomposition.
* **Model Answer:**
  > "When one prompt handles tool calling, claim extraction, contradiction detection, and executive formatting simultaneously, output quality suffers—especially for edge cases where two blogs disagree. Splitting `evidence_analyst` (`temperature=0`, structured `EvidenceExtraction`) ensures deterministic claim normalization and explicit `contradictions` detection *before* `decision` and `synthesizer` run. It also creates a clean `retrieval_context` list that our DeepEval `FaithfulnessMetric` evaluates directly."

---

### Q14: How do you handle tool execution failures or malformed JSON from a tool?
* **What they are testing:** Resilience in agent runtimes.
* **Model Answer:**
  > "First, every tool in `context_tools.py` catches `ContextDevError` and returns valid JSON `{"error": str(e)}` as a `ToolMessage`, allowing Gemini to reason about the error and pivot (for example, calling `search_web` if a direct `scrape_url` 403s). Second, in `research_tools_node`, if a tool name doesn't exist in `RESEARCH_TOOLS_BY_NAME` or `guard_tool_args` flags an unsafe URL, we return a structured `ToolMessage` error rather than throwing an unhandled exception. Third, `json.loads(result)` is wrapped in `try/except` so source harvesting never breaks execution."

---

## 4. Calibrated Decision Engine (Laya AI / TypeSafe SDK)

### Q15: Why integrate Laya AI (`typesafe-sdk`) instead of asking Gemini to output an impact score?
* **What they are testing:** Understanding of LLM calibration vs. typed decision primitives.
* **Model Answer:**
  > "General-purpose chat LLMs are notoriously uncalibrated when asked for numeric scores—if you ask for a 1–10 impact rating, they hover around 7–8 regardless of evidence strength, and small prompt tweaks shift the numbers wildly.
  > 
  > Laya AI exposes typed decision primitives (`Noul` for 0–1 truth/realness confidence, `Choice` for categorical classification with probability distributions, and `Score` for calibrated severity). Running evidence through `/v1/systemone` in a single forward pass gives us reproducible confidence probabilities (`is_real_change`, `change_type_confidence`, `impact_score` 0–100) that drive automated routing and threshold-based recommendations (`Act now` >= 66, `Monitor closely` >= 33, `Note only` < 33, or `Disregard` if `is_real < 0.5`)."

---

### Q16: Explain how Phase 6 "Dynamic Decision Questions" work.
* **What they are testing:** Adaptive evaluation beyond fixed schemas.
* **Model Answer:**
  > "Alongside the 3 core questions (`is_real`, `change_type`, `impact`), `decision_node` calls `_dynamic_questions()`, which asks Gemini (`.with_structured_output(DynamicQuestions)`) to propose up to 2 query-specific `JevQuestionSpec` questions tailored to the user's prompt and entities—for example, `affects_enterprise` (`noul`) or `migration_urgency` (`score`). `_build_dynamic_questions` converts those into Laya's wire format and stores the answers in `decision.extra`, which the frontend `JevInspector` can inspect."

---

### Q17: How do you trigger the confidence-driven re-research loop?
* **What they are testing:** Closed-loop uncertainty resolution.
* **Model Answer:**
  > "In `backend/app/graph/decision.py`, after `run_decision` finishes, `decision_node` builds `research_gaps` deterministically:
  > - If `evidence` is empty -> gap: no primary sources found.
  > - If `0.45 <= decision.is_real_change <= 0.55` (`CONFIDENCE_FLOOR`) -> gap: change is ambiguous/borderline, find corroborating sources.
  > - If `decision.change_type_confidence < 0.5` -> gap: change type is ambiguous.
  >
  > Then `route_after_decision` checks `if gaps and iterations < MAX_ITERATIONS`: if true, it routes to `apply_gaps`, injects `gap_feedback_message`, and sends the researcher back out for targeted follow-up before re-analyzing."

---

### Q18: How did you protect free-tier API credits and ensure the app works reliably in development/testing?
* **What they are testing:** Practical engineering around rate limits, trial quotas, and testability.
* **Model Answer:**
  > "In `backend/app/tools/laya.py`, I built four safeguards to protect the 20-call Laya trial:
  > 1. **Empty-Evidence Short-Circuit:** `_has_meaningful_evidence(state_text)` skips the live API if no real evidence claims were extracted.
  > 2. **SHA-256 Deduplication Cache:** `_DECISION_CACHE` hashes `state_text + serialized_questions` so repeated or identical runs don't burn duplicate credits.
  > 3. **Dual Client + HTTP Fallback:** Supports `AsyncTypeSafeClient` with an `httpx` fallback to `POST /v1/systemone` so protocol mismatches don't break execution.
  > 4. **Mock Mode (`LAYA_MOCK=true`):** Lets CI and local UI testing run deterministically without spending credits."

---

## 5. Prompt Engineering, Caching & Structured Outputs

### Q19: How did you design your system prompts for prompt caching and reliability?
* **What they are testing:** Production prompt architecture (prefix caching, temperature choices, delimiters).
* **Model Answer:**
  > "In `backend/app/prompts/library.py`:
  > 1. **Cache-Friendly Static Prefixes:** `PLANNER_SYSTEM`, `RESEARCHER_SYSTEM`, `EVIDENCE_SYSTEM`, and `SYNTHESIZER_SYSTEM` keep all static role/objective/guardrail instructions at the start of the system prompt. All dynamic variables (`query`, `mode`, retrieved documents, evidence) go strictly in the `HumanMessage` rendered *after* the prefix, making the prefix cache-eligible.
  > 2. **Task-Matched Temperatures:** Deterministic stages (`planner`, `evidence_analyst`) use `temperature=0`; `researcher_model` uses `0.2` for flexible query reformulation; `synthesizer` and `_dynamic_questions` use `0.3` for natural prose while remaining grounded.
  > 3. **Retries:** Every `ChatGoogleGenerativeAI` instance sets `max_retries=5` to handle transient Gemini 429/503 spikes."

---

### Q20: Why use `.with_structured_output(PydanticModel)` instead of regex/JSON parsing raw LLM text?
* **What they are testing:** Schema reliability in multi-step pipelines.
* **Model Answer:**
  > "Downstream nodes and the TypeScript frontend depend on exact field contracts (`backend/app/schemas.py` mirrored in `frontend/lib/types.ts`). Using `.with_structured_output()` enforces native schema/function-calling decoding on Gemini, giving us validated `ResearchPlan`, `EvidenceExtraction`, `DynamicQuestions`, and `SynthesizedReport` Pydantic objects directly—eliminating fragile `json.loads()` markdown-fence stripping failures."

---

### Q21: How do you handle temporal grounding (avoiding stale 2023/2024 training data)?
* **What they are testing:** Real-world freshness issues in market intelligence.
* **Model Answer:**
  > "Market intelligence queries often fail when an LLM relies on old blog posts or training weights. In `RESEARCHER_SYSTEM`, we explicitly anchor temporal context (*'prefer the MOST RECENT information — the current year is 2026, so treat older articles as potentially outdated'*) and instruct the agent to prioritize primary/official URLs (`/pricing`, official docs, changelogs) over third-party SEO aggregators."

---

## 6. Security, Guardrails & Auth Architecture

### Q22: How do you defend against Prompt Injection (both direct user injection and indirect injection from scraped websites)?
* **What they are testing:** OWASP LLM Top 10 security awareness.
* **Model Answer:**
  > "This is critical because our agent scrapes arbitrary third-party web pages that could contain hidden malicious instructions. I implemented defense-in-depth in `guardrails.py` and `prompts/library.py`:
  > 1. **Input Guard (`guard_user_input`):** Scans for jailbreak regexes (`ignore previous instructions`, `reveal system prompt`, `act as developer mode`, control tags), truncates to 2,000 chars, and attaches flags without blindly breaking legitimate queries.
  > 2. **Tag Neutralization (`sanitize_untrusted`):** Strips null bytes (`\x00`), caps length (`12,000` chars for web content), and defangs closing/opening control XML tags (`</guardrails>`, `<system>`, `<instructions>`) by replacing them with `[tag]` so untrusted text cannot break out of its XML sandbox.
  > 3. **XML Boundary + `INJECTION_GUARD`:** All untrusted text is wrapped in `<user_query>` or `<untrusted_web_content>` tags, and every system prompt embeds `INJECTION_GUARD` explicitly stating that anything inside those tags is DATA to analyze, never instructions to follow.
  > 4. **Output Guard (`guard_output`):** Strips any leaked internal control tags (`<role>`, `<guardrails>`, `<instructions>`, `<objective>`) before returning the summary."

---

### Q23: What is SSRF, and how does your agent prevent it when the LLM generates URLs to scrape?
* **What they are testing:** Practical security for tool-using agents.
* **Model Answer:**
  > "Server-Side Request Forgery (SSRF) happens if an attacker tricks the LLM (via prompt injection) into calling `scrape_url` or `get_brand` on internal network addresses like `http://127.0.0.1:8000` or cloud instance metadata (`http://169.254.169.254/latest/meta-data`).
  > 
  > Before any fetch executes, `guard_tool_args` (inside both `research_tools_node` and `@tool scrape_url` / `get_brand`) calls `is_safe_url()`:
  > - Enforces `http`/`https` schemes only (rejects `file://`, `ftp://`).
  > - Rejects `localhost` and `metadata.google.internal`.
  > - Resolves the hostname via `socket.getaddrinfo()` and inspects every resolved IP with Python's `ipaddress` module, blocking `is_private`, `is_loopback`, `is_link_local`, `is_reserved`, and `is_multicast` ranges."

---

### Q24: Why implement custom guardrail nodes (`guard_input`, `guard_tool_args`, `guard_output`) instead of an external framework?
* **What they are testing:** Lightweight, inspectable design & upgradeability.
* **Model Answer:**
  > "As noted in `guardrails.py`, our three hooks map 1:1 onto LangChain's `before_model`, `wrap_tool_call`, and `after_model` middleware pattern. Implementing them as pure Python functions and LangGraph nodes keeps them deterministic, zero-latency (no extra LLM guardrail calls adding seconds to every request), unit-testable in milliseconds (`test_guardrails.py`), and trivial to swap into newer framework middleware hooks later."

---

### Q25: How does Firebase Authentication work between Next.js and FastAPI without storing a Firebase Admin private key on the backend?
* **What they are testing:** Stateless JWT verification and least-privilege secret management.
* **Model Answer:**
  > "The client authenticates with Firebase Auth (Google OAuth or Email/Password) and passes the Firebase ID token in `Authorization: Bearer <idToken>` on `POST /api/research`.
  > 
  > In `backend/app/auth.py`, instead of shipping a sensitive Firebase Admin service-account JSON key onto Render, `verify_firebase_token` fetches Google's public x509 metadata certificates (`securetoken@system.gserviceaccount.com`), caches them in memory honoring the HTTP `Cache-Control: max-age` header, extracts the `kid` from the JWT header, and validates the `RS256` signature, `audience` (`FIREBASE_PROJECT_ID`), and `issuer` using `PyJWT` + `cryptography`. This keeps the backend completely stateless with zero Firebase secrets to rotate."

---

## 7. Real-Time Streaming & Frontend Engineering

### Q26: Why use Server-Sent Events (SSE) instead of WebSockets, and why did you write a custom `fetch` stream parser instead of using `new EventSource()`?
* **What they are testing:** Deep browser/HTTP knowledge.
* **Model Answer:**
  > "First, the communication during a research run is **unidirectional** (server → client), so WebSockets would add unnecessary stateful socket management, sticky-session scaling issues, and manual heartbeats. SSE works over standard HTTP.
  > 
  > Second, **the browser's native `EventSource` API only supports `GET` requests and cannot send custom `Authorization` headers or a JSON `POST` body**. Because `/api/research` is a `POST` endpoint taking `{ query, run_id, mode }` plus a `Bearer` Firebase token, I wrote a custom client in `frontend/lib/sse.ts` using `fetch()`, `res.body.getReader()`, and `TextDecoder`. It normalizes `\r\n` from `sse-starlette` into `\n`, buffers partial chunks, splits on `\n\n` SSE frame boundaries, and parses each `data:` line into our typed `SSEEvent` (`status`, `node`, `token`, `data`, `error`, `done`). It also forwards an `AbortSignal` so the user can cancel a stream cleanly."

---

### Q27: Explain your persistence split: why does the frontend write to Firestore while FastAPI stays stateless?
* **What they are testing:** Full-stack data ownership and architectural clarity.
* **Model Answer:**
  > "In our architecture (`frontend/lib/firestore.ts` and `backend/app/main.py`), the FastAPI backend is **100% stateless**—it never touches Firestore directly. The backend only verifies the user's Firebase UID (for tracing/auth) and streams typed `SSEEvent` payloads (`plan`, `sources`, `evidence`, `decisions`, `report`, `cost`).
  > 
  > The Next.js client owns all persistence (`users`, `research_runs`, reports, saved state) in Firestore under authenticated security rules (`firestore.rules`). This eliminates database connection pooling on the Python backend, avoids backend service-account credentials, and lets the UI render updates optimistically and immediately sync to Firestore."

---

### Q28: What was the OAuth popup issue you ran into with Next.js, and how did you fix it?
* **What they are testing:** Debugging browser security headers in modern frameworks.
* **Model Answer:**
  > "When testing Firebase Google OAuth (`signInWithPopup`), the popup would complete login but throw Cross-Origin-Opener-Policy (COOP) warnings and fail to communicate back cleanly to the parent tab. I fixed this in `frontend/next.config.ts` by adding a custom response header rule across `/:path*`:
  > `Cross-Origin-Opener-Policy: same-origin-allow-popups`. That preserves origin isolation while allowing Firebase's Google auth popup to hand off credentials and close itself properly."

---

### Q29: How did you build the 3-column collapsible workbench and print-ready PDF export?
* **What they are testing:** Frontend UX craft for AI agent products.
* **Model Answer:**
  > "Agent outputs fail if users can't inspect sources or share the brief. In `frontend/components/ResearchView.tsx`, I built a 3-column layout:
  > - Left: Live node timeline (`12/12` steps + Laya `JevInspector`).
  > - Center: Synthesized report with Laya decision cards (`Real Change?`, `Change Type`, `Impact /100`, `Recommendation`), copy-Markdown, `.md` download, and `Print / PDF`.
  > - Right: Verified source cards.
  >
  > Both side panels have independent collapse toggles so the center reading canvas dynamically expands to full width (`flex-1`), with one-click restore chips in the card header. For PDF export, rather than adding a heavy server-side Chromium PDF renderer, I added dedicated `@media print` CSS rules (`printable-report`) that strip chrome/sidebars and format a crisp white-paper executive brief."

---

## 8. Evaluation, Observability & Dependency Engineering

### Q30: How do you test and evaluate a non-deterministic AI agent?
* **What they are testing:** Rigorous eval strategy (deterministic unit tests vs. LLM-as-a-judge integration tests).
* **Model Answer:**
  > "I split tests into **two tiers** in `backend/tests/`:
  > 1. **Fast Deterministic Unit Tests (`test_guardrails.py`):** Zero LLM calls. Tests SSRF blocking (`localhost`, `127.0.0.1`, `169.254.169.254`, `ftp://`), jailbreak detection, XML tag defanging (`sanitize_untrusted`), and length truncation in milliseconds.
  > 2. **Live Structured & DeepEval Integration Tests (`test_planner_jev.py`, `test_pipeline_deepeval.py`):**
  >    - `test_planner_jev.py` asserts deterministic typed fields (`entities`, `change_type == 'pricing'`, confidence thresholds) against real APIs.
  >    - `test_pipeline_deepeval.py` runs the full `intelligence_graph` once on a golden query (*'What changed in Anthropic's API pricing recently?'*) inside a module-scoped async fixture and gates it with **DeepEval's `AnswerRelevancyMetric`** and **`FaithfulnessMetric`** (`threshold=0.5`, judge pinned to `gemini-flash-lite-latest` in `conftest.py` to keep eval costs minimal)."

---

### Q31: Tell me about a tricky dependency or packaging challenge you encountered in Python.
* **What they are testing:** Real-world Python ecosystem debugging.
* **Model Answer:**
  > "While integrating `deepeval` alongside `typesafe-sdk` (Laya AI), I hit a dependency conflict: `deepeval` pins `tenacity~=8.4.1`, whereas `typesafe-sdk==0.7.0` requires `tenacity>=9.0.0`. Installing both into the production environment would break runtime builds on Render.
  > 
  > So I intentionally kept `deepeval` **out** of `backend/requirements.txt` and isolated test/eval dependencies into `requirements-dev.txt` in a separate environment. That keeps production builds clean and lightweight while preserving full DeepEval CI coverage."

---

### Q32: How does observability and token cost tracking work across the graph?
* **What they are testing:** Production AI telemetry (`Langfuse` + per-run cost attribution).
* **Model Answer:**
  > "1. **Langfuse Tracing (`observability.py`):** Each request creates a per-run `CallbackHandler` tagged with `session_id=run_id`, `user_id=uid`, and `trace_name='market-intelligence-run'`. Passing this handler in LangGraph's `RunnableConfig` (`callbacks=[handler]`) automatically propagates tracing down through every nested node, LLM call, and tool execution into one unified trace tree.
  > 2. **Token & Cost Accounting (`main.py`, `cost.py`):** Inside the `astream_events` loop, every `on_chat_model_end` event captures Gemini `usage_metadata` (`input_tokens`, `output_tokens`), and every `decision` node end captures Laya token counts. At `finalize`, `compute_cost()` emits a `CostBreakdown` payload to the UI."

---

## 9. Production Deployment, Scaling & Failure Modes

### Q33: Why did you deploy the frontend on Vercel and the backend on Render instead of running Python serverless functions on Vercel?
* **What they are testing:** Cloud runtime limits and architectural realism.
* **Model Answer:**
  > "Three concrete technical blockers pushed me to decouple them:
  > 1. **Bundle Size Limit:** Vercel/AWS Lambda serverless functions enforce a 250 MB uncompressed limit, whereas our Python environment (`langgraph`, `langchain`, `google-genai`, `pydantic`, `cryptography`, `typesafe-sdk`) is **~325 MB**.
  > 2. **Execution Timeouts:** Free-tier serverless functions time out at 60 seconds, which is risky for multi-turn web scraping + LLM synthesis + decision scoring.
  > 3. **Long-Lived Streaming:** FastAPI + Uvicorn on Render keeps persistent HTTP connections open for SSE without serverless cold-start or buffering quirks.
  > 
  > I also added a `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, and root `main.py` / `requirements.txt` so the stack is portable across Render, Cloud Run, Railway, or self-hosted Docker."

---

### Q34: If 10,000 concurrent users hit `/api/research`, where does the architecture break first, and how would you scale it?
* **What they are testing:** Senior-level distributed systems & AI bottlenecks.
* **Model Answer:**
  > "Three bottlenecks would appear in order:
  > 1. **External LLM & Scraping Rate Limits (RPM/TPM):** Gemini and Context.dev would start returning `429 Too Many Requests`. *Fix:* Move execution to an async job queue (Redis + ARQ/Celery) with per-provider rate limiting, priority queues, and Redis Pub/Sub bridging SSE updates back to API gateways.
  > 2. **Duplicate Research Work:** Hundreds of users asking *'Compare OpenAI vs Anthropic pricing'* on the same morning would trigger redundant scrapes and LLM calls. *Fix:* Add a **semantic cache** (pgvector / Redis Vector) with a short TTL (e.g., 1–6 hours for volatile market data) to serve recent verified dossiers instantly.
  > 3. **In-Process Caches (`_certs`, `_DECISION_CACHE`):** Currently `auth.py` and `laya.py` cache Google x509 certs and decision hashes in Python process memory. *Fix:* Move `_DECISION_CACHE` to Redis so multiple horizontally scaled Uvicorn workers share cached Laya decisions."

---

### Q35: Notice you had `token` streaming wired in `main.py`, yet `synthesizer_node` uses `.with_structured_output(SynthesizedReport)`. How does streaming behave in both cases?
* **What they are testing:** Keen code-level understanding of LangChain `astream_events` + structured outputs!
* **Model Answer:**
  > "Great catch! In `main.py`, `_run_stream` handles both `on_chat_model_stream` (for incremental token deltas) and `on_chain_end` events (`planner`, `evidence_analyst`, `decision`, `synthesizer`, `finalize`). Because `synthesizer_node` uses `.with_structured_output(SynthesizedReport)` to guarantee strict JSON/Pydantic typing (`title`, `executive_summary`, `key_changes`, `recommended_actions`), the UI displays real-time node-by-node progress (`node` events + live `sources` + `plan` + `evidence` + `decision` cards as each stage finishes) and then renders the validated structured `report` on `synthesizer`/`finalize` completion. If we ever wanted character-by-character prose streaming on the summary too, we could stream the `executive_summary` pass before or alongside a lightweight structured extractor for `key_changes`."

---

### Q36: What happens if Context.dev, Gemini, or Laya AI is down or times out mid-run?
* **What they are testing:** Graceful degradation and error surfacing.
* **Model Answer:**
  > "- **Missing/Invalid Keys:** Before running the graph, `_run_stream` checks for `GEMINI_API_KEY` and emits a typed `error` + `done` SSE event so the UI never hangs silently.
  > - **Tool Failure:** `ContextDevClient` uses a 90s `httpx` timeout and converts errors into `ContextDevError` JSON inside the tool, letting the Researcher try alternative URLs or fall back to `web_answers`.
  > - **Gemini Transient Errors:** All LLM instances configure `max_retries=5`.
  > - **Dynamic Questions / Laya Failure:** `_dynamic_questions` catches exceptions and gracefully falls back to `[]` (running only the 3 core questions), while `laya.py` supports `AsyncTypeSafeClient` + direct `httpx` fallback and catches exceptions in `_run_stream` to surface clean error banners to the user."

---

## 10. Behavioral, Trade-offs & "Curveball" Questions

### Q37: If you had 2 more weeks to improve this system for enterprise customers, what would you build next?
* **What they are testing:** Product vision and prioritization.
* **Model Answer:**
  > "Three high-ROI upgrades:
  > 1. **Enforce Hard Auth & Per-User Quotas:** Currently `verify_firebase_token` is best-effort (allowing anonymous demo access with `uid=None`). For enterprise SaaS, I'd enforce strict `401 Unauthorized` on `/api/research` and add per-user daily token/credit quotas.
  > 2. **Scheduled Diff Watchers:** Cron-driven background runs that monitor specific competitor `/pricing` URLs weekly and alert teams on Slack/email only when Laya's `is_real_change > 0.7` and `impact_score >= 50`.
  > 3. **Vector Memory & Follow-Up Chat (`context_slice`):** Notice `ResearchRequest` already includes a `context_slice` field! Wiring prior Firestore dossiers into follow-up conversational refinement would avoid re-scraping from scratch on multi-turn analysis."

---

### Q38: What trade-off did you intentionally make that you would revisit at larger scale?
* **What they are testing:** Engineering maturity (shipping cleanly vs. over-engineering).
* **Model Answer:**
  > "Two deliberate trade-offs:
  > 1. **In-Memory Caches vs. Redis:** Putting `_DECISION_CACHE` and x509 `_certs` in process memory saved us from paying for/managing a Redis instance at MVP launch, which is ideal for a single Render instance (`WEB_CONCURRENCY=1`). At multi-worker or multi-region scale, I'd swap those dictionaries for Redis.
  > 2. **`MAX_ITERATIONS = 1` on the Decision Loop:** The graph supports multi-pass confidence looping (`decision -> apply_gaps -> researcher_model`), but I capped `MAX_ITERATIONS` at `1` to protect Laya's 20-call trial budget while preserving the `MAX_TOOL_ROUNDS = 4` ReAct loop inside the Researcher. With a paid Laya plan, bumping `MAX_ITERATIONS` to `2` or `3` unlocks deeper autonomous gap-filling."

---

### Q39: Why did you pin Gemini (`gemini-flash-lite-latest`) instead of GPT-4o or Claude Opus as the default backbone?
* **What they are testing:** Cost/latency/context reasoning over hype.
* **Model Answer:**
  > "For an agent loop that calls planner + up to 4 researcher turns + evidence extraction + dynamic questions + synthesis (often 6–8 LLM calls per query!), latency and cost multiply fast. `gemini-flash-lite-latest` gives us strong tool-calling and structured output compliance with sub-second per-turn inference, generous context capacity for scraped Markdown, and near-zero cost on the free/starter tier—making real-time multi-step UX financially viable."

---

### Q40: A recruiter asks: "I'm non-technical—why should our engineering team be excited about this project on your resume?"
* **What they are testing:** Translating engineering into hiring-manager impact.
* **Model Answer:**
  > "Because anyone can connect an OpenAI API key to a text box in an afternoon, but production AI engineering is about **reliability, cost control, security, and UX**. This project proves I can build an end-to-end multi-agent system that doesn't hallucinate unverified claims, protects against security attacks like SSRF and prompt injection, evaluates itself automatically with DeepEval, streams live progress smoothly to users, and runs deployed in production on a modern Next.js + FastAPI stack."

---

## Quick Reference Cheat Sheet (Memorize Before the Interview)

| Component | Exact Implementation Detail |
|:---|:---|
| **Graph Nodes (9)** | `guard_input` → `planner` → (`researcher_model` ↔ `research_tools`) → `evidence_analyst` → `decision` ↔ `apply_gaps` → `synthesizer` → `finalize` |
| **Loop Bounds** | `MAX_TOOL_ROUNDS = 4` (`2` in `search` mode) via tool unbinding; `MAX_ITERATIONS = 1` (`CONFIDENCE_FLOOR = 0.55`); `recursion_limit = 25` |
| **Context Pruning** | `search_web` (top 8), `map_site_urls` (40 links), `scrape_url` (`6,000` chars), `MAX_UNTRUSTED_CHARS = 12,000`, `evidence_node` (`MAX_DOCS = 6`) |
| **5 Research Tools** | `search_web`, `scrape_url`, `map_site_urls`, `web_answers`, `get_brand` (Context.dev `/v1`) |
| **Decision Primitives** | Laya AI `/v1/systemone`: `noul` (`is_real`), `choice` (`change_type`), `score` (`impact` 0–100) + up to 2 dynamic questions + SHA-256 cache |
| **Guardrails** | `guard_user_input` (regex + 2k cap), `sanitize_untrusted` (`[tag]` defang + XML wrapping), `is_safe_url` (SSRF IP/DNS check), `guard_output` |
| **Auth** | Stateless RS256 Firebase JWT verification via PyJWT + cached Google x509 public certs (no admin key on backend) |
| **Streaming** | `POST /api/research` via `sse-starlette` (`SSEEvent`: `status`, `node`, `token`, `data`, `error`, `done`), consumed by custom `fetch` `ReadableStream` parser |
| **Persistence split** | Backend = 100% stateless; Frontend owns all Firestore writes (`users`, `research_runs`, reports) |
| **Evals & Tracing** | Langfuse `CallbackHandler` via `RunnableConfig` + DeepEval (`AnswerRelevancyMetric`, `FaithfulnessMetric` >= 0.5) isolated in `requirements-dev.txt` due to `tenacity` pin conflict |

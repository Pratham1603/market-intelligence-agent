<div align="center">

<img src="./assets/banner.png" alt="AI Market Intelligence" width="100%" />

<br/>

[![Next.js](https://img.shields.io/badge/Next.js-15.0-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![LangGraph](https://img.shields.io/badge/LangGraph-Orchestration-blue?style=for-the-badge&logo=langchain&logoColor=white)](https://langchain-ai.github.io/langgraph/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-1.5_Flash_%2F_Pro-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://deepmind.google/technologies/gemini/)
[![Context.dev](https://img.shields.io/badge/Context.dev-Live_Web_Data-8b5cf6?style=for-the-badge)](https://context.dev/)
[![Laya AI](https://img.shields.io/badge/Laya_AI-Decision_Engine-10b981?style=for-the-badge)](https://typesafe.ai/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

<p align="center">
  <a href="#1-hero-section">Hero</a> •
  <a href="#4-overview">Overview</a> •
  <a href="#5-key-features">Features</a> •
  <a href="#6-architecture">Architecture</a> •
  <a href="#7-workflow">Workflow</a> •
  <a href="#8-tech-stack">Tech Stack</a> •
  <a href="#9-ai--ml-design">AI Design</a> •
  <a href="#11-getting-started">Getting Started</a> •
  <a href="#13-api-documentation">API</a> •
  <a href="#16-testing">Testing</a>
</p>

</div>

---

## Table of Contents

1. [Hero Section](#1-hero-section)
2. [Demo Video](#2-demo-video)
3. [Screenshots](#3-screenshots)
4. [Overview](#4-overview)
5. [Key Features](#5-key-features)
6. [Architecture](#6-architecture)
7. [Workflow](#7-workflow)
8. [Tech Stack](#8-tech-stack)
9. [AI / ML Design](#9-ai--ml-design)
10. [Project Structure](#10-project-structure)
11. [Getting Started](#11-getting-started)
12. [Environment Variables](#12-environment-variables)
13. [API Documentation](#13-api-documentation)
14. [Database Design](#14-database-design)
15. [Security](#15-security)
16. [Testing](#16-testing)
17. [Deployment](#17-deployment)
18. [Monitoring & Observability](#18-monitoring--observability)
19. [Performance & Evaluation](#19-performance--evaluation)
20. [Roadmap](#20-roadmap)
21. [Limitations](#21-limitations)
22. [Contributing](#22-contributing)
23. [License & Acknowledgements](#23-license--acknowledgements)

---

## 1. Hero Section

<img src="./assets/banner.png" alt="AI Market Intelligence" width="100%" />

- **Product Name:** AI Market Intelligence Layer
- **Tagline:** Autonomous multi-agent market investigation, grounded evidence extraction, and calibrated executive decision briefings.
- **Badges:** Next.js 15, FastAPI, LangGraph, Google Gemini 1.5, Context.dev, Laya AI, MIT License.

---

## 2. Demo Video

<p align="center">
  <video src="./assets/demo.mp4" controls width="100%" poster="./assets/screenshots/workbench_3column.png">
    Your browser does not support the video tag. <a href="./assets/demo.mp4">Download Demo Video (.mp4)</a>
  </video>
</p>

> *Full 2.5-minute walkthrough showing autonomous task planning, live web scraping via Context.dev, calibrated Laya AI impact scoring, collapsible workbench sidebars, and 1-click PDF/Markdown export.*

---

## 3. Screenshots

| 1. Landing & Home Interface (4) | 2. Authentication & Sign-In (2) |
|:---:|:---:|
| <img src="./assets/screenshots/landing_home.png" alt="Landing Home Interface" width="100%" /> | <img src="./assets/screenshots/auth_login.png" alt="Authentication & Sign-In" width="100%" /> |
| *Hero launchpad with adaptive search modes, quick actions, and strategic inquiry prompt* | *Secure Google OAuth and credential login with living mosaic background* |

| 3. Three-Column Collapsible Research Workbench (1) | 4. Research History & Saved Reports Archive (3) |
|:---:|:---:|
| <img src="./assets/screenshots/workbench_3column.png" alt="3-Column Collapsible Research Workbench" width="100%" /> | <img src="./assets/screenshots/archive_history.png" alt="Research History & Saved Reports" width="100%" /> |
| *Real-time step timeline (12/12), synthesized report with Laya scores, and 23 verified sources with independent collapse toggles* | *Firebase Firestore cloud sync archive with instant dossier reloading and query management* |

---

## 4. Overview

### What the Product Does
The **AI Market Intelligence Layer** is an autonomous multi-agent platform designed for founders, strategy executives, product managers, and venture investors. Users input high-level market or competitive questions, and the agent decomposes the query, plans parallel research tasks, crawls live web and official documentation via Context.dev, evaluates impact through Laya AI, and synthesizes structured executive dossiers.

### The Problem It Solves
- **Manual Tab Hopping:** Analysts spend 4–8 hours manually searching competitor changelogs, API documentation, and pricing pages across dozens of browser tabs.
- **Hallucinated LLM Answers:** Standard chatbots generate outdated, unsourced claims without live web grounding.
- **No Quantitative Decision Calibration:** Raw text outputs do not provide confidence ratings, impact metrics, or contradiction alerts.

### Target Users
- **Strategy & Corporate Development Teams:** Real-time vendor comparisons and market shifts.
- **Product Managers & Founders:** Tracking competitor feature releases, pricing pivots, and API deprecations.
- **Investment Analysts & VCs:** Fast, sourced due-diligence briefs on technology companies.

---

## 5. Key Features

- **Autonomous Multi-Task Planner:** Automatically analyzes user queries and orchestrates parallelized search tasks.
- **4 Adaptive Strategic Modes:**
  - `01 // Deep Research`: Autonomous investigation, web scraping, and decision synthesis.
  - `02 // Fast Web Search`: Sub-3-second targeted search answering factual questions directly.
  - `03 // Company Focus`: Changelog, doc diffs, API pricing, and official release tracking.
  - `04 // Market Analysis`: Competitive benchmarking, vendor trade-offs, and pricing matrices.
- **Laya AI Decision Engine:** Typesafe evaluation determining real change certainty, change classification, and impact score (0–100).
- **Strict Contradiction Detection:** Cross-checks official vendor documentation against third-party news to flag discrepancies.
- **Fluid Collapsible Workbench:** Collapse Left (Progress `<<`) and Right (Sources `>>`) with the center report expanding across the entire width.
- **Executive Export Suite:** 1-click Markdown clipboard copy, `.md` download, and clean publication-ready PDF printing.
- **Persistent User Archive:** Every run, source, decision, and report is persisted to Cloud Firestore for 1-click query re-execution.

---

## 6. Architecture

```mermaid
flowchart TD
    User["Analyst / Executive Query"] --> Client["Next.js 15 Client (App Router)"]
    Client -->|Firebase ID Token Auth| Route["FastAPI POST /api/research"]
    
    subgraph LangGraph Orchestration State Machine
        Route --> Guard["Input Sanitize & SSRF Guard"]
        Guard --> Planner["Planner Node (Gemini 1.5)"]
        Planner --> Tools["Parallel Web Scraping (Context.dev REST API)"]
        Tools --> Evidence["Evidence Analyst (Atomic Claim Extraction)"]
        Evidence --> Laya["Laya AI Decision Engine (Impact & Contradiction)"]
        Laya -->|Research Gaps Detected| Planner
        Laya -->|Verification Complete| Synth["Dossier Synthesizer (Gemini 1.5)"]
    end
    
    Synth --> SSE["Server-Sent Events (SSE) Streamer"]
    SSE --> StreamView["Workbench Real-Time Timeline & Report"]
    StreamView --> Firestore["Firebase Firestore (Client-Side Encrypted Storage)"]
```

---

## 7. Workflow

```
[1. User Inquiry]
       │
       ▼
[2. Input Guard] ──▶ Defangs prompt injection & validates SSRF-safe queries
       │
       ▼
[3. Planner Node] ──▶ Extracts entities & decomposes into parallel research tasks
       │
       ▼
[4. Context.dev Retrieval] ──▶ Executes live web search & extracts deep markdown
       │
       ▼
[5. Evidence Extraction] ──▶ Isolates atomic factual claims with ground-truth excerpts
       │
       ▼
[6. Laya Decision Engine] ──▶ Computes impact (0-100), change type & contradiction flags
       │ (Loops back if research gaps are detected, max 2 iterations)
       ▼
[7. Dossier Synthesizer] ──▶ Assembles executive summary, key findings & strategic actions
       │
       ▼
[8. Real-time Streaming] ──▶ Delivers token-by-token stream via SSE to Next.js Workbench
       │
       ▼
[9. Persistence] ──▶ Writes run records & dossiers to Cloud Firestore
```

---

## 8. Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend Framework** | Next.js 15 (Turbopack) | App Router, Server-Side Rendering, API proxying |
| **UI Library** | React 19, TypeScript | Strict typing, reactive state, and modal management |
| **Styling & Design** | Tailwind CSS v4, GSAP | 21st.dev editorial tokens, responsive layout, animations |
| **Backend Framework** | FastAPI (Python 3.12+) | Async high-performance REST & Server-Sent Events (SSE) |
| **Agent Orchestration** | LangGraph & LangChain | Cyclical state machine with bounded tool-calling loop |
| **Reasoning Model** | Google Gemini 1.5 Flash / Pro | Fast multi-query synthesis & deep analytical reasoning |
| **Web Data & Scraping** | Context.dev REST API | Real-time search index and markdown web page scraper |
| **Decision Engine** | Laya AI (Typesafe SDK) | Probabilistic certainty scoring & impact classification |
| **Database & Auth** | Firebase Auth & Cloud Firestore | Google OAuth authentication & client-side encrypted storage |
| **Observability** | Langfuse | Span-level latency, execution traces, and token costs |

---

## 9. AI / ML Design

### State Machine (`GraphState`)
The agent runtime is managed via LangGraph in `backend/app/graph/state.py`:
- `query`: User inquiry string.
- `plan`: Structured `ResearchPlan` with entity lists and typed tasks.
- `sources`: Deduplicated array of verified ground-truth web sources.
- `evidence`: Sourced factual claims extracted from markdown pages.
- `contradictions`: Detected factual conflicts between sources.
- `decision`: Output from Laya AI (Real change probability, Change type, Impact score 0–100, Action recommendation).
- `report`: Synthesized executive brief (summary, key changes, recommended actions).

### Context Engineering & Token Management
- **Bounded Tool Rounds:** `MAX_TOOL_ROUNDS = 4` prevents runaway scraping loops.
- **Context Pruning:** Document excerpts are pruned to `MAX_DOCS = 6` to preserve Gemini's high-attention context window.
- **Cost Attribution:** Every model token is tracked with precise USD pricing calculations in `backend/app/cost.py`.

---

## 10. Project Structure

```
market-intelligence-agent/
├── backend/
│   ├── app/
│   │   ├── graph/             # LangGraph state machine nodes
│   │   │   ├── intelligence.py    # Main graph compilation
│   │   │   ├── planner.py         # Autonomous planning node
│   │   │   ├── evidence.py        # Claim & contradiction extraction
│   │   │   ├── decision.py        # Laya AI decision routing
│   │   │   ├── synthesizer.py     # Final report generation
│   │   │   ├── guardrails.py      # Input defanging & validation
│   │   │   └── state.py           # GraphState definition
│   │   ├── tools/             # Tool implementations (Context.dev, Laya)
│   │   ├── prompts/           # XML-tagged prompt templates
│   │   ├── config.py          # Pydantic v2 settings
│   │   ├── cost.py            # Token and USD cost accounting
│   │   ├── schemas.py         # SSE event envelopes & data models
│   │   └── main.py            # FastAPI entrypoint & SSE stream
│   ├── tests/                 # DeepEval & unit test suite
│   └── requirements.txt
├── frontend/
│   ├── app/
│   │   ├── page.tsx           # Product landing page
│   │   ├── app/page.tsx       # Workspace Console
│   │   ├── login/page.tsx     # Google OAuth / Email Auth
│   │   └── globals.css        # Semantic tokens, dark theme & print styles
│   ├── components/
│   │   ├── ResearchView.tsx   # 3-column collapsible workbench
│   │   ├── SettingsModal.tsx  # Runtime preferences modal
│   │   ├── HistoryDrawer.tsx  # Firestore research archive drawer
│   │   ├── Sidebar.tsx        # Navigation with Google user photo
│   │   └── MosaicBackground.tsx # Generative living pixel canvas
│   ├── lib/                   # Firebase, Firestore helpers, SSE client
│   └── package.json
├── firestore.rules            # Owner-only security rules
├── .gitignore
└── README.md
```

---

## 11. Getting Started

### 1. Clone & Set Up Python Virtual Environment
```bash
git clone https://github.com/<YOUR_USERNAME>/market-intelligence-agent.git
cd market-intelligence-agent/backend

python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
```

### 2. Configure Backend Secrets
Create `.env` in the repository root:
```env
GEMINI_API_KEY=your_gemini_api_key
CONTEXT_DEV_API_KEY=your_context_dev_key
LAYA_API_KEY=your_laya_api_key
FRONTEND_ORIGINS=["http://localhost:3000"]
```

Run the backend:
```bash
uvicorn app.main:app --reload --port 8000
# Liveness check: http://127.0.0.1:8000/health
```

### 3. Set Up Next.js Frontend
In a new terminal:
```bash
cd market-intelligence-agent/frontend
npm install
```

Create `frontend/.env.local`:
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
```

Run the frontend:
```bash
npm run dev
# Open http://localhost:3000 in your browser
```

---

## 12. Environment Variables

| Variable | Environment | Required | Description |
|---|---|:---:|---|
| `GEMINI_API_KEY` | Backend (`.env`) | Yes | Google DeepMind Gemini API key for reasoning & planning |
| `CONTEXT_DEV_API_KEY` | Backend (`.env`) | Yes | Context.dev API token for live search & scraping |
| `LAYA_API_KEY` | Backend (`.env`) | Yes | Laya AI / Typesafe SDK token for calibrated decision scoring |
| `LANGFUSE_SECRET_KEY` | Backend (`.env`) | No | Langfuse private key for observability |
| `LANGFUSE_PUBLIC_KEY` | Backend (`.env`) | No | Langfuse public key |
| `FRONTEND_ORIGINS` | Backend (`.env`) | Yes | JSON list of allowed CORS origins (`["http://localhost:3000"]`) |
| `NEXT_PUBLIC_API_BASE_URL` | Frontend (`.env.local`) | Yes | FastAPI endpoint (`http://localhost:8000`) |
| `NEXT_PUBLIC_FIREBASE_*` | Frontend (`.env.local`) | Yes | Client-side Firebase configuration keys |

---

## 13. API Documentation

Interactive Swagger documentation is available at `http://127.0.0.1:8000/docs`.

### `POST /api/research`
Streams real-time research events over Server-Sent Events (SSE).

**Request Body:**
```json
{
  "query": "What changed in Anthropic's Claude 3.5 Sonnet pricing?",
  "run_id": "9e38c403-92ac-4e52-b719-94aa1bc0b6fa",
  "mode": "deep",
  "context_slice": {}
}
```

**SSE Event Types:**
```json
// Status Update
data: {"type": "status", "status": "researching"}

// Tool Call
data: {"type": "tool", "tool": "search_web", "args": {"query": "Anthropic Claude pricing 2026"}}

// Final Report Payload
data: {"type": "report", "payload": {"title": "Anthropic API Pricing Analysis", "executive_summary": "..."}}
```

---

## 14. Database Design

Data is persisted on the client side into Google Cloud Firestore:

```mermaid
erDiagram
    USERS ||--o{ RESEARCH_RUNS : owns
    USERS ||--o{ REPORTS : saves

    USERS {
        string uid PK
        string email
        string display_name
        string photo_url
        json preferences
        timestamp last_login_at
    }

    RESEARCH_RUNS {
        string id PK
        string user_id FK
        string query
        string mode
        string status
        timestamp created_at
    }

    REPORTS {
        string id PK
        string user_id FK
        string run_id FK
        string title
        string executive_summary
        json key_changes
        json recommended_actions
        json sources
        json decisions
        json cost
    }
```

---

## 15. Security

- **Client-Side Firestore Encapsulation:** The backend is stateless and holds zero database credentials. All reads/writes enforce owner-only isolation:
  ```javascript
  // firestore.rules
  match /reports/{reportId} {
    allow read, write: if request.auth != null && request.auth.uid == resource.data.user_id;
  }
  ```
- **SSRF & Input Guardrails:** User inputs are defanged, stripped of prompt-injection delimiters, and URL targets are validated against malicious IP ranges.
- **Zero Secrets on GitHub:** Sensitive tokens live strictly in untracked `.env` and `.env.local` files configured in [.gitignore](.gitignore).

---

## 16. Testing

The backend includes unit tests, integration tests, and LLM evaluation tests via DeepEval:

```bash
cd backend
# Run unit tests
pytest tests/test_guardrails.py

# Run planner & decision integration tests
pytest tests/test_planner_jev.py

# Run DeepEval pipeline evaluation (Answer Relevancy & Faithfulness)
pytest tests/test_pipeline_deepeval.py
```

Frontend lint & type-check:
```bash
cd frontend
npm run lint
```

---

## 17. Deployment

- **Frontend (Vercel / Cloudflare Pages):**
  - Push repository to GitHub.
  - Connect repository to Vercel, set Root Directory to `frontend`.
  - Add `NEXT_PUBLIC_*` environment variables in Vercel project settings.
- **Backend (Render / Railway / Google Cloud Run):**
  - Deploy `backend/` using Docker or standard Python buildpack.
  - Set `UVICORN_PORT=8000` and start command: `uvicorn app.main:app --host 0.0.0.0 --port 8000`.
  - Update `FRONTEND_ORIGINS` to match your production domain.

---

## 18. Monitoring & Observability

- **Langfuse Cloud:** Live span-level execution graph tracking latency, tokens, and prompt versioning.
- **Real-Time Cost Counter:** Computes exact cost breakdown per query (Gemini tokens, Laya tokens, total USD) rendered in the workspace footer.

---

## 19. Performance & Evaluation

- **Latency:**
  - Fast Web Search: `< 3.2 seconds`
  - Deep Research (multi-turn scraping): `12–18 seconds`
- **Faithfulness Benchmark:** High accuracy rating via DeepEval LLM-judge verification on ground-truth Context.dev URLs.
- **Average Run Cost:** `~$0.003` to `~$0.007` USD per comprehensive dossier.

---

## 20. Roadmap

- [x] Cyclical LangGraph multi-agent loop with Context.dev web retrieval.
- [x] Laya AI Decision Engine integration with calibrated 0–100 impact scoring.
- [x] 4 Adaptive research modes & Server-Sent Events (SSE) streaming.
- [x] 3-Column collapsible workbench, publication PDF briefs, and Settings console.
- [ ] Automated Company Intelligence Watchlists with scheduled daily diff alerts.
- [ ] Slack & Discord Webhook notification dispatchers for high-impact alerts.
- [ ] Multi-Model Arena (comparative parallel runs across Gemini, Claude, and GPT-4o).

---

## 21. Limitations

- **Strict Paywalled / Anti-Bot Sites:** Certain financial terminals requiring CAPTCHAs or proprietary logins cannot be crawled by public scrapers.
- **Streaming Rate Limits:** Context.dev free tiers are rate-limited to 3 concurrent requests.
- **Session Duration:** Browser SSE connections are subject to network timeouts on very slow mobile connections.

---

## 22. Contributing

Contributions are welcome! Please follow these steps:
1. Fork the Project.
2. Create your Feature Branch (`git checkout -b feature/StrategicAlerts`).
3. Commit your Changes (`git commit -m "feat: add webhook dispatchers"`).
4. Push to the Branch (`git push origin feature/StrategicAlerts`).
5. Open a Pull Request.

---

## 23. License & Acknowledgements

### License
Distributed under the **MIT License**. See `LICENSE` for details.

### Acknowledgements
- [Google DeepMind Gemini](https://deepmind.google/technologies/gemini/) for high-speed multi-query reasoning.
- [LangGraph / LangChain](https://langchain-ai.github.io/langgraph/) for cyclical state machine orchestration.
- [Context.dev](https://context.dev/) for live web search and deep markdown scraping.
- [Laya AI / TypeSafe AI](https://typesafe.ai/) for calibrated decision evaluation.
- [Next.js](https://nextjs.org/) & [Vercel](https://vercel.com/) for App Router architecture.

---

<div align="center">
  <sub>Built with Google Gemini 1.5 • LangGraph • Context.dev • Laya AI • Next.js 15</sub>
</div>

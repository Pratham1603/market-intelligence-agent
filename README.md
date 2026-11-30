# Autonomous AI Market Intelligence Agent

An autonomous market intelligence platform powered by live multi-agent orchestration. Ask any strategic question and autonomous agents decompose research tasks, search and scrape live web sources via Context.dev, evaluate real impact through Laya AI, and synthesize verified executive dossiers with citations and recommended actions.

---

## Key Features

- **Autonomous Multi-Task Planning**: Decomposes high-level strategic questions into parallelized targeted web research tasks.
- **Dynamic Research Modes**:
  - `01 // Deep Research`: Multi-turn autonomous investigation with web scraping, atomic evidence extraction & decision analysis.
  - `02 // Fast Web Search`: Sub-3-second targeted search answering factual questions directly.
  - `03 // Company Focus`: Deep dive into official documentation, brand releases, and pricing changes.
  - `04 // Market Analysis`: Competitive landscape breakdown, vendor comparisons, and pricing benchmarks.
- **Laya AI Decision Engine**: Calibrated type-safe confidence scoring, contradiction detection, and impact rating.
- **Real-Time SSE Streaming**: Live step-by-step progress timeline displaying node activities and tool calls in real time.
- **Collapsible 3-Column Workbench**: Responsive, fluid-expanding layout with collapsible research progress and sources sidebars.
- **Dossier Export & Print**: 1-click Markdown copying/downloading and executive-grade PDF export with page-break protection.
- **Persistent Archive**: Full user run history, reports, and customizable preferences stored securely in Firebase Firestore.
- **Editorial UI**: High-contrast dark mode (pitch black `#000000`), clean light mode, and ambient generative pixel mosaics.

---

## Architecture

```
Next.js Frontend (Firebase Auth + Firestore client-side persistence)
       │  POST /api/research (SSE Stream)
       ▼
FastAPI Backend (Stateless LangGraph Orchestration)
   Planner ──▶ Researcher (Context.dev) ──▶ Evidence Analyst (Gemini) ──▶ Decision Engine (Laya AI) ──▶ Synthesizer
   └ Observability with Langfuse
```

- **Stateless Backend**: The backend coordinates LLM graph execution and streams events back via Server-Sent Events (SSE) without needing direct database credentials.
- **Client-Side Persistence**: The Next.js frontend securely manages all user records, run archives, and reports under Firestore security rules.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| **Backend** | Python 3.12+, FastAPI, LangGraph, LangChain, Uvicorn |
| **Reasoning Engine** | Google Gemini 1.5 (Flash / Pro) |
| **Web Data & Scraping** | Context.dev REST API |
| **Decision Logic** | Laya AI Engine (Typesafe evaluation & contradiction detection) |
| **Authentication & DB** | Firebase Auth (Google OAuth & Email/Password), Cloud Firestore |
| **Observability** | Langfuse Tracing |

---

## Repository Structure

```
├── backend/
│   ├── app/
│   │   ├── graph/         # LangGraph state machine nodes (planner, researcher, evidence, decision, synthesizer)
│   │   ├── tools/         # Web scraper & decision engine tools (Context.dev, Laya)
│   │   ├── prompts/       # Structured system prompts and schemas
│   │   ├── config.py      # Environment settings
│   │   └── main.py        # FastAPI application & SSE streaming route
│   └── requirements.txt
├── frontend/
│   ├── app/               # Next.js App Router (Landing page, Auth, /app Workspace)
│   ├── components/        # UI components (ResearchView, Sidebar, SettingsModal, HistoryDrawer, MosaicBackground)
│   ├── lib/               # Firebase config, Firestore helpers, SSE client, theme provider
│   └── package.json
├── firestore.rules        # Security rules for Firestore collections
└── README.md
```

---

## Getting Started

### Prerequisites
- Node.js 18+ & npm
- Python 3.11+
- Firebase Project (Auth & Firestore enabled)
- API Keys: Google Gemini API Key, Context.dev API Key, Laya AI Key

### 1. Backend Setup

```bash
cd backend
python -m venv .venv

# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
```

Create a `.env` file in the project root:
```env
GEMINI_API_KEY=your_gemini_api_key
CONTEXT_DEV_API_KEY=your_context_dev_key
LAYA_API_KEY=your_laya_api_key
FRONTEND_ORIGINS=["http://localhost:3000"]
```

Start the FastAPI server:
```bash
uvicorn app.main:app --reload --port 8000
# Liveness check: http://127.0.0.1:8000/health
```

### 2. Frontend Setup

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
```

Run the development server:
```bash
npm run dev
# Open http://localhost:3000
```

---

## License

This project is licensed under the MIT License.

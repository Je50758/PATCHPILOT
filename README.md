# PATCHPILOT

**Intelligent Codebase Dependency & Change Impact Analysis Platform**

PATCHPILOT helps developers understand how files in a repository depend on one another, which files are affected when something changes, which tests to run, and where architectural risks exist.

---

## Problem Statement

Developers working in large codebases face a recurring challenge: when they modify a file, they don't know which other modules will break, which tests to run, or how their change ripples through the dependency graph. Code reviews and test selection become guesswork. PATCHPILOT solves this with deterministic, visual dependency analysis.

---

## Core Features

| Feature | Description |
|---------|-------------|
| **Dependency Graph** | Interactive Cytoscape.js visualization of every import relationship |
| **Repository Scanning** | ZIP upload or demo load; extracts imports from TS/JS/TSX/JSX/Python |
| **Change Impact Analysis** | BFS on reversed dependency graph; identifies direct + transitive affected files |
| **Test Recommendations** | Maps affected modules to their test files with priority ranking |
| **Architecture Insights** | Circular deps, hotspots, high fan-in/out, isolated files |
| **Reports** | Downloadable JSON + HTML reports |

---

## Architecture Overview

```
┌─────────────────────────────────────┐
│          React Frontend             │
│  Cytoscape.js · Zustand · Tailwind  │
│         http://localhost:5173       │
└──────────────┬──────────────────────┘
               │ /api proxy
┌──────────────▼──────────────────────┐
│          FastAPI Backend            │
│  NetworkX · Python AST · SQLite     │
│         http://localhost:8000       │
└─────────────────────────────────────┘
```

**Graph semantics**: Edge A→B means "A imports B". Change impact traverses the **reversed** graph to find files that depend on the changed module.

---

## Technology Stack

**Frontend**
- React 18 + TypeScript + Vite
- Tailwind CSS (dark-first design system)
- Cytoscape.js (dependency graph)
- Framer Motion (animations)
- Zustand (state management)
- Lucide React (icons)

**Backend**
- Python 3.11 + FastAPI
- Pydantic v2 (request/response models)
- NetworkX (graph algorithms)
- Python AST (Python import extraction)
- SQLite (scan history persistence)

---

## Folder Structure

```
PATCHPILOT/
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app
│   │   ├── api/routes.py     # REST endpoints
│   │   ├── services/
│   │   │   ├── scanner.py    # File scanner and import extractor
│   │   │   ├── graph.py      # NetworkX graph analysis
│   │   │   └── repository.py # Repository management
│   │   └── models/schemas.py # Pydantic models
│   ├── tests/                # pytest suite (60 tests)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── pages/            # OverviewPage, GraphPage, ImpactPage, ...
│   │   ├── components/       # Graph, Inspector, Layout, UI components
│   │   ├── services/api.ts   # Axios API client
│   │   ├── store/appStore.ts # Zustand state
│   │   └── types/api.ts      # TypeScript API types
│   └── package.json
├── demo-repo/                # Pre-built TypeScript project for demos
│   ├── src/
│   │   ├── components/       # App, LoginForm, Dashboard, etc.
│   │   ├── services/         # AuthService, UserService, NotificationService
│   │   ├── hooks/            # useAuth, useNotifications
│   │   ├── api/              # ApiClient
│   │   ├── repositories/     # UserRepository
│   │   └── utils/            # Validation
│   └── tests/
├── .kiro/
│   ├── steering/             # Architecture and conventions docs
│   └── specs/                # Product requirements
├── .env.example
├── .gitignore
├── LICENSE
└── README.md
```

---

## Prerequisites

- **Node.js** 18+ and npm 9+
- **Python** 3.11+ (recommended: 3.11 or 3.12)

---

## Installation

```bash
# 1. Clone or unzip the project
cd PATCHPILOT

# 2. Install frontend dependencies
cd frontend
npm install
cd ..

# 3. Create Python virtual environment (recommended)
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
cd ..
```

**Note on virtual environments:** The `.venv` directory is machine-specific and not tracked by git. If you receive a workspace with a broken `.venv` (e.g., references to another user's Python installation), delete it and recreate:

```bash
cd backend
rm -rf .venv          # or Remove-Item -Recurse -Force .venv on Windows
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

The project requires Python 3.11 or higher. A `.python-version` file at the root specifies the minimum compatible version.

---

## Environment Configuration

Copy `.env.example` to `.env` and edit as needed. For development, the defaults work without any changes.

```bash
cp .env.example .env
```

**Optional AI integration** (for natural-language summaries):
1. Obtain a free Gemini API key from https://aistudio.google.com/app/apikey
2. Set `GEMINI_API_KEY=your_key` in `.env`

The application works fully without an API key — AI features are silently disabled.

---

## Running the Application

**Terminal 1 — Backend:**
```bash
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

**Open:** http://localhost:5173

**API docs:** http://localhost:8000/docs

---

## Running Tests

```bash
# Backend tests (60 tests)
cd backend
python -m pytest tests/ -v

# Frontend TypeScript check
cd frontend
npm run type-check

# Frontend production build
cd frontend
npm run build
```

---

## Dependency Locking

### Python (backend)

`backend/requirements.txt` lists all direct dependencies with pinned versions and is the working install file. It is kept unchanged so existing installs are not broken.

`backend/requirements.in` lists the same direct dependencies without sub-dependency pins. Use it with [pip-tools](https://pip-tools.readthedocs.io/) to generate a fully-reproducible lock file:

```bash
pip install pip-tools
cd backend
python -m piptools compile requirements.in --output-file=requirements.lock.txt --no-upgrade --annotation-style=line
```

Install from the lock file for a reproducible environment:

```bash
pip install -r requirements.lock.txt
```

### JavaScript (frontend)

`frontend/package-lock.json` is tracked by git and provides full reproducible installs via `npm ci`.

---

## Demo Workflow

1. Open http://localhost:5173
2. Click **"Load Demo Repository"** on the Overview page
3. Navigate to **Dependency Graph** — the graph renders with 23 nodes and 33 edges
4. In the left sidebar, click **`AuthService.ts`**
5. In the right inspector panel, click **"Analyze Change Impact"**
6. The graph switches to impact mode:
   - `AuthService.ts` → violet (changed)
   - `useAuth.ts`, `UserController.ts`, `UserService.ts` → orange (direct)
   - `App.tsx`, `LoginForm.tsx`, `Dashboard.tsx` → amber (indirect)
   - Test files → cyan
7. Navigate to **Change Impact** page for the full analysis report
8. Navigate to **Architecture** to see detected hotspots
9. Navigate to any page and click **Export Report** to download JSON/HTML

---

## API Documentation

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Server health check |
| GET | `/api/repositories` | List all scanned repositories |
| POST | `/api/repositories/upload` | Upload ZIP archive |
| POST | `/api/repositories/demo` | Load built-in demo repository |
| GET | `/api/repositories/{id}` | Get repository metadata |
| GET | `/api/repositories/{id}/graph` | Get dependency graph |
| GET | `/api/repositories/{id}/files` | List all files |
| GET | `/api/repositories/{id}/files/{path}` | Get file details |
| POST | `/api/repositories/{id}/impact` | Compute change impact |
| GET | `/api/repositories/{id}/insights` | Architecture insights |
| GET | `/api/repositories/{id}/tests/recommendations` | Test recommendations |
| GET | `/api/repositories/{id}/report` | Generate analysis report |

Full interactive docs at http://localhost:8000/docs

---

## Security Considerations

- **ZIP archives are never executed** — only parsed with Python's `zipfile` module
- **Path traversal protection**: entries with `..` or absolute paths are rejected
- **File size limits**: 2 MB per file, 100 MB total archive
- **File count limit**: 2000 files maximum
- **CORS**: restricted to configured frontend origins only
- **No secrets in code**: API keys read from environment variables

---

## Current Limitations

- Relative import resolution uses path-based heuristics (no TypeScript compiler)
- External package dependencies (npm/pip) shown in graph but as external nodes only
- ZIP upload only (no direct directory scan from browser for security reasons)
- No authentication or multi-user support (single-user local tool)
- In-memory graph cache: graph must be re-scanned if the server restarts

---

## Future Improvements

- TypeScript Language Server integration for precise import resolution
- Git integration: scan changed files from a diff/PR automatically
- IDE extensions (VS Code)
- Optional AI-powered architecture summaries (Gemini)
- Support for Go, Java, Rust module systems
- Export to GraphML/DOT formats
- Team/cloud deployment mode

---

## License

MIT — see [LICENSE](./LICENSE)

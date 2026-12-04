# PATCHPILOT — Architecture Steering

## Stack

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS + Cytoscape.js + Zustand
- **Backend**: Python 3.11 + FastAPI + NetworkX + SQLite
- **Graph**: Directed dependency graph (A→B means A imports B)
- **Storage**: In-memory cache (per process) + SQLite for scan history

## Directory Structure

```
PATCHPILOT/
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app, CORS, startup
│   │   ├── api/routes.py     # All REST endpoints
│   │   ├── services/
│   │   │   ├── scanner.py    # ZIP/directory scanner, import extraction
│   │   │   ├── graph.py      # NetworkX graph operations
│   │   │   └── repository.py # In-memory + SQLite repo management
│   │   ├── models/schemas.py # Pydantic models
│   │   └── utils/
│   └── tests/                # pytest test suite
├── frontend/
│   ├── src/
│   │   ├── App.tsx           # Root component, view routing
│   │   ├── pages/            # One file per page/view
│   │   ├── components/       # Shared components (graph, inspector, layout, ui)
│   │   ├── services/api.ts   # Axios API client
│   │   ├── store/appStore.ts # Zustand global state
│   │   ├── types/api.ts      # TypeScript API types
│   │   └── utils/            # graphUtils, etc.
└── demo-repo/                # Pre-built TypeScript demo project
    ├── src/
    └── tests/
```

## Key Design Decisions

### Graph Direction
- Edge A→B means "A imports B"
- For change impact, traverse the REVERSED graph to find files that depend on the changed file
- `compute_impact(G, changed_id)` → returns (direct, transitive) dependents

### Security
- ZIP archives are NEVER executed — only parsed with zipfile module
- ZIP path traversal blocked: reject paths with `..` or absolute paths
- File size limit: 2 MB per file, 100 MB total
- File count limit: 2000 files
- CORS restricted to localhost origins in development
- No arbitrary filesystem access from API endpoints

### Risk Scoring (Deterministic)
- Score = f(direct_count, indirect_count, in_degree, is_in_cycle, has_tests, centrality)
- Low: <20, Medium: 20-45, High: 45-70, Critical: >70
- Fully explained in `compute_risk_score()` in `graph.py`

## Coding Conventions

- Python: type hints everywhere, Pydantic for all API models
- TypeScript: strict mode, no `any` except where Cytoscape forces it
- State: Zustand for global app state
- API calls: always through `src/services/api.ts`
- No hardcoded demo/fake data in production paths

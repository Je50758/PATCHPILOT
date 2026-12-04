# PATCHPILOT — Product Requirements

## Core Requirements

### FR-1: Repository Import
- Users can upload a ZIP archive of a repository
- System scans TypeScript, JavaScript, JSX, TSX, and Python files
- Excluded directories: node_modules, .git, dist, build, .venv, __pycache__, vendor, coverage
- Max archive size: 100 MB; max file size: 2 MB; max file count: 2000
- Security: ZIP path traversal blocked; uploaded code never executed

### FR-2: Dependency Graph
- System extracts import/require statements from source files
- Relative imports are resolved to actual file paths
- Graph is directed: edge A→B means "A imports B"
- Graph is visualized using Cytoscape.js with force-directed layout

### FR-3: Interactive Visualization
- Nodes are colored and shaped by module category
- Node click opens file inspector
- Node hover shows tooltip (name, path, category, counts)
- Graph supports zoom, pan, fit-to-screen, layout switching
- Filter by category (Component, Service, Hook, etc.)
- Search for file by name

### FR-4: File Inspector
- Selected file shows: name, path, type, category, imports, exports, line count, size
- Actions: Analyze Impact, View Full Details

### FR-5: Change Impact Analysis
- User selects a file as "changed"
- System computes: directly affected files (1 hop), transitively affected files (N hops)
- Uses BFS on reversed dependency graph
- Impact visualized with color coding: violet=changed, orange=direct, amber=indirect, cyan=tests
- Risk score computed from transparent deterministic rules (documented in code)

### FR-6: Test Recommendations
- System identifies test files that import affected modules
- Each recommendation includes: test name, reason, priority (high/medium/low)
- Commands for manual test execution

### FR-7: Architecture Insights
- Circular dependency detection (using NetworkX simple_cycles)
- High fan-out detection (file imports many others)
- High fan-in / hotspot detection (many files import this one)
- Isolated file detection

### FR-8: Reports
- JSON report: machine-readable, complete data
- HTML report: styled, human-readable

## Non-Functional Requirements

### NFR-1: Security
- ZIP path traversal protection
- No execution of uploaded code
- CORS restricted to frontend origin
- No secrets in code

### NFR-2: Performance
- Graph renders within 3s for repos up to 500 files
- Impact analysis completes within 1s for typical repos

### NFR-3: Usability
- Loading states for all async operations
- Error states with actionable messages
- Empty states with guidance
- Professional dark-first design

### NFR-4: Independence
- Core analysis works without any external AI API
- SQLite for local persistence (no cloud database required)
- All analysis is deterministic and reproducible

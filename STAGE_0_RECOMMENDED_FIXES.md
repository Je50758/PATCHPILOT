# PATCHPILOT — Stage 0 Recommended Fixes

**Audit Date:** 2026-12-04  
**Total Issues:** 11  
**All backend tests pass: 60/60**  
**Frontend type-check: PASS**  
**Frontend build: PASS (860 KB)**

---

## P0 Critical — Must Fix Before Any Deployment

### FIX-P0-001: Remove `.env` from Git Repository

**Problem:** `.env` is committed to the git repository. Even though it currently contains only placeholders, this establishes a dangerous precedent: once a real API key is added to `.env`, it will be committed unless the developer is careful. Many developers will follow the existing pattern.

**Evidence:** 
- File exists at root: `E:\PATCHPILOT (2)\PATCHPILOT\PATCHPILOT\.env`
- `.gitignore` correctly lists `.env` as excluded, but the file was committed before the ignore rule was added.

**Affected Files:**
- `.env`
- `.gitignore`

**Recommended Fix:**

Step 1: Remove `.env` from git tracking:
```bash
git rm --cached .env
```

Step 2: Commit the removal:
```bash
git commit -m "chore: remove .env from repository tracking"
```

Step 3: Verify `.gitignore` already has `.env` listed (it does):
```
.env
```

Step 4: Instruct contributors to copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

The `.env.example` file at the root is the correct template and should remain committed.

**Risk if not fixed:** Any future `GEMINI_API_KEY` or other secret added to `.env` will be committed and potentially leaked.

---

## P1 High — Should Fix Before Stage 1 Development

### FIX-P1-001: Rebuild Broken Python Virtual Environment

**Problem:** `backend/.venv/pyvenv.cfg` references `uv`-managed Python 3.15 at a machine-specific user directory (`C:\Users\Sneha\AppData\Roaming\uv\python\cpython-3.15-windows-x86_64-none`). This interpreter does not exist on the current system.

**Evidence:**
```
> .\.venv\Scripts\python.exe -m pytest
error: uv trampoline failed to spawn Python child process
Caused by: entity not found (os error 2)
```

The `.venv` configuration:
```ini
home = C:\Users\Sneha\AppData\Roaming\uv\python\cpython-3.15-windows-x86_64-none
```

**Affected Files:**
- `backend/.venv/` (entire directory)

**Recommended Fix:**

Step 1: Delete the broken venv (the directory is not tracked by git):
```bash
cd backend
Remove-Item -Recurse -Force .venv   # PowerShell
```

Step 2: Create a fresh venv using the available Python 3.11:
```bash
python -m venv .venv
```

Step 3: Activate and install:
```bash
.venv\Scripts\activate
pip install -r requirements.txt
```

Step 4: Verify tests pass:
```bash
python -m pytest --tb=short -q
```

**Additional:** Add a note to `README.md` or `CONTRIBUTING.md` that `.venv` is per-machine and not tracked.

---

### FIX-P1-002: Migrate FastAPI Startup to `lifespan` Handler

**Problem:** `backend/app/main.py` uses `@app.on_event("startup")`, which is deprecated in all recent versions of FastAPI (since 0.95.0). This generates a `DeprecationWarning` on every server startup.

**Evidence from test run:**
```
app\main.py:44: DeprecationWarning: 
  on_event is deprecated, use lifespan event handlers instead.
  Read more about it in the FastAPI docs for Lifespan Events.
  
  @app.on_event("startup")
```

**Affected Files:**
- `backend/app/main.py`

**Recommended Fix:**

Replace:
```python
@app.on_event("startup")
async def startup():
    logger.info("PATCHPILOT API starting up...")
    try:
        from .services import repository as repo_svc
        repo_svc.load_demo_repository()
        logger.info("Demo repository loaded successfully")
    except Exception as e:
        logger.warning(f"Could not pre-load demo repository: {e}")
```

With:
```python
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("PATCHPILOT API starting up...")
    try:
        from .services import repository as repo_svc
        repo_svc.load_demo_repository()
        logger.info("Demo repository loaded successfully")
    except Exception as e:
        logger.warning(f"Could not pre-load demo repository: {e}")
    yield
    # Shutdown (add cleanup here if needed)
    logger.info("PATCHPILOT API shutting down.")

app = FastAPI(
    title="PATCHPILOT API",
    description="Intelligent codebase dependency and change impact analysis",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)
```

**Verification:** Re-run tests with `python -m pytest` and confirm the `DeprecationWarning: on_event is deprecated` warning is gone.

---

### FIX-P1-003: Add TypeScript `@/` Alias Resolution

**Problem:** The scanner treats `@/components/X` and similar `@/`-prefixed imports as external packages. When a TypeScript project (including the demo-repo if it used `@/`) uses `paths` aliases in `tsconfig.json`, those imports are silently dropped from the dependency graph, producing incorrect impact analysis results.

**Evidence:**
- `frontend/tsconfig.json` defines `"@/*": ["src/*"]`
- `scanner.py:resolve_import()` only handles paths starting with `.` (relative imports):
  ```python
  if not import_path.startswith("."):
      # External package or absolute path — not a local file
      return None
  ```
- `@/components/X` does not start with `.`, so it falls through to `None`.

**Affected Files:**
- `backend/app/services/scanner.py`

**Recommended Fix:**

Step 1: In `scan_zip_archive()` and `scan_directory()`, detect and read `tsconfig.json` if present:
```python
def _load_ts_path_aliases(all_paths: Set[str]) -> Dict[str, str]:
    """
    Read tsconfig.json alias paths if present. Returns mapping alias_prefix -> target_prefix.
    E.g., {"@/": "src/"}
    """
    aliases: Dict[str, str] = {}
    for p in all_paths:
        if p.endswith("tsconfig.json"):
            # Read and parse
            break
    return aliases
```

Step 2: Extend `resolve_import()` to accept an optional aliases dictionary:
```python
def resolve_import(
    import_path: str,
    source_file_path: str,
    all_file_paths: Set[str],
    aliases: Optional[Dict[str, str]] = None,
) -> Optional[str]:
    # Existing relative import logic...
    
    # Alias resolution (e.g., @/ -> src/)
    if aliases:
        for alias_prefix, target_prefix in aliases.items():
            if import_path.startswith(alias_prefix):
                resolved_path = target_prefix + import_path[len(alias_prefix):]
                # Try this as a relative path from the repo root
                extensions = [".ts", ".tsx", ".js", ".jsx", ""]
                for ext in extensions:
                    candidate = resolved_path + ext
                    if candidate in all_file_paths:
                        return candidate
    return None
```

Step 3: Pass `aliases` through the scan pipeline.

Step 4: Add a test for alias resolution:
```python
def test_at_alias_resolution(self):
    zip_bytes = self._make_zip({
        "tsconfig.json": '{"compilerOptions":{"paths":{"@/*":["src/*"]}}}',
        "src/App.tsx": "import { useAuth } from '@/hooks/useAuth';",
        "src/hooks/useAuth.ts": "export function useAuth() {}",
    })
    result = scan_zip_archive(zip_bytes)
    app = result.get("src/App.tsx")
    assert app is not None
    assert any("useAuth" in imp for imp in app.imports)
```

---

### FIX-P1-004: Add Python Lock File for Dependency Reproducibility

**Problem:** `requirements.txt` lists some pinned versions (`fastapi==0.111.0`) but sub-dependencies installed by pip are not pinned. Different developers or CI runs may get different versions of `starlette`, `anyio`, `httpx`, etc.

**Evidence:**
```
# requirements.txt
fastapi==0.111.0
uvicorn[standard]==0.29.0
pydantic==2.12.5
...
```

There is no `requirements.lock` or `pyproject.toml` with locked dependencies.

**Affected Files:**
- `backend/requirements.txt`

**Recommended Fix (Option A — simple):**

After installing in a clean venv:
```bash
pip install -r requirements.txt
pip freeze > requirements.lock
```

Developers then install the exact versions with:
```bash
pip install -r requirements.lock
```

**Recommended Fix (Option B — modern):**

Switch to `uv`:
```bash
uv pip compile requirements.txt > requirements.lock
uv pip sync requirements.lock
```

---

## P2 Medium — Quality of Life Improvements

### FIX-P2-001: Fix Pytest Asyncio Warning

**Problem:** `pytest-asyncio` warns about unset `asyncio_default_fixture_loop_scope`.

**Evidence:**
```
PytestDeprecationWarning: The configuration option "asyncio_default_fixture_loop_scope" is unset.
The event loop scope for asynchronous fixtures will default to the fixture scope.
```

**Affected Files:**
- `backend/pyproject.toml` (create) or `backend/pytest.ini` (create)

**Recommended Fix:**

Create `backend/pyproject.toml`:
```toml
[tool.pytest.ini_options]
asyncio_mode = "auto"
asyncio_default_fixture_loop_scope = "function"
```

Or create `backend/pytest.ini`:
```ini
[pytest]
asyncio_mode = auto
asyncio_default_fixture_loop_scope = function
```

---

### FIX-P2-002: Code-Split Frontend Bundle to Reduce Size

**Problem:** The production frontend bundle is 860 KB (272 KB gzipped), which exceeds Vite's 500 KB warning threshold. The main contributors are likely Cytoscape.js and Framer Motion.

**Evidence:**
```
dist/assets/index-D-ST8DpN.js   860.01 kB │ gzip: 272.41 kB
(!) Some chunks are larger than 500 kB after minification.
```

**Affected Files:**
- `frontend/src/App.tsx`
- `frontend/vite.config.ts`

**Recommended Fix:**

Apply `React.lazy()` to route-level page components:
```tsx
// App.tsx
import React, { Suspense, lazy } from 'react';

const OverviewPage = lazy(() => import('./pages/OverviewPage').then(m => ({ default: m.OverviewPage })));
const GraphPage    = lazy(() => import('./pages/GraphPage').then(m => ({ default: m.GraphPage })));
const ImpactPage   = lazy(() => import('./pages/ImpactPage').then(m => ({ default: m.ImpactPage })));
const InsightsPage = lazy(() => import('./pages/InsightsPage').then(m => ({ default: m.InsightsPage })));
const InspectorPage = lazy(() => import('./pages/InspectorPage').then(m => ({ default: m.InspectorPage })));
const ReportPage   = lazy(() => import('./pages/ReportPage').then(m => ({ default: m.ReportPage })));
```

Wrap the view switcher in `<Suspense>`:
```tsx
<Suspense fallback={<LoadingSpinner size="lg" />}>
  {activeView === 'overview' && <OverviewPage />}
  {/* etc. */}
</Suspense>
```

Also configure manual chunks in `vite.config.ts`:
```typescript
build: {
  rollupOptions: {
    output: {
      manualChunks: {
        'vendor-react': ['react', 'react-dom'],
        'vendor-cytoscape': ['cytoscape', 'cytoscape-elk'],
        'vendor-motion': ['framer-motion'],
        'vendor-lucide': ['lucide-react'],
      },
    },
  },
},
```

---

### FIX-P2-003: Improve Duplicate Filename Resolution

**Problem:** `resolve_import()` uses a fuzzy match that can resolve to the wrong file if two files share the same name:
```python
if fp_norm.endswith("/" + Path(candidate).name):
    return fp
```

For example, if both `src/utils/index.ts` and `src/api/index.ts` exist, `import('./utils')` might resolve to either.

**Affected Files:**
- `backend/app/services/scanner.py:resolve_import()`

**Recommended Fix:**

Prefer exact path matches over name-only matches. The current code tries exact resolution first (via `Path.resolve()`), so the fallback fuzzy match should only be used when the exact resolution produces no match after trying all extensions:

```python
def resolve_import(import_path: str, source_file_path: str, all_file_paths: Set[str]) -> Optional[str]:
    if not import_path.startswith("."):
        return None

    source_dir = Path(source_file_path).parent
    candidate_base = (source_dir / import_path).resolve()
    
    # Phase 1: Exact path match with extensions
    extensions = [".ts", ".tsx", ".js", ".jsx", ".py", ""]
    for ext in extensions:
        candidate = str(candidate_base) + ext
        candidate_norm = candidate.replace("\\", "/")
        # Exact match only — no endswith fuzzy fallback
        if candidate_norm in all_file_paths:
            return candidate_norm

    # Phase 2: Index file match (exact)
    for index_name in ["index.ts", "index.tsx", "index.js", "index.jsx", "__init__.py"]:
        candidate = str(candidate_base / index_name).replace("\\", "/")
        if candidate in all_file_paths:
            return candidate

    return None
```

Build a set for O(1) lookup:
```python
all_paths_set = set(fp.replace("\\", "/") for fp in all_file_paths)
```

Add a test:
```python
def test_duplicate_name_resolves_correctly(self):
    all_paths = {"src/utils/helpers.ts", "src/api/helpers.ts"}
    result = resolve_import("../utils/helpers", "src/services/AuthService.ts", all_paths)
    assert result == "src/utils/helpers.ts"
```

---

### FIX-P2-004: Add Dependency Path Display Improvement

**Problem:** The `indirectly_affected` list in impact results always assigns `depth: 2`, regardless of actual BFS distance. All indirect files appear at the same depth level even if some are 5 hops away.

**Evidence in `repository.py:compute_impact_analysis()`:**
```python
indirectly_affected = [make_impacted(fid, "indirect", 2) for fid in sorted(transitively) ...]
```

The `compute_impact()` function returns sets, not depth-annotated data. Actual depth is not computed.

**Affected Files:**
- `backend/app/services/graph.py:compute_impact()`
- `backend/app/services/repository.py:compute_impact_analysis()`

**Recommended Fix:**

Modify `compute_impact()` to return depth-annotated results:
```python
def compute_impact(G: nx.DiGraph, changed_file_id: str) -> Tuple[Dict[str, int], Dict[str, int]]:
    """Returns dicts of {file_id: depth}."""
    if changed_file_id not in G:
        return {}, {}
    R = G.reverse(copy=False)
    
    # BFS with depth tracking
    depths: Dict[str, int] = {}
    queue = deque([(changed_file_id, 0)])
    visited = {changed_file_id}
    
    while queue:
        node, depth = queue.popleft()
        for neighbor in R.successors(node):
            if neighbor not in visited:
                visited.add(neighbor)
                depths[neighbor] = depth + 1
                queue.append((neighbor, depth + 1))
    
    direct = {k: v for k, v in depths.items() if v == 1}
    indirect = {k: v for k, v in depths.items() if v > 1}
    return direct, indirect
```

---

### FIX-P2-005: Fix `test_upload_valid_zip` Accidental Return Statement

**Problem:** `test_upload_valid_zip` in `tests/test_api.py` returns `data["id"]`, which causes pytest to emit a `PytestReturnNotNoneWarning`.

**Evidence:**
```
PytestReturnNotNoneWarning: Test functions should return None, but
tests/test_api.py::test_upload_valid_zip returned <class 'str'>.
Did you mean to use `assert` instead of `return`?
```

The `return data["id"]` was likely intended for another test to reuse, but other tests create their own uploads instead.

**Affected Files:**
- `backend/tests/test_api.py`

**Recommended Fix:**

Remove the `return` statement from `test_upload_valid_zip`:
```python
def test_upload_valid_zip():
    zip_data = _make_zip({
        "src/index.ts": "import { App } from './App';\nexport default function main() {}",
        "src/App.ts": "export class App { run() {} }",
        "src/utils/helpers.ts": "export function helper() {}",
    })
    response = client.post(
        "/api/repositories/upload",
        files={"file": ("myrepo.zip", zip_data, "application/zip")},
    )
    assert response.status_code == 201
    data = response.json()
    assert data["name"] == "myrepo"
    assert data["total_files"] >= 2
    # Removed: return data["id"]
```

---

## P3 Low — Nice to Have

### FIX-P3-001: Address `httpx`/`starlette` TestClient Deprecation

**Problem:** When running tests, the following warning appears:
```
StarletteDeprecationWarning: Using `httpx` with `starlette.testclient` is deprecated;
install `httpx2` instead.
```

This is a TestClient dependency warning. It doesn't affect production behavior.

**Affected Files:**
- `backend/requirements.txt`

**Recommended Fix:**

When ready to upgrade testing infrastructure:
```bash
pip install httpx2
```

Or switch from `TestClient` to `httpx.AsyncClient` with an ASGI transport.

---

### FIX-P3-002: Add Frontend Unit Tests

**Problem:** The frontend has zero automated unit or integration tests. All testing is manual.

**Recommended Fix:**

Add Vitest + React Testing Library:
```bash
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

Add `vite.config.ts` test configuration and create tests for:
- `api.ts` (mock `axios` responses)
- `appStore.ts` (state transitions)
- `OverviewPage.tsx` (upload flow)
- `ImpactPage.tsx` (impact summary rendering)

---

### FIX-P3-003: Add Import Alias to Frontend Not Used in `services/api.ts`

**Problem:** `tsconfig.json` defines `@/*` alias but `services/api.ts` and other files import from relative paths. The alias is configured but not used in production code (only relevant to the scanner audit).

This is not a bug — just an opportunity for consistency.

**Affected Files:**
- `frontend/src/services/api.ts`
- `frontend/src/pages/*.tsx`

**Recommended Fix:**

Gradually convert imports:
```typescript
// Before
import { useAppStore } from '../store/appStore';
// After
import { useAppStore } from '@/store/appStore';
```

---

## Summary of All Fixes

| Fix ID | Priority | Effort | Category | Description |
|--------|----------|--------|----------|-------------|
| FIX-P0-001 | P0 | 5 min | Security | Remove `.env` from git |
| FIX-P1-001 | P1 | 15 min | Environment | Rebuild broken `.venv` |
| FIX-P1-002 | P1 | 15 min | Backend | Migrate `on_event` to `lifespan` |
| FIX-P1-003 | P1 | 2-4 hours | Scanner | Add `@/` alias resolution |
| FIX-P1-004 | P1 | 15 min | Dependencies | Generate Python lock file |
| FIX-P2-001 | P2 | 5 min | Tests | Add `asyncio_default_fixture_loop_scope` |
| FIX-P2-002 | P2 | 2-3 hours | Frontend | Code-split bundle |
| FIX-P2-003 | P2 | 30 min | Scanner | Improve duplicate filename resolution |
| FIX-P2-004 | P2 | 1 hour | Backend | Accurate BFS depth in impact results |
| FIX-P2-005 | P2 | 2 min | Tests | Remove `return` from test function |
| FIX-P3-001 | P3 | 15 min | Tests | Address `httpx2` deprecation warning |
| FIX-P3-002 | P3 | 4-8 hours | Tests | Add frontend unit tests |
| FIX-P3-003 | P3 | 30 min | Refactor | Use `@/` alias in frontend source |

**Estimated total effort for P0+P1:** ~3-5 hours  
**Estimated total effort for all fixes:** ~12-20 hours

---

**End of Recommended Fixes**

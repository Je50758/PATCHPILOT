# PATCHPILOT — Coding Conventions

## Python (Backend)

- Use `from __future__ import annotations` for forward references
- All public functions must have type annotations
- Use Pydantic v2 models for all API request/response shapes
- No `print()` in production code — use `logging`
- Never execute uploaded code (ZIP contents, repository files)
- Parameterized queries only (no f-string SQL)
- Keep route handlers thin — delegate to services

## TypeScript (Frontend)

- `strict: true` in tsconfig
- No `any` except where the library absolutely requires it (cast with `as unknown as T`)
- One component/hook per file
- Keep components under 200 lines where practical; split otherwise
- API calls only through `src/services/api.ts`
- State mutations only through Zustand actions
- Loading + error states required for every async operation

## Naming

- Backend: `snake_case` for Python, `PascalCase` for Pydantic models
- Frontend: `PascalCase` for components, `camelCase` for functions/variables
- API endpoints: lowercase kebab-case paths, snake_case JSON keys

## Git

- Keep `.kiro/` tracked — not in `.gitignore`
- Never commit secrets or API keys
- Use `.env.example` for environment documentation

## Testing

- Backend: pytest, 100% of endpoints covered
- Each security boundary (ZIP traversal, path validation) has an explicit test
- Frontend: TypeScript strict mode as first check; build must succeed

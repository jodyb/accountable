# Spec: Running and building

How Accountable is set up, run and laid out in the repo, and the libraries it uses.

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C2. **Setup.** `npm install` is a one-time step that needs the internet; a `postinstall` script runs `uv sync`. Then `npm run dev` is the one command. `STATUS.md` says this plainly.
- C12. **Node version.** `engines` in the root `package.json` is `>=24`; 26 is the target.

## Requirements

### General

- R1. `npm run dev` starts backend and frontend; the app opens on the Dashboard at `http://localhost:5173`. No internet needed after install.
- R2. `npm run seed` replaces all data with the sample data. `npm test` runs the type checks, Vitest, pytest and Playwright and fails if any fail.
- R3. All data lives in one SQLite file (`backend/data/accountable.db`, git-ignored). On every start the backend applies any pending Alembic migrations, creating the file if missing, and seeds it if it is new. An existing database is never reseeded on start. Tests use a separate temp database.

## Design

### D1. Repo layout

```
package.json              root scripts, npm workspace "frontend"
pyproject.toml, uv.lock   installs backend/accountable as the `accountable` package
playwright.config.ts
backend/
  alembic.ini
  migrations/             Alembic environment and versions
  accountable/
    main.py               builds the FastAPI app, host check, applies migrations on start, mounts each area's router
    config.py             settings; database path from ACCOUNTABLE_DB; allowed host names
    db.py                 engine, shared metadata, connection dependency
    errors.py             422 field messages and 404s
    migrate.py            runs Alembic from code
    openapi.py            writes the OpenAPI schema used to generate frontend types
    crm/                  first business area; later areas (invoicing, inventory) sit beside it
      tables.py           organizations, contacts, deals, activities (SQLAlchemy Core)
      schemas.py          Pydantic models
      stages.py           stage rules as plain functions
      queries.py          record selects with linked names, shared by several modules
      organizations.py    router and queries
      contacts.py
      deals.py            includes stage changes and card positions
      activities.py
      pipeline.py         the board and the move route
      dashboard.py
      seed.py             sample data generator
  tests/                  test_db, test_api, test_migrations; crm/ mirrors accountable/crm
  data/                   SQLite file (git-ignored)
frontend/
  src/
    app/                  router, layout, sidebar built from one nav list, providers
    ui/                   shared pieces: DataTable, SidePanel, DeleteDialog, Badge, Field, Toast
    lib/                  API client, generated API types, format, dates, table helpers
    theme/                CSS variables for light and dark mode, fonts, the mode switch's storage
    features/             organizations, contacts, deals, activities, pipeline, dashboard;
                          each holds its pages, forms, query hooks and tests
  vite.config.ts          proxies /api to the backend; CORS off
e2e/                      Playwright specs and helpers
docs/                     spec.md and specs/ (the spec), STATUS, TECH_STACK, review policy, mockups, changes/
```

Structure rules:

- Code is grouped by business area, then by resource. A resource module holds its routes and queries together and is split only when it grows big enough to need it.
- A new business area is a new package beside `crm/` in the backend and new folders in `features/` in the frontend, plus one line in the sidebar's nav list.
- Code moves to `ui/` or `lib/` (frontend) or `crm/queries.py` (backend) only once two or more modules use it.
- The `db.py` connection dependency is the one place sign-in will later attach the current user.
- No base classes, generic CRUD factories, repository or service layers for their own sake, or dependency injection containers.

### D2. Scripts

- `dev`: `concurrently` runs `uv run uvicorn accountable.main:app --port 8000 --reload` and `npm run dev -w frontend`. The backend applies pending migrations as it starts.
- `seed`: `uv run python -m accountable.crm.seed --reset`: migrates the database (creating it if missing), then empties its tables and loads the sample data in one transaction. The file is kept, so a running dev server keeps working. Record ids start again from 1.
- `types`: `uv run python -m accountable.openapi` writes the OpenAPI schema, then `openapi-typescript` turns it into `frontend/src/lib/api-types.ts`. `types:check` fails if that file is out of date.
- `test`: `test:unit` (the API type check, TypeScript checks for app and e2e, Vitest and pytest, each with at least 80% line, branch, function and statement coverage), then Playwright; it stops and exits non-zero at the first failure. Playwright's `webServer` starts its own servers on ports 8100 and 5174 with `ACCOUNTABLE_DB` pointing at a temp file, and reseeds before each test.
- `check`: `scripts/check.mjs` runs each step below, then each part of `test`, one npm script at a time. It stops at the first failure, then prints a summary: each step as PASS, FAIL or SKIP with its time, and the total. `check:quick` passes `--quick`, which leaves out the end-to-end tests. Before the tests it runs:
  - `secrets`: gitleaks over every branch's history with its default rules, then over the working tree, where only the git-ignored `.env` is allowed (`.gitleaks-worktree.toml`).
  - `format:check`: Prettier (frontend, e2e, root configs) and `ruff format --check`.
  - `lint`: ESLint with the recommended JavaScript, TypeScript, React Hooks and jsx-a11y rules and no warnings allowed, then `ruff check`. Both cap cyclomatic complexity at 15 per function (ESLint `complexity`, ruff `C901`).
  - `typecheck:py`: ty over `backend/`. The frontend's tsc runs in `test:unit`.
- `format`: Prettier and `ruff format` rewrite files in place.
- `postinstall`: `uv sync`.
- A new migration is made with `uv run alembic -c backend/alembic.ini revision --autogenerate -m "<change>"`, reviewed, and committed with the code that needs it. `STATUS.md` documents this.
- Scripts use only npm, Node and uv commands, no shell-specific syntax.

### D5. Libraries

Backend: FastAPI, Uvicorn, SQLAlchemy Core, Alembic, Pydantic; pytest and httpx for tests.

| Frontend need | Library |
|---|---|
| API types | openapi-typescript, generated from the backend's OpenAPI schema |
| Routing | React Router |
| Server state, optimistic updates | TanStack Query |
| Tables (sort, filter) | TanStack Table |
| Forms and validation | React Hook Form + Zod |
| Charts | Recharts (line and bar); the funnel is plain bars, to match mockup A |
| Drag and drop | dnd-kit (core + sortable) |
| Dialogs, side panels, toasts | Radix UI primitives |
| Icons | Lucide |
| Dates | date-fns |
| Fonts | @fontsource Instrument Sans, Instrument Serif, JetBrains Mono |

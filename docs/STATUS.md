# Status

The MVP in `docs/changes/mvp/plan.md` is built, Phases 1 to 8. Every automated check in the plan's Proof section is in place and passing. The manual checks that need a person (below) are still to do.

Dark mode (`docs/changes/dark-mode/plan.md`) is built, Phases 0 to 4, and merged into `main`. `npm run check` passes. Phase 4's browser check covered all five sections and one organization, contact and deal page, each in both modes, plus a side panel and the delete dialog in dark mode; the console showed no errors. It was scripted Chrome screenshots, reviewed by Claude, not a person clicking through. CI leaves out the end-to-end tests, so the light baseline (`e2e/light-baseline.json`, recorded on macOS) is checked only on your computer, never on Linux.

## Prerequisites

- Node 24 or later (26 is the target)
- [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 for you)
- Google Chrome, for the end-to-end tests
- [gitleaks](https://github.com/gitleaks/gitleaks), for `npm run check` (`brew install gitleaks`)

## Install and run

```
npm install      # once; also runs `uv sync` for the backend
npm run dev      # backend on :8000, app on http://localhost:5173
```

The first start creates `backend/data/accountable.db` and fills it with sample data. After that the app needs no internet connection.

| Command | What it does |
|---|---|
| `npm run seed` | Replaces all data with the sample data (safe while `npm run dev` runs) |
| `npm run check` | gitleaks, Prettier, ruff format, ESLint, ruff check, ty, then everything in `npm test`; stops at the first failure and ends with a summary of each step and its time |
| `npm run check:quick` | The same without the Playwright tests |
| `npm run format` | Fixes formatting with Prettier and ruff format |
| `npm test` | API type check, TypeScript checks, Vitest and pytest (80% coverage each), then Playwright; fails if any fail |
| `npm run types` | Regenerates `frontend/src/lib/api-types.ts` after an API change |
| `CAPTURE=1 npx playwright test capture` | Retakes the dashboard and pipeline screenshots in both modes into `docs/changes/dark-mode/` |
| `RECORD_LIGHT=1 npx playwright test light-unchanged` | Re-records `e2e/light-baseline.json`; only when a light mode color is meant to change |

`npm test` starts its own servers on ports 8100 and 5174 with a database in a temp folder, so it never touches your data and can run alongside `npm run dev`.

## Changing the database

Edit the tables in `backend/accountable/crm/tables.py`, then make a migration:

```
uv run alembic -c backend/alembic.ini revision --autogenerate -m "<change>"
```

Review the file it writes in `backend/migrations/versions/`, and commit it with the code that needs it. The app applies pending migrations every time it starts. `test_migrations.py` fails if the tables and migrations drift apart.

## What's done

- **Phase 1, skeleton:** npm workspace, uv project, FastAPI with `/api/health`, Vite app, Alembic, Playwright config and global setup (refuses to run on a non-temp database), `npm test` across all runners. Each runner failing makes `npm test` exit non-zero (checked).
- **Phase 2, data model and API:** four tables and the first migration (batch mode), CRUD, record pages, delete rules and delete-impact counts, stage rules, move and reorder, timelines, pipeline and dashboard figures, field-level 422 messages.
- **Phase 3, sample data:** 15 organizations in 13 industries, 40 contacts, 40 deals, about 110 activities. Dates are relative to today, from a fixed random seed.
- **Phase 4, frontend foundation:** brand tokens as CSS variables (light only), self-hosted fonts, sidebar and layout from mockup A, typed API client on generated types, shared table, side panel, delete dialog, badges and toasts.
- **Phases 5 to 7:** tables with search, sort, filter and empty states; record pages with timelines and activity logging; the drag-and-drop pipeline with optimistic totals and rollback; the dashboard with KPI tiles, line and bar charts, funnel, recent activity and follow-ups.
- **Phase 8:** console-error and external-request checks on every e2e test; layout checks at 1280px; dashboard, pipeline, deal page and New contact form compared with their `a-` mockups by screenshot.

- **Harness, enforced standards:** `npm run check`, `check:quick` and `format` (see the table above). To pass them without loosening any rule: FastAPI routes take the connection as `Conn = Annotated[Connection, Depends(get_conn)]`; `db.insert_id` replaces the untyped `inserted_primary_key[0]`; the four forms build their defaults in `schema.ts` and focus their first field with React Hook Form's `setFocus` instead of `autoFocus`; `useWatch` replaces `watch`. Page-level Vitest tests against a fake API (`frontend/src/test/`) lifted frontend unit coverage from 23% to over 90%.

- **Harness, hooks:** a lefthook pre-commit hook (`lefthook.yml`, installed by `npm install`) formats staged files with Prettier and ruff and restages them, then runs lint, type checks and `gitleaks git --staged`. It skips the tests. Claude Code hooks in `.claude/settings.json`: a Stop hook (`.claude/hooks/check-on-stop.mjs`) runs `npm run check:quick` when there are uncommitted changes and sends a failure back once. A PreToolUse hook (`.claude/hooks/protect-env.mjs`) refuses file edits to `.env*` (except `.env.example`) and any shell command naming one.

- **Harness, CI:** `.github/workflows/ci.yml` runs one job, `check`, on every push to any branch. It installs gitleaks (checksum verified) and scans the whole history first, then sets up Node 26 and uv and runs `npm run check:quick`. It leaves out the end-to-end tests, which took most of each 15-minute run, so they run only on your computer in `npm run check`: run it before every merge. It uses no secrets.

Test counts: 166 pytest, 128 Vitest, 45 Playwright (before dark mode).

- **Mockup review (M5):** all ten screens captured at 1440px and compared with their `a-` mockups. Fixed: a global `.ghost` rule from the pipeline drag faded every secondary button to 35% opacity (now `.card-leaving`, with an e2e check); stage names in timeline entries are now bold; selects use the mockup's chevron.

- **Dark mode:** colors live in `frontend/src/theme/tokens.css`. Components use role tokens (`--ink`, `--on-bright`, `--on-strong`, `--strong-cerulean`, `--strong-raspberry`, `--overlay`, `--toast`, `--sidebar`, `--field-ring` and others) instead of `--midnight` and `--white`; `[data-theme='dark']` redefines them. The "Dark mode" switch (`app/ModeSwitch.tsx`) sits under the nav and saves to `localStorage` (`theme/mode.ts`); an inline script in `index.html` applies the saved mode before the first paint. Proof: `contrast.test.ts` checks each dark text and background pair against WCAG AA; `e2e/theme.spec.ts` covers the switch, reload, no flash, overlays and charts; `e2e/light-unchanged.spec.ts` compares light mode's computed colors with a baseline recorded before the change. Screenshots are in `docs/changes/dark-mode/`.

Test counts after dark mode: 166 pytest, 204 Vitest, 58 Playwright (plus 4 capture tests, skipped unless `CAPTURE=1`).

## Review findings (`docs/review.md`, branch `mvp` against `main`)

| # | Pass | Severity | Finding | State |
|---|---|---|---|---|
| 1 | Bugs | Important | A deal created at Won or Lost (the column's "+ Add deal", or the stage select in New deal) got no close date and its contact stayed a lead, so the dashboard's won figures, charts and win rate left it out while the tables showed it (R33). | Fixed: created Won or Lost, a deal closes on the browser's today unless a close date is given, and Won makes its contact a customer. pytest and e2e cover it. |
| 2 | Bugs | Important | `npm run seed` deleted the database file, so a running dev server kept the old file open and every write failed with 500 until restart. | Fixed: the seed empties and reloads the tables in place, in one transaction. A pytest runs it under a live app. |
| 3 | Security | Important | CORS let any `http://localhost:*` page read and change all data. Removing it from FastAPI wasn't enough: Vite's own default CORS allows any localhost origin and applies to the `/api` proxy. | Fixed: CORS off in FastAPI and in Vite (`server.cors: false`). A pytest checks FastAPI; an e2e test (`security.spec.ts`) checks a preflight through Vite. |
| 7 | Security | Should fix | The API on port 8000 answered any `Host`, so a website using DNS rebinding could reach it. | Fixed: `TrustedHostMiddleware` answers only `localhost` and `127.0.0.1`; pytest covers allowed and refused hosts. |
| 8 | Spec | Should fix | `spec.md` (D2) still said the seed deletes the database, and `plan.md` listed CORS for Vite. | Fixed: both documents describe what the code does. |
| 4 | Plan | Process | Phase 8's manual checks (M1, M2, M8) are still open, and the build went in as one commit rather than one per phase. | Open: the manual checks need a person; the commit history stays as it is. |
| 5 | Bugs | Nit | A deal value too big for SQLite (over about $92 quadrillion) crashed with 500 instead of a field message. | Fixed: values are capped at $1 trillion in the API (422) and the form. |
| 6 | Bugs | Nit | An activity could be saved as done with no follow-up date, so a follow-up added later started out done and never reached the dashboard. | Fixed: the form clears done when there is no follow-up date. |

## Docs layout

`docs/spec.md` and the area files in `docs/specs/` describe the whole product as it stands and are the authority. `docs/spec.md` is the summary, with an index of the area files. Each change keeps its intent and plan in `docs/changes/<branch name>/`; the MVP's are in `docs/changes/mvp/`. See `AGENTS.md`.

## Still to do (manual checks)

- **M1:** from a clean clone, `npm install` then `npm run dev`, then use the app with the network off.
- **M2:** install and run on Node 24 (only Node 26 has been used so far).
- **M8:** a person uses every section and action in Chrome with the console open, as a salesperson would.

## Decisions made while building

- Dark mode: side panels, dialogs and chart tooltips use `--overlay`, a slightly lighter surface than the black panels. In the hand check, a black dialog over a black panel lost its edge.
- Dark mode: this month's bar on the deals won chart takes its opacity from `--current-bar-opacity` (0.45 light, 0.7 dark). At 0.45 it fell below 3:1 on black.
- Dark mode: form fields get a 1px edge (`--field-ring`, `none` in light) and the select chevron is a token, since its color is baked into an SVG data URL.
- The light baseline stores each distinct set of colors once (about 440 KB instead of 1 MB) and is left out of Prettier.

- `POST /deals/{id}/move` lives in `crm/pipeline.py` because it answers with the board; the position logic it uses is in `crm/deals.py`.
- `crm/queries.py` holds three selects (deal, contact and activity rows with their linked names) that several modules need. Keeping them in the resource modules would have made those modules import each other.
- Stage-change entries can't be deleted through the API, only with their deal.
- Deleting a contact deletes every activity linked to them, including stage changes on their deals that were linked to them. This follows the spec's CASCADE rule.
- The funnel is drawn with plain bars, not Recharts, to match mockup A. It has hover tooltips like the charts.
- Playwright resets its database through `POST /api/test/reseed`, which exists only when `ACCOUNTABLE_TEST=1`.
- A deal created already Won or Lost isn't a stage change, so it gets no "Moved from" entry, but it closes (today's date unless one is given) and Won makes its contact a customer, so the dashboard counts it.
- Neither the backend nor Vite sends CORS headers: the app's pages are same-origin with `/api` through Vite's proxy, so no other page needs them.
- The backend answers only the host names `localhost` and `127.0.0.1`, against DNS rebinding. Test clients use `http://localhost` (`tests/factories.py`).
- On the pipeline, cards stay in place while dragging. In the card's own column a gap opens; in another column a Sea Green line marks the drop spot. Moving cards between columns mid-drag caused render loops in dnd-kit.

# Plan: sign-in, search and a user menu

This plan builds what `docs/changes/multi-user/intent.md` asks for, as `docs/spec.md` and its area files describe it. The area files involved are `sign-in.md`, `top-bar.md` and `deploy.md` (all new), and `data.md`, `security.md`, `platform.md`, `theme.md`, `look.md`, `records.md`, `activities.md`, `dashboard.md`, `sample-data.md` and `testing.md`. IDs such as R41 or C17 point at the spec.

## Files that change

The files fall into ten parts, A to J. Each file belongs to exactly one part, so each part can be built by a different agent without two agents editing the same file. A part may span more than one phase; then the same agent carries it on. Where one part needs something from another, the contract is written under "Contracts between parts" so neither has to open the other's files.

### A. Backend core and sign-in

| File | Change |
|---|---|
| `backend/accountable/config.py` | `database_url()` (`DATABASE_URL`, an empty value counts as unset), `supabase_url()`, `publishable_key()`, `allowed_hosts()` (localhost, 127.0.0.1, plus `RENDER_EXTERNAL_HOSTNAME` when set), `frontend_dist()`. Refuses to start in test mode with `DATABASE_URL` set. |
| `backend/accountable/db.py` | `make_engine()` builds Postgres when `DATABASE_URL` is set: it rewrites `postgresql://` to `postgresql+psycopg://`, with `pool_size=3`, `max_overflow=2` and `pool_pre_ping`. Otherwise it builds SQLite as today. The foreign keys pragma runs on SQLite only. It registers `unicode_lower(text)` (Python `str.lower`) on every SQLite connection for search (C19). |
| `backend/accountable/users.py` (new) | `users` table; `SAMPLE_USER_ID` and the Sample data user; `name_from(email, metadata)`; `upsert(conn, claims)`; `added(user)` and `changed(user)`, which return the `created_*`/`updated_*` column values; the `Person` schema `{id, name}`. |
| `backend/accountable/auth.py` (new) | Token checks with PyJWT: ES256/RS256 against the key set, audience `authenticated`, issuer `{SUPABASE_URL}/auth/v1`. The key source is `PyJWKClient` on the JWKS URL, cached, and fetched again for an unknown `kid`; `set_key_source()` swaps it in tests and test mode. `current_user` dependency (bearer token, then claims, then users row upsert, then `User`); `CurrentUser` annotation. `GET /me`. |
| `backend/accountable/fake_auth.py` (new) | Test mode only (C18). An EC key made at import time, and a router under `/test/auth`: `POST /auth/v1/token?grant_type=password|refresh_token`, `POST /auth/v1/logout`, `GET /auth/v1/.well-known/jwks.json`. Test users: `sam@example.com` with display name "Sam Rivera", and `alex@example.com` with no display name. Their passwords are fixed test strings that only exist here. Refresh tokens are random and kept in memory. |
| `backend/accountable/main.py` | Public router (`/health`; `/auth-config`, which in test mode returns `/api/test/auth` and a dummy key); protected router (`/me`, CRM) with `dependencies=[Depends(current_user)]`; test router (reseed and fake auth). Seeds when the migrations started from no revision. Serves `frontend/dist` with an `index.html` fallback for any path outside `/api` (R49). `allowed_hosts()` from config. |
| `backend/accountable/errors.py` | 401 `{"detail": "Sign in to continue."}` with `WWW-Authenticate: Bearer`. |
| `backend/accountable/migrate.py` | `upgrade()` returns whether the database had no revision before; `enable_row_level_security(conn, table_names)`. |
| `backend/accountable/crm/tables.py` | `created_by`/`updated_by` (FK `users.id`, RESTRICT, not null) on all four tables; `updated_at` on activities; `onupdate=utcnow` removed, since routes now set `updated_at` themselves (C17). |
| `backend/migrations/env.py` | Imports `users`. On Postgres, after migrating, calls `enable_row_level_security` for every metadata table and `alembic_version`. |
| `backend/migrations/versions/0002_users_and_authors.py` (new) | `users` table; Sample data user row; the new columns, filled with the Sample data user and `created_at` for existing rows, then made not null (batch mode). |
| `pyproject.toml`, `uv.lock` | `psycopg[binary]`, `pyjwt[crypto]`. |
| `backend/tests/conftest.py` | Clears `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `ACCOUNTABLE_TEST` and `RENDER_EXTERNAL_HOSTNAME` before importing the app. One EC test key per session, used as the key source. `token(sub, email, name, …)` helper. `client` sends a test user's token by default; `anon_client` sends none. Fails any test whose call phase takes 1 second or more, unless `CI` is set (in `pytest_runtest_makereport`). |
| `backend/tests/factories.py` | A test user row, so factories can fill `created_by`/`updated_by`. |
| `backend/tests/test_api.py`, `test_db.py`, `test_migrations.py` | Updated for the new columns, the host list and the Postgres engine options. |
| `backend/tests/test_auth.py`, `test_users.py`, `test_fake_auth.py`, `test_serve.py`, `test_config.py` (new) | See Proof. |

### B. CRM records and who changed them

| File | Change |
|---|---|
| `backend/accountable/crm/schemas.py` | `created_by`, `updated_by` (`Person`) and `updated_at` on Organization, Contact, Deal and Activity outputs, timeline entries and recent activity. |
| `backend/accountable/crm/queries.py` | Selects join `users` twice (adder, changer) for names. |
| `backend/accountable/crm/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py` | Each write takes `CurrentUser` and stamps `added`/`changed` on the record it saves. `write_positions` stamps nothing. A move stamps the moved deal; a stage-change entry is added by the mover. |
| `backend/accountable/crm/dashboard.py` | Recent activity carries who added it. |
| `backend/accountable/crm/seed.py` | Every row by the Sample data user. Refuses when `DATABASE_URL` is set, with the C13 message. |
| `backend/tests/crm/test_*.py` (existing) | Updated for the new fields. |
| `backend/tests/crm/test_authors.py` (new) | See Proof. |

### C. Search backend

| File | Change |
|---|---|
| `backend/accountable/crm/search.py` (new) | `GET /search?q=`, as in R45 and D4. A `fold()` SQL construct, compiled to `lower()` on Postgres and `unicode_lower()` on SQLite; `contains(..., autoescape=True)`; names that start with the text first, then by folded name; limit 5 per kind. |
| `backend/accountable/crm/__init__.py` | Includes the search router. |
| `backend/tests/crm/test_search.py` (new) | See Proof. |

### D. Running, deploying and docs

| File | Change |
|---|---|
| `package.json` (root) | `dev`'s API process becomes `node scripts/serve.mjs dev`; new `dev:test`, `build` and `start`. |
| `scripts/serve.mjs` (new) | `dev`: loads `.env` if it exists (`process.loadEnvFile`), deletes `DATABASE_URL`, runs uvicorn with reload on 8000. `start`: loads `.env`, runs uvicorn without reload on `PORT` (default 8000), host `0.0.0.0` only when `RENDER` is set. |
| `scripts/dev-test.mjs` (new) | Makes a temp database and runs backend 8200 (`ACCOUNTABLE_TEST=1`, every setting from `.env` cleared) and frontend 5175, then reseeds once with today's date. |
| `render.yaml` (new) | Web service, `plan: free`, Python runtime; build `pip install uv && uv sync --frozen --no-dev && npm ci --ignore-scripts && npm run build -w frontend`; start `uv run --no-dev uvicorn accountable.main:app --host 0.0.0.0 --port $PORT`; `healthCheckPath: /api/health`; the three settings with `sync: false`. |
| `.env.example` (new) | `DATABASE_URL=`, `SUPABASE_URL=`, `SUPABASE_PUBLISHABLE_KEY=`, each with a comment saying where to find it. |
| `frontend/vite.config.ts` | Vitest `testTimeout: 1000` unless `CI` is set (10 s there); test env clears the Supabase settings. |
| `docs/STATUS.md` | Setting up Supabase (project, session pooler URL, publishable key, signing keys, sign-ups off, adding people and their `display_name`) and Render; the new scripts; what's done. |
| `docs/TECH_STACK.md` | Supabase, Render, psycopg, PyJWT, Radix Dropdown Menu. |
| `.claude/agents/ui-check.md` | Uses `npm run dev:test` at `http://localhost:5175`, signs in as the test user, checks the sign-in screen, top bar, search results and menu, and switches the theme through the menu. |

### E. Frontend sign-in and API client

| File | Change |
|---|---|
| `frontend/src/auth/config.ts` (new) | Loads `/api/auth-config` once. |
| `frontend/src/auth/session.ts` (new) | Session in `localStorage` (`accountable.session`). `signIn`, `refresh` (one at a time; reads storage first, in case another tab already refreshed), `signOut`, a refresh timer 60 s before expiry, and the `storage` event. Talks to `{supabase_url}/auth/v1/…` with the `apikey` header. |
| `frontend/src/auth/AuthProvider.tsx` (new) | Context: `session`, `user`, `signIn`, `signOut`, `endedMessage`. Signing out or an ended session clears the query cache. |
| `frontend/src/auth/SignInPage.tsx`, `signin.css` (new) | R38 and D10. |
| `frontend/src/auth/RequireSignIn.tsx` (new) | Shows `SignInPage` in place of the routes when signed out; the URL stays the same. |
| `frontend/src/auth/useMe.ts` (new) | `GET /me` query, for the menu. |
| `frontend/src/auth/*.test.ts(x)` (new) | See Proof. |
| `frontend/src/lib/api.ts` | Adds `Authorization` from the session. On a 401: refresh once and retry; if that fails, end the session with "Your session has ended. Sign in again." Exports `Person`, `Me`, `SearchResults`. |
| `frontend/src/lib/api-types.ts` | Generated: run `npm run types` after A, B (phase 1) and C (phase 2). Never edited by hand. |
| `frontend/src/app/App.tsx` | `AuthProvider` and `RequireSignIn` around the routes; the query client is exported for clearing. |
| `frontend/src/test/fakeApi.ts`, `fixtures.ts`, `renderApp.tsx` | The fake API answers `/auth-config`, `/me` and `/search` and can answer 401. Fixtures carry `created_by`/`updated_by`. `renderApp` starts signed in unless told otherwise. |

### F. Who added it, on screen

| File | Change |
|---|---|
| `frontend/src/ui/AddedBy.tsx` (new) | "Added by {name} on {date}" and "Last changed by …" (R43, D10). |
| `frontend/src/features/organizations/OrganizationPage.tsx`, `contacts/ContactPage.tsx`, `deals/DealPage.tsx` | `AddedBy` at the end of the About panel. |
| `frontend/src/features/activities/Timeline.tsx`, `dashboard/DashboardPage.tsx` | The name after each entry's date. |
| `organizations.test.tsx`, `contacts.test.tsx`, `dealPages.test.tsx`, `Timeline.test.tsx`, `dashboard.test.tsx` | Assert the names. |

### G. App shell

| File | Change |
|---|---|
| `frontend/src/app/Layout.tsx` | `TopBar` above the `Outlet`. |
| `frontend/src/app/TopBar.tsx` (new) | Search on the left (phase 2), `UserMenu` on the right (phase 3). |
| `frontend/src/app/Sidebar.tsx` | The mode switch removed (phase 3). |
| `frontend/src/app/ModeSwitch.tsx`, `ModeSwitch.test.tsx` | Deleted (phase 3). |
| `frontend/src/app/layout.test.tsx` (new) | The top bar shows on every route, and the sidebar has no switch. |
| `frontend/src/theme/styles.css` | Top bar layout; the switch's styles removed. |

### H. Search box

| File | Change |
|---|---|
| `frontend/src/app/search/Search.tsx`, `useSearch.ts`, `highlight.ts`, `search.css` (new) | The R45 and R46 combobox: 200 ms pause, 2 characters minimum, previous results kept while loading, `/` to focus. Styles per D11. |
| `frontend/src/app/search/Search.test.tsx`, `highlight.test.ts` (new) | See Proof. |

### I. Theme and user menu

| File | Change |
|---|---|
| `frontend/src/theme/mode.ts` | `ThemeChoice = 'light' \| 'dark' \| 'system'`, with System the default. `resolve()` reads `matchMedia('(prefers-color-scheme: dark)')`. `useTheme()` listens for device changes while the choice is System. Same storage key; an old stored `light` or `dark` still reads correctly. |
| `frontend/src/theme/mode.test.ts` | Rewritten for three choices. |
| `frontend/index.html` | The inline script resolves System before the first paint. |
| `frontend/src/app/menu/UserMenu.tsx`, `initials.ts`, `menu.css` (new) | R47 and D11, on Radix Dropdown Menu; initials per C15. |
| `frontend/src/app/menu/UserMenu.test.tsx`, `initials.test.ts` (new) | See Proof. |
| `frontend/package.json`, `package-lock.json` | `@radix-ui/react-dropdown-menu`. |
| `frontend/src/theme/tokens.css` | Only if the menu needs a token the overlay surfaces don't already have. |

### J. End-to-end tests

| File | Change |
|---|---|
| `playwright.config.ts` | Backend env sets `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to empty, plus `ACCOUNTABLE_TEST=1`. |
| `e2e/global-setup.ts` | Also refuses if `DATABASE_URL` is non-empty in its own environment. |
| `e2e/helpers.ts` | After reseeding, gets tokens from the stand-in for the default test user and puts the session in `localStorage` with `addInitScript`; a `signedOut` option skips that. |
| `e2e/sign-in.spec.ts`, `e2e/search.spec.ts` (new) | See Proof. |
| `e2e/theme.spec.ts`, `layout.spec.ts`, `smoke.spec.ts`, `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts`, `activities.spec.ts`, `dashboard.spec.ts`, `capture.spec.ts`, `light-unchanged.spec.ts` | Theme through the menu; the top bar; who lines; the sign-in screen, search results and menu captured. |
| `e2e/light-baseline.json` | Recorded again once, at the end of phase 3. |

### Contracts between parts

- `users.py` (A) gives B `CurrentUser`, `Person`, `added(user)`, `changed(user)` and `SAMPLE_USER_ID`. B never writes `created_*`/`updated_*` any other way.
- `db.py` (A) registers `unicode_lower` on SQLite connections; `search.py` (C) relies on it.
- `migrate.upgrade` (A) returns `created: bool`; `main.py` (A) calls `seed.load` (B) when it's true.
- The `/auth-config`, `/me` and `/search` JSON shapes are as in `data.md` D4. E's fake API and H's tests use them before the backend exists.
- `TopBar` (G) imports `Search` from `app/search/Search` (H) and `UserMenu` from `app/menu/UserMenu` (I), both with no props.
- `useTheme()` (I) returns `[choice, setChoice]`. `useAuth()` (E) returns `{user, signOut}`, and `useMe()` (E) returns `{name, email}`.

### New dependencies, and the case for each

- **psycopg (binary)**: SQLAlchemy needs a driver to reach Postgres, and there's no way around that.
- **PyJWT with crypto**: the backend checks every token itself against Supabase's published keys. That's quick, and it keeps working when Supabase has a slow moment. The other choice, calling Supabase's `/auth/v1/user` on every request, adds a network round trip to each request and fails when Supabase is unreachable. Writing ES256 checks by hand is a security risk.
- **@radix-ui/react-dropdown-menu**: the app already uses Radix for dialogs and toasts. A menu needs arrow keys, focus return, typeahead and correct ARIA roles, and getting those right by hand is where accessibility bugs come from.
- **No others.** Sign-in uses `fetch`, not supabase-js (D10), and the search box is built by hand. `.env` is read with Node's own `process.loadEnvFile`, not python-dotenv.

## Order of work

Each phase ends with `npm run check` passing, and the parts in a phase can run side by side once the contracts above are fixed. Before phase 1 you set up Supabase by hand, using the STATUS steps: project, session pooler URL, publishable key, JWT signing keys, sign-ups off, and two people with `display_name`. All three settings go in `.env`.

### Phase 1: sign-in and the database

1. **A: settings, engine and the data model.** `config.py`, `db.py`, `users.py`, `tables.py`, migration 0002, the RLS step in `env.py`, `migrate.py`. `test_db`, `test_migrations`, `test_users` and `test_config` pass.
2. **A: checking tokens.** `auth.py`, `fake_auth.py`, `errors.py`, `main.py` routers, seeding on creation, serving the built frontend; the conftest token fixtures. `test_auth`, `test_fake_auth`, `test_serve` and `test_api` pass. First, time the existing unit tests against the 1 second limit, and fix any that fail it before going on.
3. **B: who changed what** (after A's step 1): the routes, schemas, queries, dashboard and seed; `test_authors` and the updated CRM tests.
4. **D: scripts and deployment files** (side by side with A and B): `serve.mjs`, `dev-test.mjs`, root scripts, `render.yaml`, `.env.example`, the Vitest timeout.
5. **E: frontend sign-in** (after `npm run types` on A and B): session, sign-in screen, guard, API client, fake API.
6. **F: who lines** (after E's fixtures).
7. **J: sign-in in the end-to-end tests**: the helpers, `sign-in.spec.ts` (except sign-out, which comes in phase 3), and who lines in the record specs.
8. **By hand:** `npm run dev`, signed in against Supabase on SQLite. Then `npm run build && npm start` with `DATABASE_URL`: the tables and sample data appear in Supabase, Supabase's security advisor shows no RLS warnings, and a sign-up call with the publishable key is refused.

Until phase 3, the app has no sign-out button. `signOut` is proved by unit tests, and the end-to-end sign-out test comes with the menu.

### Phase 2: search

1. **C: the search backend**, with `test_search`.
2. **E:** `npm run types`; the fake API answers `/search`.
3. **G: the top bar** with the search on the left; `layout.test.tsx`.
4. **H: the search box**, with `Search.test.tsx` and `highlight.test.ts`.
5. **J:** `search.spec.ts`; the layout and smoke specs see the top bar.
6. **By hand:** with the built app on Supabase, search for a name with an accent and for part of a name in another case, and check the result matches the same search on SQLite (risk 5).

### Phase 3: the user menu

1. **I: theme with System, and the menu.** `mode.ts`, `index.html`, `UserMenu`, initials, the dependency.
2. **G:** `TopBar` mounts `UserMenu`; the switch is removed from the sidebar and `styles.css`; `ModeSwitch` is deleted.
3. **J:** `theme.spec.ts` through the menu; sign-out in `sign-in.spec.ts`, including the second tab; capture; re-record `e2e/light-baseline.json` (`RECORD_LIGHT=1`) and read the diff, which should touch only the top bar and sidebar.
4. **D:** STATUS, TECH_STACK and the ui-check agent are finished; ui-check runs against `npm run dev:test`.
5. **By hand:** connect the repo to Render as a Blueprint from `render.yaml`, enter the three settings, deploy, sign in at the onrender.com address, and work through the app as a second person in another browser.

## Risks

1. **Render's health check and the host check.** Render's health check may send a Host header that isn't the public host name, and then the host check would refuse it and the deploy would never go healthy. *Check:* look at the deploy log in phase 3. *If it happens:* let `/api/health` through the host check (it returns no data) and add that to `security.md`.
2. **Node on Render's Python runtime.** The build needs `npm` and `uv`. *Check:* the first Blueprint deploy. *If they're missing:* install Node in the build command with a pinned tarball, or use Render's Node runtime with `pip install uv`. The spec doesn't change either way.
3. **Migration 0001 has only ever run on SQLite.** Postgres may reject something in it, such as a server default or a check constraint's SQL. *Check:* phase 1, step 8, against a fresh Supabase database. *If it fails:* fix the migration. Supabase holds no real data yet, so its tables can be dropped and created again.
4. **The JWT signing keys.** If the Supabase project still signs with the legacy shared secret, there's no published key to check against. *Check:* JWT Keys in Supabase before phase 1. *If so:* switch the project to asymmetric keys; don't add a secret setting.
5. **Case folding on Postgres.** Postgres's `lower()` depends on the database's collation, and Python's `str.lower` may disagree with it on rare letters. *Check:* the phase 2 manual test. *If they differ:* use `lower()` on Postgres and treat the rare letters as a known gap in `top-bar.md`.
6. **Refresh token reuse across tabs.** Supabase rotates refresh tokens and may revoke the session when an old one is reused. If two tabs refresh at once, the user gets signed out. *Mitigation:* refresh only after reading storage, and only one refresh per tab at a time. A unit test with two sessions sharing storage proves it.
7. **The 1 second limit on unit tests.** Page tests that render the full routes, and RSA or EC key work, could be slow. *Mitigation:* one key per test session, tokens signed with an EC key, and existing tests timed before new ones are added. On CI the limit is relaxed (`CI` set), because CI's machine is slower and the limit is about this computer.
8. **gitleaks.** It may flag test passwords or tokens. *Mitigation:* keys are made at run time, no JWT is written out literally, and the test passwords are plainly fake strings. If gitleaks still flags one, ask before adding an allowlist entry.
9. **Supabase's connection limits** on the free plan. *Mitigation:* the pool of 3 plus 2, and the session pooler.
10. **Parallel agents.** They could step on each other's migrations, generated types or shared files. *Mitigation:* every file has one owner part, `api-types.ts` is only ever generated, and there's one migration, owned by A.

## Proof

### Unit tests: pytest

| File | Proves |
|---|---|
| `test_config.py` | `DATABASE_URL` empty versus set; allowed hosts with and without `RENDER_EXTERNAL_HOSTNAME`; refusing to start with test mode and `DATABASE_URL` both set. |
| `test_db.py` | The Postgres engine URL rewrite and pool options, built without connecting; foreign keys on SQLite only; `unicode_lower` folds `É` on SQLite. |
| `test_migrations.py` | Migrations still match the metadata; 0002 on a database with existing rows credits them to Sample data and leaves no nulls; `upgrade` reports `created` only for a new database; `enable_row_level_security` issues one statement for every metadata table plus `alembic_version` (run on a recording connection). |
| `test_users.py` | `display_name`, then the email's local part; a new person makes a row; a changed name or email updates it; the same claims write nothing; the Sample data user exists. |
| `test_auth.py` | A valid token gives the user. A missing, malformed, expired, wrongly signed, wrong-audience or wrong-issuer token gets 401 with the message and the `WWW-Authenticate` header. An unknown `kid` fetches the keys again once. Every route in `app.routes` under `/api`, except health, auth-config and test routes, answers 401 without a token, found by walking the routes so a new route is covered on its own. `/me` returns the person. A body field such as `created_by` is ignored. |
| `test_fake_auth.py` | Absent without test mode. Password sign-in for both test users; a wrong password gets Supabase's error shape; refresh rotates the token and the old one fails; logout; the JWKS verifies the tokens through `auth.py`. |
| `test_serve.py` | With a temp `dist`: `/` and `/deals/3` return `index.html`, assets are served, and `/api/unknown` stays a 404 JSON. Without `dist`, nothing is mounted. |
| `test_api.py` | No CORS headers; the host check, with the Render host name; health and auth-config open; auth-config in test mode. |
| `crm/test_authors.py` | For each kind of record: create sets both who columns to the creator; an edit by another person changes only `updated_*`; a move stamps the moved deal and not its neighbors; a stage-change entry is added by the mover; a cleared link (deleting an organization) leaves contacts' `updated_*` alone. Names come back on records, timelines and recent activity. |
| `crm/test_search.py` | Part of a name in any case for each kind; accented letters (`école` finds `École`); `%` and `_` taken literally; 5 per kind; names starting with the text first; under 2 characters gives empty lists; 401 without a token. |
| `crm/test_seed.py` | Every sample row is by Sample data; seed refuses with `DATABASE_URL` set. |
| Existing CRM tests | Pass with the token header and the new fields. |
| Every test | Under 1 second on this computer (the conftest hook). |

### Unit tests: Vitest

| File | Proves |
|---|---|
| `auth/session.test.ts` | Sign-in stores the session; wrong password and network failure give the R38 messages; missing config gives the set-up message; refresh before expiry; one refresh at a time; a tab that sees a newer session in storage doesn't refresh; sign-out clears storage; a `storage` event signs other tabs in or out. |
| `auth/SignInPage.test.tsx` | Fields, a disabled button until both are filled, "Signing in…", each message, the "No account?" line, and the ended-session message. |
| `auth/RequireSignIn.test.tsx` | Signed out, any route shows the sign-in screen at the same URL; after sign-in the page renders; signing out clears the query cache. |
| `lib/api.test.ts` (new) | The bearer header is sent; a 401 refreshes and retries once, then ends the session. |
| Page tests (`organizations`, `contacts`, `dealPages`, `Timeline`, `dashboard`) | Who added and last changed each record shows. |
| `app/layout.test.tsx` | The top bar is on every route, and the sidebar has no switch. |
| `app/search/Search.test.tsx` | Nothing under 2 characters; grouped results with their lines; arrow keys, Enter and click open the record and clear the box; Escape and an outside click close the list; `/` focuses the box but not while typing in a field; no matches; failure; previous results stay while loading; combobox ARIA. |
| `app/search/highlight.test.ts` | Splits a name around the match in any case. |
| `app/menu/initials.test.ts` | "Sam Rivera" gives SR, `jody.baty` gives JB, `alex` gives A, and an empty name gives none. |
| `app/menu/UserMenu.test.tsx` | Initials and accessible name; the name and email; the three theme choices with the current one ticked; choosing changes `data-theme`; sign out calls `signOut`; keyboard and Escape. |
| `theme/mode.test.ts` | System is the default; stored light or dark win; storage unavailable gives System; System follows `matchMedia` and its change event; leaving System stops following. |
| `theme/contrast.test.ts` | Unchanged, and still passing. |
| Every test | Under 1 second on this computer (`testTimeout`). |

### End-to-end tests: Playwright

| Spec | Proves |
|---|---|
| `sign-in.spec.ts` | Signed out, each section and a record page show the sign-in screen, and a request to each API route answers 401. A wrong password shows its message. Signing in at `/deals` lands on Deals. Reload stays signed in. A broken stored session returns to the sign-in screen with the ended message. Sign-out works, and a second tab follows (phase 3). A deal edited by the second test user shows "Last changed by alex". |
| `search.spec.ts` | Typing part of a name in mixed case finds an organization, a contact and a deal, and Enter or a click opens each; `/` focuses the box; no matches shows its message. |
| `theme.spec.ts` | Each menu choice applies on every section; the choice survives a reload and applies before mount; with `emulateMedia({colorScheme})`, System follows the device, including a change while the app is open; overlays and charts follow. |
| `light-unchanged.spec.ts` | Light colors match the re-recorded baseline, now including the sign-in screen, search results and menu. |
| `layout`, `smoke`, record and dashboard specs | The top bar is present, there's no sideways scroll at 1280px, and who lines show. |
| `security.spec.ts` | Unchanged: no CORS from Vite. |
| Every spec | Signs in through the stand-in on the app's own origin, so the "no other hosts" check still holds. |

### By hand, and the success criteria

| Criterion | Proved by |
|---|---|
| 1. `npm run check` passes and never touches Supabase | `npm run check` with the settings in `.env`, and again with `.env` moved aside; both pass. The conftest and Playwright env clearing make sure of it, and CI passes with no secrets. |
| 2. Signed out, everything refuses; signed in, everything works | `sign-in.spec.ts`, `test_auth.py`'s walk of the routes, and every existing spec passing signed in. |
| 3. Every record and activity shows who added it | `test_authors.py`, the page tests and `sign-in.spec.ts`. |
| 4. Search finds each kind by part of a name, in any case | `test_search.py`, `Search.test.tsx` and `search.spec.ts`; the accent check on Supabase by hand. |
| 5. The theme choice is remembered, and System follows the device | `mode.test.ts` and `theme.spec.ts`. |
| 6. The built app runs here the way Render runs it, against Supabase | By hand: `npm run build && npm start` signs in against Supabase on Postgres (phase 1, step 8). Then the Render deploy (phase 3, step 5). Finally ui-check on `dev:test` and a person checking in Chrome with the console open. |

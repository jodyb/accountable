# Spec: Data and API

How data is stored, validated and served.

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C8. **"Today" and time zones.** Dates are local calendar dates from the user's computer. The frontend sends its local date with stage changes, deal creation and dashboard requests; the backend falls back to its own clock only when none is sent. Dates are stored as `YYYY-MM-DD`, timestamps in UTC.
- C13. **Two databases.** The data is in Postgres on Supabase when `DATABASE_URL` is set: on Render, and when the built app runs with `npm start` (R50). Otherwise it's in the local SQLite file. `npm run dev` and the tests always use SQLite, even when `.env` has `DATABASE_URL`. `npm run seed` refuses to run when `DATABASE_URL` is set: "npm run seed only resets the local SQLite file. Unset DATABASE_URL to use it." Both databases run the same SQLAlchemy Core code and the same migrations.

## Requirements

### General

- R4. Every change is saved through the API at once. Nothing is held only in the browser apart from the theme choice (C11) and the sign-in session (R39).

### Required fields and limits

- Organization: name. Contact: name (status defaults to lead). Deal: name, stage and value. Activity: type, description, date, and a contact or a deal. Everything else is optional.
- Text is trimmed; blank optional text is stored as empty (null).
- A deal's value is a whole number of cents from 0 to $1 trillion; probability is a whole number from 0 to 100. A larger value is a field error, in the form and from the API.
- Links must point at records that exist; otherwise the API answers with a field error.
- Who added and last changed a record, and when, is set by the backend (C17) and never taken from a request (R42).

## Design

### D3. Data model (SQLAlchemy Core, on SQLite or Postgres)

| Table | Columns |
|---|---|
| users | id (text, the Supabase user id), email (unique; empty only for Sample data), name (req), created_at, updated_at |
| organizations | id, name (req), website, industry, notes, created_at, created_by, updated_at, updated_by |
| contacts | id, name (req), email, phone, job_title, organization_id (FK, SET NULL), status (`lead`/`qualified`/`customer`, default `lead`), created_at, created_by, updated_at, updated_by |
| deals | id, name (req), organization_id (FK, SET NULL), contact_id (FK, SET NULL), stage (req), value_cents (req, int >= 0), probability (int 0-100), close_date (date), position (int), created_at, created_by, updated_at, updated_by |
| activities | id, type (`note`/`call`/`email`/`stage_change`), contact_id (FK, CASCADE), deal_id (FK, CASCADE), description (req), occurred_on (date, req), follow_up_on (date), done (bool), created_at, created_by, updated_at, updated_by |

- The CRM tables are defined once, in `crm/tables.py`, and the users table in `users.py`, all on the shared metadata from `db.py`, with named constraints. Every schema change is an Alembic migration in `backend/migrations/`. Autogenerate reads that metadata, and a test fails if the two drift apart. Migrations use batch mode so column changes work on SQLite, and plain SQLAlchemy operations so the same migrations run on Postgres. On Postgres they also switch on row level security for every table, with no policies (see Security).
- `created_by` and `updated_by` are required foreign keys to `users` (RESTRICT). A user row is never deleted. The migration that adds them creates the Sample data user (C16) and credits it with every row that's already there.
- Money is stored in integer cents, sent to the frontend as cents and formatted there.
- Foreign keys are enforced: `PRAGMA foreign_keys=ON` on each SQLite connection, and always on Postgres. Check constraints cover status, stage, activity type, value, probability, and that an activity has a contact or a deal.
- `position` orders cards within a stage. Every move, stage change, new deal or delete rewrites positions for the affected column(s) as 0..n in one transaction. Rewriting other deals' positions doesn't change their `updated_at` or `updated_by` (C17).
- Expected revenue is computed (value x probability / 100), never stored, and rounded once, at display.
- Each request runs in one transaction.

### D4. API (JSON under `/api`)

Every route needs a signed-in user (R41), except `GET /health`, `GET /auth-config` and the test-mode routes under `/test`.

- `GET /health`.
- `GET /auth-config`: `{supabase_url, publishable_key}`, which the sign-in screen needs and which are public. Either is null when it isn't set, and the sign-in screen then says so (R38).
- `GET /me`: the signed-in person's id, email and name.
- `GET /search?q=…`: `{organizations, contacts, deals}`, each with up to 5 matches and the fields its line shows (R45). The text is trimmed; under two characters, every list is empty.
- `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}`. The list includes each organization's contact count, open deal count and open value. `GET` on one includes its contacts and deals. `GET /organizations/{id}/delete-impact` returns linked counts for the dialog. Same pattern for contacts and deals: a contact includes its organization and deals; a deal includes its organization, main contact and last activity date.
- Each organization, contact, deal and activity the API returns carries `created_at`, `created_by`, `updated_at` and `updated_by`, with each person as `{id, name}`. Timeline and recent activity entries say who added them.
- `GET /contacts?status=lead`.
- `GET /contacts/{id}/timeline`, `GET /deals/{id}/timeline`.
- `GET /activities/{id}`, `POST /activities`, `PATCH/DELETE /activities/{id}`. `stage_change` is rejected on create, edit and delete.
- `POST /deals` takes an optional `today` (used when created Won or Lost); `PATCH /deals/{id}` takes an optional `today` (used if the stage changes). PATCH changes only the fields sent and refuses null for a required field.
- `POST /deals/{id}/move` with `{stage, index, today}`: applies R21 if the stage changed, then places the deal at `index` in that column. Returns the updated board.
- `GET /pipeline`: deals grouped by stage in position order, with column and board totals.
- `GET /dashboard?today=YYYY-MM-DD`: KPIs (including late and 12-month won and lost counts), monthly series, funnel, recent activity, follow-ups.
- Only with `ACCOUNTABLE_TEST=1`: `POST /test/reseed`, and the stand-in for Supabase Auth under `/test/auth` (C18).
- Errors: 422 with `{detail, errors: {field: message}}` for validation; 404 for missing records; 401 with `{"detail": "Sign in to continue."}` without a valid token; 400 for a host name the host check refuses (see Security).

Table and board search, sort and filter run in the browser, because the data is small, so list endpoints return everything. The top bar's search runs on the server (C19). After any change, the frontend reloads every view it has cached, since records link to each other.

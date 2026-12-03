# Spec: Data and API

How data is stored, validated and served.

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C8. **"Today" and time zones.** Dates are local calendar dates from the user's computer. The frontend sends its local date with stage changes, deal creation and dashboard requests; the backend falls back to its own clock only when none is sent. Dates are stored as `YYYY-MM-DD`, timestamps in UTC.

## Requirements

### General

- R4. Every change is saved through the API at once; nothing is held only in the browser, apart from the light or dark mode choice (C11).

### Required fields and limits

- Organization: name. Contact: name (status defaults to lead). Deal: name, stage and value. Activity: type, description, date, and a contact or a deal. Everything else is optional.
- Text is trimmed; blank optional text is stored as empty (null).
- A deal's value is a whole number of cents from 0 to $1 trillion; probability is a whole number from 0 to 100. A larger value is a field error, in the form and from the API.
- Links must point at records that exist; otherwise the API answers with a field error.

## Design

### D3. Data model (SQLite via SQLAlchemy Core)

| Table | Columns |
|---|---|
| organizations | id, name (req), website, industry, notes, created_at, updated_at |
| contacts | id, name (req), email, phone, job_title, organization_id (FK, SET NULL), status (`lead`/`qualified`/`customer`, default `lead`), created_at, updated_at |
| deals | id, name (req), organization_id (FK, SET NULL), contact_id (FK, SET NULL), stage (req), value_cents (req, int >= 0), probability (int 0-100), close_date (date), position (int), created_at, updated_at |
| activities | id, type (`note`/`call`/`email`/`stage_change`), contact_id (FK, CASCADE), deal_id (FK, CASCADE), description (req), occurred_on (date, req), follow_up_on (date), done (bool), created_at |

- Tables are defined once, in `crm/tables.py`, on the shared metadata from `db.py`, with named constraints. Every schema change is an Alembic migration in `backend/migrations/`; autogenerate reads that metadata, and a test fails if the two drift apart. Migrations use batch mode so column changes work on SQLite, and plain SQLAlchemy operations so they carry over to Postgres when the app moves to Supabase.
- Money is stored in integer cents, sent to the frontend as cents and formatted there.
- Foreign keys are enforced (`PRAGMA foreign_keys=ON` on each connection). Check constraints cover status, stage, activity type, value, probability, and that an activity has a contact or a deal.
- `position` orders cards within a stage. Every move, stage change, new deal or delete rewrites positions for the affected column(s) as 0..n in one transaction.
- Expected revenue is computed (value x probability / 100), never stored, and rounded once, at display.
- Each request runs in one transaction.

### D4. API (JSON under `/api`)

- `GET /health`.
- `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}`. The list includes each organization's contact count, open deal count and open value. `GET` on one includes its contacts and deals. `GET /organizations/{id}/delete-impact` returns linked counts for the dialog. Same pattern for contacts and deals: a contact includes its organization and deals; a deal includes its organization, main contact and last activity date.
- `GET /contacts?status=lead`.
- `GET /contacts/{id}/timeline`, `GET /deals/{id}/timeline`.
- `GET /activities/{id}`, `POST /activities`, `PATCH/DELETE /activities/{id}`. `stage_change` is rejected on create, edit and delete.
- `POST /deals` takes an optional `today` (used when created Won or Lost); `PATCH /deals/{id}` takes an optional `today` (used if the stage changes). PATCH changes only the fields sent and refuses null for a required field.
- `POST /deals/{id}/move` with `{stage, index, today}`: applies R21 if the stage changed, then places the deal at `index` in that column. Returns the updated board.
- `GET /pipeline`: deals grouped by stage in position order, with column and board totals.
- `GET /dashboard?today=YYYY-MM-DD`: KPIs (including late and 12-month won and lost counts), monthly series, funnel, recent activity, follow-ups.
- Errors: 422 with `{detail, errors: {field: message}}` for validation; 404 for missing records; 400 for a host name other than `localhost` or `127.0.0.1`.

Search, sort and filter run in the browser (the data is small), so list endpoints return everything. After any change, the frontend reloads every view it has cached, since records link to each other.

# Spec: Deployment

Where the shared Accountable runs, and how it's set up. Which database the app uses is in [data.md](data.md) (C13); how it's protected is in [security.md](security.md).

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C20. **Free plans.** Accountable runs as one web service on Render's free plan, with its data and sign-in on Supabase's free plan. On Render's free plan, the service sleeps after 15 minutes with no visits, and the first visit after that waits about a minute while it starts. Supabase pauses a free project after a week with no use, and it's restored in Supabase's dashboard. Both are accepted for a small team.

## Requirements

### Render

- R48. `render.yaml` describes one web service on Render's free plan:
  - Its build installs the Python and Node dependencies and builds the frontend.
  - It starts the backend on Render's `PORT`, with `/api/health` as its health check.
  - It declares `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` with no values (`sync: false`), so they're entered in Render's dashboard. No setting's value is in the file or anywhere in the repo.

  The service answers over HTTPS at its onrender.com address.
- R49. One server serves the built frontend and the API from one origin. `/api/*` is the API. Any other path is a file from `frontend/dist`, or `index.html` when no such file exists, so a refresh on any of the app's pages loads it. On start, the server applies migrations before it takes requests (R3), so a new Supabase database gets its tables and the sample data.
- R50. `npm run build` followed by `npm start` runs the built app on this computer the way Render runs it, at `http://localhost:8000`, signed in against Supabase and using Supabase Postgres when `.env` has `DATABASE_URL`.

## Design

### D12. Supabase and Render setup

- **Supabase Auth.**
  - Email sign-in is on, and "Allow new users to sign up" is off.
  - People are added under Authentication, Users, with a password and "Auto confirm".
  - A person's display name is the `display_name` field of their user metadata (C15).
  - The publishable key comes from the project's API keys. Accountable checks tokens with the project's published signing keys, at `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`, so the project must use asymmetric JWT signing keys. New projects do by default; an older one switches under JWT Keys.
- **Database.**
  - `DATABASE_URL` is Supabase's session pooler connection string, because Render can't reach the IPv6-only address of a direct connection.
  - The backend takes the string as Supabase gives it (`postgresql://…`) and connects with psycopg.
  - It keeps a small connection pool, to stay inside the free plan's limits.
- **Steps.** `STATUS.md` gives the steps to set up Supabase and Render, from a new project to a first sign-in.

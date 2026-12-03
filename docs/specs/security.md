# Spec: Security

How the data is protected.

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Requirements

### Security

Accountable is on the public internet, so only people who are signed in can read or change anything:

- **Sign-in.** Every API route except `/api/health`, `/api/auth-config` and the test-mode routes (which exist only in test mode) needs a valid Supabase access token (R41), and takes the person from that token alone (R42). The pages and static files are served to anyone, because they hold no data.
- **Keys.** The browser holds only the publishable key, which Supabase makes public by design. Accountable has no Supabase secret key and needs none: it checks tokens with Supabase's public signing keys. The database URL and its password stay on the server.
- **Settings.** Locally, the settings are in `.env`, which git ignores and which is the only file where gitleaks allows a secret. On Render, they're in Render's dashboard. `render.yaml`, `.env.example` and the rest of the repo hold no values.
- **Supabase's Data API.** Supabase serves every table in the `public` schema through its Data API to anyone with the publishable key, and only row level security stands in the way. Every Accountable table, Alembic's own included, has row level security on and no policies, so that API can't read or change any of them. The backend connects as the database's owner, which row level security doesn't restrict. Sign-ups are off in Supabase (D12), so nobody can use the publishable key to make an account.
- **No CORS.** Neither the backend nor the Vite dev server sends CORS headers. The app's pages and `/api` share one origin: in development through Vite's proxy, and on Render because one server serves both (R49). So no other page, local or on the web, gets permission to read or change the data.
- **Host check.** The backend answers only requests addressed to `localhost`, `127.0.0.1` or, on Render, the service's own host name, which Render provides in `RENDER_EXTERNAL_HOSTNAME`. It refuses any other host name, which guards against DNS rebinding.
- **Test mode.** `/api/test/*` routes exist only when `ACCOUNTABLE_TEST=1`: the end-to-end tests use them to reset their database and to sign in (C18). The backend refuses to start with both `ACCOUNTABLE_TEST=1` and `DATABASE_URL` set, so test mode can never run against the shared data.
- **Tests.** Tests refuse to run against the real database file, never read `.env`, and never contact Supabase.
- **The session in the browser.** The session is kept in `localStorage`, where any script on the page could read it. Accountable loads no scripts from other hosts and never renders user text as HTML, which keeps it out of reach.

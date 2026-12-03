# Spec: Security

How the data is protected.

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Requirements

### Security

Accountable has no sign-in yet, so it protects the data by being reachable only from the user's own browser on this computer:

- Neither the backend nor the Vite dev server sends CORS headers. The app's pages and `/api` (through Vite's proxy) share one origin, so no other page, including other local pages, gets permission to read or change the data.
- The backend answers only requests addressed to `localhost` or `127.0.0.1` and refuses any other host name, against DNS rebinding.
- `POST /api/test/reseed`, which the end-to-end tests use to reset their database, exists only when `ACCOUNTABLE_TEST=1`.
- Tests refuse to run against the real database file.

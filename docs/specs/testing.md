# Spec: Testing

What the automated checks and tests cover.

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

`npm run check` runs every automated check, and `npm test` every test (D2). Passing tests are necessary but not enough: a change is also checked by a person in a real browser with the console open.

No check or test touches Supabase, needs the internet or reads `.env`, whether or not `.env` has the Supabase settings. So CI runs `check:quick` with no secrets. Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.

- **Type checks:** the generated API types match the backend, and the frontend and e2e code type-check.
- **pytest:**
  - Stage rules (probability, close date, contact to customer, timeline entry) and deals created Won or Lost.
  - Delete cascades and nulling; required-field validation and limits; move and reorder positions.
  - Dashboard figures against a small fixed dataset and a given `today`.
  - Seed mix and reset, including under a running app, and seed refusing to run when `DATABASE_URL` is set.
  - Migrations matching the table definitions, foreign keys and check constraints.
  - No CORS headers, and the host check, including Render's host name.
  - Token checks: a valid token; a missing, malformed, expired or wrongly signed one; the wrong audience or issuer; an unknown key id, which fetches the keys again.
  - Every API route refuses a request with no token apart from health and auth-config, found by walking the app's routes.
  - The person is taken from the token only, and `users` rows and names follow C15.
  - Who added and last changed each kind of record, and the changes that don't count (C17).
  - Search: part of a name, any case, accented letters, `%` and `_`, limits, order, and text that's too short.
  - The stand-in sign-in, and the backend refusing to start in test mode with `DATABASE_URL` set.
  - The Postgres migrations switching on row level security for every table, checked in the SQL Alembic writes for Postgres, with no database.
  - Serving the built frontend, with its fallback to `index.html`.
- **Vitest:**
  - Money and date formatting, the late-deal check, client-side search and sort helpers, form validation schemas, the activity form, the delete dialog's messages and optimistic board moves.
  - The theme choice: System following the device's setting, and its storage, including storage being unavailable.
  - The contrast of every dark mode text and background token pair against WCAG AA.
  - The sign-in screen and its messages; storing, refreshing and ending the session; signing out clearing the cache; initials.
  - The search box: typing, the keyboard, results, no matches and failure.
  - The user menu.
  - Page tests render the real routes signed in, against a fake API (`src/test/`), and cover each page's lists, search, sort, filters, forms, server messages, deletes, who added and changed a record, empty states and load failures.
  - Drag-and-drop is left to Playwright, since jsdom has no layout.
- **Playwright (installed Chrome):**
  - One spec per area: smoke, layout, organizations, contacts, deals, pipeline, activities, dashboard, persistence, security, theme, sign-in and search.
  - Each test starts from freshly seeded data with a pinned date, signs in as a test user through the stand-in sign-in (C18), and fails on any console error or any request to another host.
  - Sign-in spec:
    - signed out, every section shows the sign-in screen and every API route answers 401;
    - signing in opens the page that was asked for, and a wrong password shows its message;
    - signing out works, and a second tab follows;
    - an ended session returns to the sign-in screen;
    - records and activities show who added and changed them.
  - Search spec: it finds an organization, a contact and a deal by part of a name in any case, and opens each.
  - Theme spec:
    - each menu choice changes the mode on every section;
    - System follows the emulated device setting, also when it changes while the app is open;
    - the choice survives a reload and is applied before the app mounts;
    - overlays and charts follow the mode.
  - Light-mode spec: it compares the computed colors of every visible element with a recorded baseline (`e2e/light-baseline.json`), so light mode can't drift. It covers each section, a record page of each kind, a side panel, a dialog, a toast, the sign-in screen, search results and the user menu. The baseline is recorded again once in this change, for the top bar.
  - Security spec: Vite gives another local origin no CORS permission.

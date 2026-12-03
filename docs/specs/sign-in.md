# Spec: Sign-in and people

Who can use Accountable, how they sign in, and how each record shows who added it and who last changed it. The user menu, which holds signing out, is in [top-bar.md](top-bar.md). How the data is protected is in [security.md](security.md).

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C14. **People live in Supabase Auth.** Accounts, passwords and sessions belong to Supabase Auth; Accountable stores no passwords. People sign in with an email and password, and with nothing else. There's no sign-up page, and sign-ups are switched off in Supabase (D12), so the only way in is to be added in Supabase's dashboard. Everyone who is signed in can do everything: there are no roles.
- C15. **A person's name.** A person's name is `display_name` from their user metadata in Supabase, set in Supabase's dashboard. If they have none, it's the part of their email before the @. Their initials are the first letters of the first and last words of the name, with spaces, dots, hyphens and underscores separating words, so `jody.baty@example.com` gives JB. A one-word name gives one letter. A `users` table keeps each person's Supabase id, email and name, so their name still shows on records after they are removed from Supabase. The backend adds the row the first time it sees a person's token, and updates it when a newer token carries a different email or name. That happens when they sign in again or their session is refreshed.
- C16. **The Sample data user.** A built-in user named "Sample data", with a fixed id and no email, added every sample record. Records that existed before sign-in was added are credited to it too. Nobody can sign in as it.
- C17. **Added by and last changed by.** Each organization, contact, deal and activity records who added it and when, and who last changed it and when. A change counts when someone saves the record itself: an edit, a stage change, or dragging its card. When another card's move shifts a deal's position, or a link is cleared because the linked record was deleted, neither who nor when changes. A stage-change entry is added by the person who moved the deal.
- C18. **Signing in without Supabase in tests.** With `ACCOUNTABLE_TEST=1`, the backend also stands in for Supabase Auth. Under `/api/test/auth` it answers the same requests the app makes to Supabase: sign-in, refresh, sign-out and the signing keys. It does this for a few test users whose test passwords are written in the tests, and it signs their tokens with a key it makes when it starts. `GET /api/auth-config` then points the frontend at this stand-in on the app's own origin. So the end-to-end tests and ui-check run the real sign-in code with no real password, no internet and no Supabase. Unit tests make their tokens with a test key of their own.

## Requirements

### Signing in

- R38. Signed out, every page shows the sign-in screen instead of the app, keeping the address that was asked for; after signing in, that page opens. The screen has the wordmark, Email and Password fields, a "Sign in" button, and the line "No account? Ask whoever runs Accountable to add you." There's no sign-up, password reset or other way in. "Sign in" stays disabled until both fields are filled, and reads "Signing in…" while it waits. Messages:
  - Wrong email or password: "Email or password is wrong."
  - Supabase can't be reached: "Couldn't reach the sign-in service. Check your connection and try again."
  - The Supabase settings are missing: "Sign-in isn't set up. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to .env, then restart."
- R39. The session is kept in the browser, so a reload or restart stays signed in until the person signs out or the session ends. The frontend refreshes the access token before it expires and sends it with every API request. If a refresh fails or the API answers 401, the sign-in screen shows "Your session has ended. Sign in again.", and signing in returns to the same page.
- R40. "Sign out" in the user menu (R47) ends the session with Supabase, forgets it in the browser, drops every cached view and shows the sign-in screen. Other open tabs of the app sign out too.

### Every request is checked

- R41. Every API route except `GET /api/health`, `GET /api/auth-config` and the test-mode routes under `/api/test` (C18) needs an `Authorization: Bearer <access token>` header. A token that is missing, malformed, expired or wrongly signed gets 401 with `{"detail": "Sign in to continue."}`. A token is valid when one of the project's published Supabase signing keys signed it, it hasn't expired, its audience is `authenticated`, and its issuer is the Auth service at `SUPABASE_URL`.
- R42. The person making a request is taken only from the token's subject. Nothing else in a request (body, query or other header) names a person, and no request can set who added or changed a record, or when.

### Who added it

- R43. The About panel on every record page ends with "Added by {name} on {date}" and, once anyone has changed the record, "Last changed by {name} on {date}". Each timeline entry and each entry in the dashboard's recent activity shows who added it.

## Design

### D10. Sign-in screen and session

- **Sign-in screen.** It has no sidebar or top bar. In the middle of the page background sits a panel 400px wide: white in light mode, black in dark mode, 12px radius, no outline. It holds the "Accountable" wordmark as in the sidebar, in Midnight ink (Sea Mist in dark mode), the heading "Sign in", the two fields, a full-width Sea Green primary button with Midnight text, and the "No account?" line in muted text. A message shows above the button in Raspberry ink with an alert icon, and screen readers announce it. The screen follows the theme (R36).
- **Talking to Supabase.** The frontend calls Supabase Auth's REST endpoints with `fetch` and the publishable key, to sign in with a password, refresh the session and sign out. It uses no Supabase client library. It gets `SUPABASE_URL` and the publishable key from `GET /api/auth-config`, so the built frontend holds no settings of its own.
- **Session.** The access token, refresh token and expiry time are kept under one `localStorage` key: an exception to R4 (D3). Tabs keep each other up to date through the storage event.
- **Who lines.** "Added by" and "Last changed by" are in muted text, with dates as `3 Dec 2026`. A timeline entry shows the name after its date, in the same muted text.

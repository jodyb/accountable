# Spec: Testing

What the automated checks and tests cover.

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

`npm run check` runs every automated check, and `npm test` every test (D2). Passing tests are necessary but not enough: a change is also checked by a person in a real browser with the console open.

- **Type checks:** the generated API types match the backend, and the frontend and e2e code type-check.
- **pytest:** stage rules (probability, close date, contact to customer, timeline entry), deals created Won or Lost, delete cascades and nulling, required-field validation and limits, move/reorder positions, dashboard figures against a small fixed dataset and a given `today`, seed mix and reset (including under a running app), migrations matching the table definitions, foreign keys and check constraints, no CORS headers and the host check.
- **Vitest:** money and date formatting, late-deal check, client-side search and sort helpers, form validation schemas, the activity form, the delete dialog's messages, optimistic board moves, the mode switch and its storage (including storage being unavailable), and the contrast of every dark mode text and background token pair against WCAG AA. Page tests render the real routes against a fake API (`src/test/`) and cover each page's lists, search, sort, filters, forms, server messages, deletes, empty states and load failures. Drag-and-drop is left to Playwright, since jsdom has no layout.
- **Playwright (installed Chrome):** one spec per area (smoke, layout, organizations, contacts, deals, pipeline, activities, dashboard, persistence, security, theme). The theme spec checks that the switch changes the mode on every section, that the choice survives a reload and is applied before the app mounts, and that overlays and charts follow it. A light-mode spec compares the computed colors of every visible element on each section, a record page of each kind, a side panel, a dialog and a toast with a recorded baseline (`e2e/light-baseline.json`), so light mode can't drift. Each test starts from freshly seeded data with a pinned date and fails on any console error or request to another host. The security spec checks that Vite gives another local origin no CORS permission.

# Plan: dark mode

Builds the change described in `intent.md`, to the spec as updated for it: C11, R4, R6, R35 to R37, D6, D7 and Testing in `docs/spec.md`.

## Files that change

### Frontend

- `frontend/index.html`: a small inline script in `<head>` reads the saved mode from `localStorage` and sets `data-theme` on `<html>` before the page first paints (R36). It falls back to light if storage throws.
- `frontend/src/theme/tokens.css`: two kinds of token.
  - Role tokens, which components use: `--ink`, `--on-bright` (text on Sea Green, Marigold and Coral), `--on-strong` (text on Cerulean and Raspberry), `--strong-cerulean` and `--strong-raspberry` (fills behind `--on-strong`), `--sidebar` and `--sidebar-ink`, and `--mix-base` (what tints mix toward).
  - The palette, which only `tokens.css` uses.

  In light mode every role token resolves to the color used today. A `[data-theme="dark"]` block redefines the surfaces, inks, washes, shadows, scrim and role tokens, and sets `color-scheme: dark`, so native date pickers and scrollbars follow. The comment that says "Light only for now" goes.

- `frontend/src/theme/styles.css`: wherever a palette token stands in for a role, it is replaced with the role token. Examples: `--midnight` used as page ink, `--white` used as a panel or as text on a fill. This covers 17 uses of `--midnight` and 7 of `--white`. The file also gains the styles for the mode switch. It gets no dark-only rules: dark mode lives entirely in `tokens.css`.
- `frontend/src/theme/mode.ts` (new): reads, saves and applies the mode, and exports the storage key and a `useMode` hook. Every storage call is guarded, so a missing or blocked `localStorage` falls back to light (R36).
- `frontend/src/app/ModeSwitch.tsx` (new): a native `<button role="switch" aria-checked>` labelled "Dark mode". It needs no new dependency, since Radix's switch would be a new package.
- `frontend/src/app/Sidebar.tsx`: places `ModeSwitch` under the nav, above the workspace footer (R35).
- `frontend/src/ui/Badge.tsx`, `frontend/src/features/deals/stages.ts`, `frontend/src/features/deals/StageTrack.tsx`, `frontend/src/features/dashboard/Charts.tsx`: these use role tokens instead of `--white` and `--midnight`.
  - Lead badge, New and Lost stages: `--strong-*` fill with `--on-strong` text.
  - Stage tracker: mixes toward `--mix-base`, not `--white`.
  - Line chart: the active dot's ring uses `--panel`, which already follows the mode.

### Tests

- `frontend/src/theme/mode.test.ts` (new): unit tests for `mode.ts`.
- `frontend/src/app/ModeSwitch.test.tsx` (new): renders the switch in the sidebar through `renderApp`.
- `frontend/src/theme/contrast.test.ts` (new): reads `tokens.css`, resolves both modes, and checks a declared list of text and background pairs against WCAG AA in dark mode.
- `frontend/src/features/deals/deals.test.ts`: the expected token names change from `--cerulean` and `--raspberry` to `--strong-*`.
- `e2e/theme.spec.ts` (new): the theme spec from the spec's Testing section.
- `e2e/light-unchanged.spec.ts` and `e2e/light-baseline.json` (new): guard that light mode is unchanged (see Proof).
- `e2e/capture.spec.ts` (new): writes the four screenshots. It is skipped unless `CAPTURE=1`, so `npm test` never rewrites them.

### Docs

- `docs/changes/dark-mode/`: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`.
- `docs/STATUS.md`: dark mode is done, and how to retake the screenshots.
- `docs/spec.md`: already updated for this change. It gets a final read once the work is built, in case anything the plan decided differently needs to match.

## Order of work

Each phase ends with `npm run check:quick` passing. Phases 0 and 4 also run the full `npm run check`.

### Phase 0: freeze light mode

1. Write `e2e/light-unchanged.spec.ts` in record mode. It visits each section and one record page of each kind, opens a side panel, a delete dialog and a toast, and saves the computed colors of every visible element to `e2e/light-baseline.json`. The colors recorded are `color`, `background-color`, `border-color`, `outline-color`, `box-shadow`, and SVG `fill` and `stroke`.
2. Record the baseline on today's code and commit it before anything else changes.

### Phase 1: role tokens, with no visual change

1. Add the role tokens to `tokens.css`, set to today's light values.
2. Move `styles.css` and the four components onto role tokens.
3. Prove it: `light-unchanged` passes against the Phase 0 baseline and the existing tests pass. Nothing looks different yet.

### Phase 2: the dark palette

1. Add the `[data-theme="dark"]` block. Surfaces and inks come from the brand skill: page `#04232E`, black panels and cards, Sea Mist ink. The lightened text colors, the deeper fills, the washes and the muted ink are chosen to pass the contrast test.
2. Write `contrast.test.ts` first, so each value is picked against it.
3. Check it by hand: set `data-theme="dark"` in dev tools on each section, with the console open.

### Phase 3: the switch and remembering it

1. Add `mode.ts` with its tests, then `ModeSwitch` and its place in the sidebar.
2. Add the inline script to `index.html`, using the same storage key as `mode.ts`.
3. Write `e2e/theme.spec.ts`.

### Phase 4: proof and docs

1. Run the full `npm run check`.
2. Take the screenshots with `CAPTURE=1`.
3. Check every section in both modes in a real browser with the console open, as the spec's Testing section asks.
4. Update `STATUS.md`, and reread `spec.md` against what was built.

## Risks

- **Light mode drifts during the token refactor.** Phase 1 touches about 30 color uses, and any one could change a light color. The computed-color baseline from Phase 0 catches that. Pixel screenshots wouldn't work here: CI runs on Ubuntu and development on macOS, and fonts render differently on each.
- **The light flash on load.** A module script runs after the first paint, so only the inline `<head>` script avoids it. That script duplicates the storage key, so the e2e test sets the mode, reloads, and checks `data-theme` before React mounts.
- **Black panels on a darker teal page** (from the brand) have no shadow to lift them, and may read as holes in the page. Phase 2's manual check and the screenshots are where this gets judged. If it looks wrong, the fix is a brand question for you, not a code change.
- **Recharts reads colors from SVG attributes.** `var()` already works there in light mode, and switching the attribute on `<html>` recolors the charts without a re-render. If any chart color is computed in JavaScript instead, it won't follow the mode. The e2e test checks a chart's grid and bars after toggling.
- **The contrast test is only as good as its list of pairs.** A color pair used in CSS but missing from the list goes unchecked. To reduce that, the list is grouped by role token, not by component, and the manual dark-mode check covers the rest.
- **Storage can be unavailable.** It's blocked in some private windows. Every read and write is wrapped, and a unit test covers a throwing `localStorage`.
- **No new dependencies.** The switch is a native button, and the contrast math is about 15 lines in the test. Nothing here needs a library.

## Proof

### Unit tests (Vitest)

- `mode.test.ts`:
  - The default is light when nothing is stored.
  - A stored `dark` is read back.
  - An unknown stored value falls back to light.
  - Saving writes the key.
  - Applying sets `data-theme` on `<html>`.
  - A `localStorage` that throws on read or write still leaves the app in light and doesn't crash.
- `ModeSwitch.test.tsx`:
  - The switch is in the sidebar on every route, labelled "Dark mode", with `aria-checked="false"` at first.
  - Clicking it sets `aria-checked="true"`, sets `data-theme="dark"` and saves the choice.
  - Clicking again turns it back.
  - It can be operated with Space and Enter.
- `contrast.test.ts`, run on dark values:
  - Every text-on-surface and text-on-fill pair meets 4.5:1.
  - Large text, icons, focus rings, field edges, and chart lines and bars against the panel meet 3:1.
- `deals.test.ts`: the stage colors use the role tokens.
- Coverage stays at or above 80% on every measure.

### End-to-end tests (Playwright)

- `theme.spec.ts`:
  - The app opens in light mode with nothing stored.
  - Turning the switch on sets dark mode on every section (Dashboard, Organizations, Contacts, Deals, Pipeline), with the page background `#04232E` and panels black.
  - The choice survives a reload, and `data-theme` is already `dark` before the app mounts, so there's no flash.
  - Turning the switch off returns to light, and that is remembered too.
  - In dark mode, a side panel, a delete dialog, a toast and a chart tooltip all use dark surfaces.
  - The test fails on any console error, as every spec does.
- `light-unchanged.spec.ts`: every recorded element's computed colors match `light-baseline.json`, apart from the new switch.
- All existing specs pass unchanged, in light mode.

### By hand

- The four screenshots saved in `docs/changes/dark-mode/` (success criterion 3).
- Every section checked in both modes in Chrome with the console open.

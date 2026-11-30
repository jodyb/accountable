# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section. The toggle sits at the bottom of the sidebar, under the five sections.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- The choice is a display preference, so it is saved in the browser (localStorage), not through the API. spec.md records this as an exception to R4.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md: WCAG AA, 4.5:1 for normal text and 3:1 for large text and UI parts such as icons and borders. spec.md gains this rule for dark mode. Light mode keeps its colors, and spec.md records where they fall short of AA as a gap for a later change.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.

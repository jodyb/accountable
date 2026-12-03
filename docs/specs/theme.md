# Spec: Light and dark mode

The mode switch and how the app follows it. The dark mode colors are in [look.md](look.md) (D6).

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C11. **Light and dark mode.** Colors are CSS variables in `tokens.css`. The light values sit on `:root`; dark mode redefines the same variables under `[data-theme="dark"]` on the `html` element, so no component names a mode or holds a color of its own. Light is the default. The choice is a display preference, not business data, so it is kept in the browser's `localStorage`: the one exception to R4. The device's own dark mode setting is ignored.

## Requirements

### Light and dark mode

- R35. A switch labelled "Dark mode" sits at the bottom of the sidebar, under the five sections, so it is on every page. Turning it on or off changes the mode at once, with no reload.
- R36. The choice is kept in the browser (C11) and applied before the page first paints, so a reload or restart opens in the last mode chosen, with no flash of the other one. With nothing stored, or no browser storage available, the app opens in light mode.
- R37. Everything follows the mode: the sidebar, every page, tables, forms, side panels, dialogs, toasts, the pipeline board and its cards, the stage tracker, the funnel, and the charts with their lines, bars, grid lines, axis labels and tooltips. Light mode looks exactly as it did before dark mode was added, apart from the switch.

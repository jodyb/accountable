# Spec: Light and dark mode

The theme choice, light, dark or system, and how the app follows it. The choice is made in the user menu ([top-bar.md](top-bar.md)). The dark mode colors are in [look.md](look.md) (D6).

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C11. **Light and dark mode.** Colors are CSS variables in `tokens.css`. The light values sit on `:root`; dark mode redefines the same variables under `[data-theme="dark"]` on the `html` element, so no component names a mode or holds a color of its own. The choice is Light, Dark or System. System follows the device's setting (`prefers-color-scheme`), and changes with it while the app is open. System is the default. `data-theme` is always set to `light` or `dark`, so the CSS has only those two cases. The choice is a display preference, not business data, so it is kept in the browser's `localStorage`: an exception to R4, as is the sign-in session (R39).

## Requirements

### Light and dark mode

- R35. The theme is chosen in the user menu (R47): Light, Dark or System. A choice changes the mode at once, with no reload. The sidebar no longer has a dark mode switch.
- R36. The choice is kept in the browser (C11) and applied before the page first paints, on the sign-in screen too, so a reload or restart opens in the last mode chosen, with no flash of the other one. With nothing stored, or no browser storage available, the app follows System. With System, when the device's setting changes while the app is open, the app follows at once.
- R37. Everything follows the mode: the sign-in screen, the sidebar, the top bar, the search results and the user menu, every page, tables, forms, side panels, dialogs, toasts, the pipeline board and its cards, the stage tracker, the funnel, and the charts with their lines, bars, grid lines, axis labels and tooltips. Light mode looks exactly as it did before dark mode was added, apart from the top bar, which takes the place of the old switch.

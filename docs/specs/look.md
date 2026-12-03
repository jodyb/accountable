# Spec: Look and tone

Layout, type, color, money and dates on screen, and the wording of labels and messages.

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C1. **Offline fonts.** The brand fonts are self-hosted through `@fontsource` packages, bundled by Vite, so pages never fetch fonts from another host.

## Requirements

### General

- R5. Money is shown as US dollars with the currency, e.g. `$48,500 USD` in tables and `$1.2M USD` in compact chart labels. Numbers use JetBrains Mono.
- R6. The theme follows the device's setting by default, with light and dark modes to choose from (R35 to R37). Laid out for screens 1280px wide and up, with no sideways scrolling at that width.
- R7. No errors in the browser console during normal use, and no requests to hosts other than the app's own, apart from sign-in, session refresh and sign-out requests to Supabase Auth (R38 to R40).

## Design

### D6. Visual layout and color

The look is direction **A (Ledger)** in `docs/mockups/`. The `a-*.html` files and their screenshots are the visual reference for every screen in light mode. Directions B and C are kept for reference only. Where this spec states a rule, the spec wins; on look, the mockup wins. The mockups have no dark versions, so dark mode follows the rules below and the brand skill.

- **Layout.** Left sidebar (Midnight `#073B4C` background, Sea Mist text) with the wordmark "Accountable" and the five sections; active item marked with a Sea Green pill. Content area on page background `#F0F4F5`, under a top bar with the search box and user menu (D11). Signed out, the sign-in screen (D10) takes the place of the whole layout. White panels, 12px radius, no borders, a soft shadow for lift. No one-edge borders or top rule lines.
- **Type.** Instrument Sans for everything; page titles 28px semibold. Instrument Serif italic for the one-line summary on the dashboard. JetBrains Mono for money, percentages, dates in tables and IDs.
- **Color use.** Primary buttons Sea Green with Midnight text. Links and info badges Cerulean. Late and overdue Raspberry with white text. Brand colors used as text on white are darkened (the `-ink` tokens) to meet contrast. Colors come only from the CSS variables in `tokens.css`.
- **Dark mode.** Page background `#04232E`, black panels and cards, Sea Mist `#CDD8DB` ink, and a dimmer Sea Mist for muted text, as the brand sets out. The sidebar and toasts stay Midnight in both modes. Panels keep their radius and have no outline; shadows don't show on a dark page, so panels stand apart from the page by their color. Side panels, dialogs and chart tooltips sit on a slightly lighter surface than the black panels, so they keep their edge where they overlap one. Form fields get a thin edge, since their fill is close to black. Brand colors keep their hues: used as text, they are lightened to meet contrast on black; on filled badges, chips and buttons, the text color or a deeper shade of the fill is chosen to meet contrast. Washes, row hover, the board and grid lines become dark tints of the same hues. Primary buttons stay Sea Green with Midnight text. This month's bar on the deals won chart is less see-through than in light mode, so it still meets 3:1 on black. The dialog scrim darkens the page instead of tinting it.
- **Contrast.** Dark mode meets WCAG AA: 4.5:1 for normal text, and 3:1 for large text (24px, or 18.66px bold) and for UI parts such as icons, focus rings, form field edges and chart lines and bars against their background. Light mode keeps the colors it has today. A few of them fall short of AA: white text on Cerulean and Raspberry fills (Lead badge, New and Lost stage chips, Late tag, Delete button) and Cerulean link text on white. That is a known gap, left for a later change, because this change keeps light mode as it is.
- **Status badges.** Lead Cerulean, Qualified Marigold, Customer Sea Green.
- **Stage colors.** As in C4. Used on pipeline column headers, card stage chips, funnel bars, the deal page's stage tracker and table stage badges.

### D9. Tone and messages

Short labels ("New deal", "Log activity", "Mark done"), no exclamation marks, plain messages ("Deal moved to Won. Close date set to 24 Nov 2026.", "Couldn't move {deal}. It has been put back.").

# Spec: Dashboard

The landing page: KPIs, charts, the funnel, recent activity and follow-ups.

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C5. **The funnel.** The bar for a stage is the total value of deals currently at that stage or any later open stage, plus Won. Lost is excluded. Bars only narrow.

## Requirements

### Dashboard

- R27. KPI tiles: open pipeline value (with the number of open deals), expected revenue, won this month (value and count), win rate over 12 months (won / (won + lost), "None yet" with no closed deals).
- R28. Line chart: revenue won per month, last 12 months including the current one, empty months as zero.
- R29. Bar chart: deals won per month, same 12 months.
- R30. Funnel of value by stage (C5), with deal count and value per stage, in stage colors.
- R31. Recent activity: latest 10 activities across all records, including stage changes, each showing who added it (R43) and linking to its deal or contact.
- R32. Follow-ups: overdue first (Raspberry), then upcoming by date, each with a done checkbox and a link to its record.
- R33. Figures are computed by the backend from live data, so they match the tables and reflect changes on the next load.
- The header shows today's date, a one-line summary (open deals and their value, follow-ups overdue), and "Log activity" and "New deal" buttons.

## Design

### D7. Dashboard and pipeline visuals

The pipeline part of D7 is in [pipeline.md](pipeline.md).

- **Dashboard.** Row of four KPI tiles; then line chart (revenue won, Sea Green line with a light area fill) and bar chart (deals won, Cerulean bars, current month lighter) side by side; then the funnel full width as horizontal bars in stage colors, with deal count and value per stage; then recent activity and follow-ups side by side, overdue follow-ups first in Raspberry. Charts and funnel have tooltips with full currency values. Gradients only in the line chart's area fill. Charts take every color, including grid lines, axis labels and tooltips, from the CSS variables, so they follow the mode.

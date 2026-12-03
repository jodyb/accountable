# Spec: Pipeline

The board of deals by stage. Stage rules are in [deals.md](deals.md).

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Requirements

### Pipeline

- R23. Six columns in stage order. Each card shows name, organization, value, close date, probability, and a Late tag when late. A search box filters the cards by deal, organization or contact name; dragging is off while searching.
- R24. Drag a card to another column to change stage (R21 applies) or within a column to reorder. The drop position is kept and survives refresh.
- R25. The board header shows open total value and open expected revenue (New to Negotiation). Each column header shows its count, total value and expected revenue. Figures update immediately on drop (optimistic update, rolled back with a message if the save fails).
- R26. Each column has a "+" button that opens the deal form with that stage set; the new card goes to the top of the column. A "New deal" button above the board adds at New.

## Design

### D7. Dashboard and pipeline visuals

The dashboard part of D7 is in [dashboard.md](dashboard.md).

- **Pipeline.** Six equal columns on a pale grey board (a dark tint in dark mode). Each column has a panel-colored header with a stage-color swatch, the count, total value and expected revenue. Cards are white in light mode and black in dark mode. Late cards get a Raspberry close date and a Late tag. Won and Lost cards are slightly muted. Board totals sit top right.
- **Dragging.** A dragged card tilts and lifts. Other cards stay in place while dragging: in the card's own column a gap opens where it will land; in another column a Sea Green line marks the drop spot, and the card's old place fades.

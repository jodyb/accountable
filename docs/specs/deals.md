# Spec: Deals and stages

Stages, probability, close dates and late deals. The deals table and deal page are in [records.md](records.md); the board is in [pipeline.md](pipeline.md).

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C4. **Stage colors.** New Cerulean, Qualified Marigold, Proposal Coral, Negotiation a lighter tint of Sea Green, Won Sea Green, Lost Raspberry, so Won and Lost carry their natural meaning. This knowingly bends the brand's series ordering rule.
- C7. **Leaving Won or Lost.** The close date stays as it was (the user can edit it) and the contact stays a customer; nothing is reverted.
- C10. **Hand-set probability.** Any stage change overwrites probability with the stage default; editing probability without changing stage keeps it. No extra field.

## Requirements

### Late deals

- R12. A deal not Won or Lost with a close date before today is late: its close date shows in Raspberry with a "Late" tag, in tables and on pipeline cards.

### Deals and stages

- R20. Stages and default probabilities: New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0.
- R21. On any stage change (from the board or the edit form): probability becomes the new stage's default, even if another was sent; a stage change entry is written; moving to Won or Lost sets the close date to today; moving to Won sets the main contact's status to Customer. A stage change from the edit form puts the deal at the top of its new column.
- R22. A new deal defaults to stage New and that stage's probability, unless created from a pipeline column, which sets that stage. A given probability is kept. A new deal goes to the top of its column. A deal created already Won or Lost is closed: its close date is today unless one is given, and Won makes its main contact a customer. No stage-change entry is written, because the stage didn't change.

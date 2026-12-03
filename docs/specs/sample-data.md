# Spec: Sample data

What the seed loads. The `seed` script is in [platform.md](platform.md) (D2).

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C9. **Sample data stays current.** The seed generates dates relative to the day it runs, from a fixed random seed, so content is the same every reset.

## Requirements

### Sample data

- R34. About 15 organizations across at least 6 industries; 40 contacts covering all three statuses; 40 deals covering all six stages, with Won and Lost spread over the past 12 months, open deals closing in the coming months, and 3 to 5 late; about 100 activities across all user types, with at least 3 follow-ups overdue and 3 due in the next week. Realistic names and descriptions, no placeholder text. The Sample data user (C16) added every sample record and activity, and none has been changed since. A new Supabase database gets the sample data on its first start (R3); `npm run seed` never touches it.

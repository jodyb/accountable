# Spec: Activities, timelines and follow-ups

Logging activities, the timelines on contact and deal pages, follow-ups and stage-change entries.

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C3. **Stage-change entries.** A fourth, system-only activity type, `stage_change`, records stage moves in the timeline. Users can't create, edit, pick or delete it; it goes when its deal is deleted, or when the contact it is linked to is deleted. It has no follow-up.
- C6. **What an activity relates to.** An activity has an optional contact and an optional deal, and at least one is required. Logging from a deal pre-fills the deal and its main contact, so it shows on both timelines. A contact's timeline shows activities linked to the contact directly or through any deal where they are the main contact.

## Requirements

### Timelines

- R16. Timelines list activities newest first by date, with type icon, description, date, who added it (R43), the linked deal (on a contact page) or contact (on a deal page), and follow-up state (upcoming, overdue or done). Each entry except stage changes has Edit and Delete. A "Log activity" button opens the activity form.

### Activities and follow-ups

- R17. Activity form: type (note, call, email), contact and/or deal, description, date (defaults to today), optional follow-up date, and a "Follow-up done" checkbox that is only available with a follow-up date. Picking a deal fills in its main contact when no contact is chosen yet. An activity saved without a follow-up date is saved as not done, so a follow-up added later starts open.
- R18. An activity with a follow-up date and not done is a follow-up task. On the dashboard it is overdue if the date is before today, otherwise upcoming. Ticking it done removes it from the dashboard.
- R19. A stage change writes a `stage_change` activity on the deal (and its main contact at that moment), description "Moved from {old} to {new}", date today, added by the person who changed the stage (C17).

# Spec: Organizations, contacts and deals: tables, forms and record pages

The tables, side panel forms, delete dialogs and record pages shared by the three kinds of record. Rules only deals follow are in [deals.md](deals.md); timelines are in [activities.md](activities.md); who added and changed a record is in [sign-in.md](sign-in.md). The top bar's search across all three is in [top-bar.md](top-bar.md).

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Requirements

### Tables (Organizations, Contacts, Deals)

- R8. Each table has a search box (matches any visible text column, case-insensitive), sortable columns (click a heading: ascending, descending, off), a "New" button, and Edit and Delete on each row. Clicking a row opens the record's page. Columns:
  - Organizations: name, industry, website, contacts, open deals, open value. Sorted by name.
  - Contacts: name, job title, organization, phone, status. Sorted by name.
  - Deals: name, organization, main contact, stage, value, probability, expected revenue, close date. Sorted by close date.
- R9. Add and Edit use a side panel form. Required fields are marked; Save stays disabled and the field shows a message until they are filled. Errors from the server show against their fields.
- R10. Delete opens a confirmation dialog naming the record and stating the effect on linked records:
  - Organization: "Its N contacts and M deals will be kept, with no organization."
  - Contact: "Its N activities will be deleted. Its M deals will be kept, with no main contact."
  - Deal: "Its N activities will be deleted."
- R11. Contacts table has a status filter: All, Lead, Qualified, Customer.

### Record pages

- R13. Organization page: details, its contacts table, its deals table, and Edit/Delete.
- R14. Contact page: details, a link to the organization, their deals, and a timeline.
- R15. Deal page: a stage tracker across the top, details (with organization and main contact links and the date of the last activity), and a timeline.
- On every record page, the details end with who added the record and who last changed it (R43).

## Design

### D8. Tables, record pages, forms and dialogs

- **Tables.** Sortable column headings with an arrow, initials avatars, sticky header, row hover in a light tint of the page background, Edit and Delete as icon buttons at row end. Empty states say what to do: "No deals yet. Add one with New deal."
- **Record pages.** An About panel on the left, ending with who added and last changed the record (D10), and linked records and the timeline on the right; a stage tracker across the top of the deal page.
- **Forms and dialogs.** Add and Edit open a side panel from the right; Delete opens a centred dialog with a Raspberry button, as in `a-contact-new` and `a-organization-delete`.

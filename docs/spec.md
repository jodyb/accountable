# Spec: Accountable

This is the description of Accountable as it stands today: what it is for, how it behaves and how it is built. It is the authority on the product. Code that this spec doesn't describe is a gap to close, either in the code or here.

This file is the summary of the whole product. The detail lives in one file per area in `docs/specs/`, listed in the index below. Together they are the spec.

The stack is in `docs/TECH_STACK.md`, the look follows the brand skill (`.claude/skills/brand`) and how to run it is in `docs/STATUS.md`. A change to the product starts as its own intent and plan in `docs/changes/<branch name>/`, and updates this spec as part of that change.

## The product

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM that a small sales team shares on the web: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance. Revenue and deals won month by month over the last 12 months, the open pipeline and its expected revenue, a sales funnel, recent activity, and follow-ups that are coming up or overdue.
- **Organizations**: the companies we do business with, each with its contacts and deals.
- **Contacts**: the people we deal with, leads, qualified contacts and customers, filterable by status, each with their organization, deals and a timeline.
- **Deals**: the potential sales, with stage, value and close date, each with its details and timeline. A deal still open after its close date stands out.
- **Pipeline**: the deals as cards on a board, one column per stage, Won and Lost included, so a deal is moved or closed by dragging it.

Everyone signs in first. A top bar over every page has a search box that finds any organization, contact or deal, and a menu under your initials with the theme and signing out.

### Four kinds of record

- **Organization**: a company. Name, website, industry and notes. It has many contacts and many deals.
- **Contact**: a person. Name, email, phone, job title, organization, and a status: lead, qualified or customer. A lead is a contact with the lead status; there's no separate list of leads.
- **Deal**: a potential sale. Name, organization, main contact, stage (New, Qualified, Proposal, Negotiation, Won or Lost), value in US dollars, probability of close, and expected or actual close date.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact and/or deal it relates to, a description, the date it happened, and optionally a follow-up date and whether that follow-up is done. The system also writes stage-change entries (C3).

Each record and activity shows who added it and who last changed it.

### Users

A small sales team sharing one Accountable on the web, every day. Everyone signs in with an email and password, and works on the same organizations, contacts and deals. Everyone can do everything; there are no roles. Whoever runs Accountable adds people in Supabase's dashboard.

### Constraints

- Runs on the web as one service on Render's free plan, at its onrender.com address, with its data and sign-in on Supabase. It needs an internet connection, for Supabase.
- On a developer's computer, one documented command runs it on Mac, Linux and Windows, on a local SQLite file. The automated tests need no internet and never touch Supabase.
- Every change is kept: it's still there after a browser refresh and after a restart.
- One documented command resets the local data to the sample data. The shared data on Supabase starts with the sample data, and no command resets it.
- Light, dark or the device's own setting, chosen from the menu; the device's setting is the default. Laid out for a laptop or desktop screen.

### Not in the product yet

Roles and permissions; sign-up, password reset, or signing in with Google or a magic link; a history of changes beyond who added a record and who last changed it; assigning records or follow-ups to people; a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Index

The detail is numbered across the whole spec: decisions C1 to C20 settle questions the product description leaves open, requirements R1 to R50 say how it behaves, and design D1 to D12 says how it is built and how it looks. Each area file holds its own decisions first, then its requirements and design.

| Area | What it covers | IDs |
|---|---|---|
| [Running and building](specs/platform.md) | Setup, starting the app, which database and migrations on start, repo layout, scripts, libraries | C2, C12, R1 to R3, D1, D2, D5 |
| [Data and API](specs/data.md) | Saving changes, "today" and time zones, SQLite and Postgres, required fields and limits, the data model, the API | C8, C13, R4, D3, D4 |
| [Sign-in and people](specs/sign-in.md) | Supabase Auth, the sign-in screen, sessions, token checks, names, who added and last changed each record, the stand-in sign-in for tests | C14 to C18, R38 to R43, D10 |
| [Security](specs/security.md) | How the data is protected | |
| [Deployment](specs/deploy.md) | Render, Supabase setup, serving the built app, running it locally as Render does | C20, R48 to R50, D12 |
| [Look and tone](specs/look.md) | Offline fonts, money format, screen width, console and network rules, layout, type, color, contrast, labels and messages | C1, R5 to R7, D6, D9 |
| [Top bar, search and user menu](specs/top-bar.md) | The top bar, searching across organizations, contacts and deals, the menu under your initials | C19, R44 to R47, D11 |
| [Light and dark mode](specs/theme.md) | Light, dark or system, its storage, what follows the mode | C11, R35 to R37 |
| [Tables, forms and record pages](specs/records.md) | The organization, contact and deal tables, side panel forms, delete dialogs, record pages | R8 to R11, R13 to R15, D8 |
| [Deals and stages](specs/deals.md) | Late deals, stages and probabilities, stage changes, closing, stage colors | C4, C7, C10, R12, R20 to R22 |
| [Activities, timelines and follow-ups](specs/activities.md) | Timelines, the activity form, follow-ups, stage-change entries | C3, C6, R16 to R19 |
| [Pipeline](specs/pipeline.md) | The board, dragging, column and board totals | R23 to R26, D7 (pipeline) |
| [Dashboard](specs/dashboard.md) | KPIs, charts, the funnel, recent activity, follow-ups | C5, R27 to R33, D7 (dashboard) |
| [Sample data](specs/sample-data.md) | What the seed loads | C9, R34 |
| [Testing](specs/testing.md) | What the checks and each test suite cover | |

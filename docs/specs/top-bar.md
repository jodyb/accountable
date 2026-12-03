# Spec: Top bar, search and user menu

The bar above every page: a search box that finds any organization, contact or deal, and a menu under your initials with the theme and signing out. How the theme behaves is in [theme.md](theme.md); signing out is in [sign-in.md](sign-in.md).

Part of the spec: [docs/spec.md](../spec.md) has the summary of the whole product and the index of every area. IDs (C for decisions, R for requirements, D for design) are numbered across the whole spec.

## Decisions

Rules that settle questions the product description leaves open. The requirements and design below follow them.

- C19. **Search runs on the server.** The top bar asks the backend, which matches names in the database, instead of loading every record into the browser. Matching ignores case the same way on SQLite and Postgres, accented letters included; on SQLite, the backend supplies a Unicode-aware lower-case function, because SQLite's own `lower` only handles A to Z. `%` and `_` in the search text match themselves. The search boxes on the tables and the board (R8, R23) stay in the browser.

## Requirements

### Top bar

- R44. A top bar sits above every page's content, on the page background: the search box on the left, the user menu button on the right. The sign-in screen has no top bar.

### Search

- R45. The search box has a search icon and the placeholder "Search organizations, contacts and deals". Pressing `/` anywhere outside a text field puts the cursor in it. From two characters, after a short pause in typing, results show in a list under the box. They're grouped under Organizations, Contacts and Deals, with at most 5 in each group. Within a group, names that start with the text come first, then the rest, each set sorted by name. A name matches when it contains the text anywhere, ignoring case. Each result shows its name, with the matching part in semibold, and one muted line:
  - Organization: industry.
  - Contact: job title and organization.
  - Deal: organization, stage and value.

  A group with no matches is left out.
- R46. Up and Down move through the results. Enter or a click opens the record's page, closes the list and clears the box. Escape, or a click anywhere else, closes the list. With no matches the list says "No matches for “{text}”."; if the search fails it says "Couldn't search. Try again." While a new search loads, the previous results stay. Screen readers get a combobox with a list of options.

### User menu

- R47. The user menu button is a circle holding the person's initials (C15), with their name as its accessible label. It opens a menu with:
  - the person's name and email, which can't be clicked;
  - "Theme", with Light, Dark and System, the current choice ticked (R35);
  - "Sign out" (R40).

  The menu works with the keyboard (arrows, Enter and Escape) and closes after a choice.

## Design

### D11. Top bar, search results and menu

- **Top bar.** About 64px tall, on the page background, with no line under it. The search box is 400px wide in the form fields' style, with a Lucide search icon inside it on the left.
- **Results list.** It drops down from the box, at least as wide as the box and at most 480px wide. It sits on the overlay surface that side panels and dialogs use, with a 12px radius and a soft shadow in light mode. Group headings are small, semibold and muted, and the highlighted row takes the row hover tint. An organization has a building icon, a contact an initials avatar as in the tables, and a deal its stage chip. Groups are separated by space, not lines.
- **User menu button.** A 36px circle in Sea Green with Midnight initials in both modes, and a visible focus ring.
- **Menu.** It uses the same overlay surface, 12px radius and shadow as the results list, and is 240px wide. The name is semibold with the email muted under it. The theme choices have Sun, Moon and Monitor icons and a check on the current one, under a small muted "Theme" label. "Sign out" has a log-out icon. Groups are separated by space, not lines.

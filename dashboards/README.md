# Feature adoption dashboards from a spec

Start with `PLAYBOOK.md`: the method (feature card, three stops, question order, levels, checks) and how these scripts carry it out.

One spec file describes a whole Metabase dashboard: every card's SQL, display, note and title, the one-page layout, headings and glossary. Two scripts turn it into a live dashboard and check it.

## Files
- `mb.js`: signs in to Metabase with `METABASE_USER_EMAIL` and `METABASE_PASSWORD` from the environment, runs queries, fills template tags (`saleshub`, `level`, `owner`, card 1480).
- `build.js <spec folder>`: creates or updates every card, then puts the whole page in place in one call. Backs up the current layout into the spec folder first.
- `verify.js <spec folder> [keys]`: runs every card on no filter and each Sales Hub value, prints errors and checks that totals agree.
- `specs/tasks/`: the Tasks dashboard (265), the one to copy for a new feature. Its `checks()` runs after every card.
- `specs/reviews/`: the Reviews dashboard (263). `sql.js` holds the base queries, `spec.js` the layout and notes, `spec_add.js` later additions, `built.json` the card ids.

## New feature dashboard
1. Copy `specs/tasks` to `specs/<feature>` (see PLAYBOOK.md, step 3). Delete `built.json` (or set `dashboardId` to a new dashboard you made) so new cards are created.
2. Rewrite the SQL in `sql.js` and the new cards in `spec.js`, keeping the same sections: at a glance, the chain, growth, drop off, keep, how, who to act on, levels table, other, gaps, glossary.
3. `node verify.js specs/<feature>` until it prints ALL OK.
4. `node build.js specs/<feature>`.

Every card counts from card 1480 (active RentOk properties). No secrets live in this folder.

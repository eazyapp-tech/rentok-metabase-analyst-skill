# Feature adoption dashboards from a spec

The `adoption-dashboard` skill (`skill/adoption-dashboard/SKILL.md`) is the way in: it says when to stop for Sanchay and what needs his yes. Start with `PLAYBOOK.md`: the method (feature card, three stops, question order, levels, checks) and how these scripts carry it out.

One spec file describes a whole Metabase dashboard: every card's SQL, display, note and title, the one-page layout, headings and glossary. Two scripts turn it into a live dashboard and check it.

## Files
- `mb.js`: signs in to Metabase with `METABASE_USER_EMAIL` and `METABASE_PASSWORD` from the environment, runs queries, fills template tags (`saleshub`, `level`, `owner`, card 1480).
- `build.js <spec folder>`: creates or updates every card, then puts the whole page in place in one call. Backs up the current layout into the spec folder first.
- `verify.js <spec folder> [keys]`: runs every card on no filter and each Sales Hub value, prints errors and checks that totals agree.
- `specs/tasks/`: the Tasks dashboard (265), the one to copy for a new feature. Its `checks()` runs after every card.
- `specs/reviews/`: the Reviews dashboard (263). `sql.js` holds the base queries, `spec.js` the layout and notes, `spec_add.js` later additions, `built.json` the card ids.

## New feature dashboard
1. Copy `specs/tasks` to `specs/<feature>` (see PLAYBOOK.md, step 3). Replace `built.json` with `{"did": <new dashboard id>, "ids": {}}`. Never delete it (the scripts read it) and never keep the copied card ids (the build would overwrite the Tasks cards).
2. Rewrite `FACTS` and the cards in `spec.js` (the Reviews spec keeps its base queries in a separate `sql.js`; Tasks does not), keeping the same sections: at a glance, the chain, growth, drop off, keep, how, who to act on, levels table, other, gaps, glossary.
3. `node verify.js specs/<feature>` until it prints ALL OK. This checks the SQL in the spec, before anything is written.
4. `node build.js specs/<feature>`. It stops with an error if the dashboard update fails.
5. Open the live dashboard and check it against the spec: every card present, titles, filters wired. `verify.js` does not read the live dashboard yet.

Every card counts from card 1480 (active RentOk properties). No secrets live in this folder.

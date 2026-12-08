# Our verdicts on the Codex review of dashboard 268 (9 Dec 2026)

Codex (gpt-5.6-sol, read-only) found 12 points in `review.md`. It read the built SQL and the last check run, not the rendered page (browser signed out). Fixes are in `specs/complaint-bot/spec.js`; the spec before them is kept in the session scratchpad only.

| # | Card | Codex said | Verdict | What changed |
|---|---|---|---|---|
| 1 | answers, g_confirmed | An answer can attach to the wrong complaint | Agree. Checked: the 189 answers in 30 days carry no complaint number (only `user_ans` and `ai_question`) | Link only to a check sent to the same phone in the 7 days before, and only when that phone got checks about one complaint; answers after checks on two or more complaints are counted apart. Issue rentok-backend#8767 filed to store the complaint number on the answer |
| 2 | g_started | The 30-days-before number counts bot steps done later | Agree | The bot step must be done by each comparison date |
| 3 | update_asks | Dual-role phones counted as tenants; people count missing | Agree. Today: 423 messages from 283 phones for all phones; the card counts live tenants at active properties only, so it is lower than the 446 measured on another day | Staff phones left out; card is now a table with messages and tenants (people). The design file's 446 / 297 was an all-phones read |
| 4 | trend | Owner, Sales Hub, bot and size filters do nothing | Agree it must be said where it is seen. Those filters are already not mapped to this card (the card has no such tags); the note said so | Title now says "only the category filter applies" |
| 5 | act_off | A refusal on a phone shared by two accounts counts for both | Agree | A refusal counts only for a phone that is a live tenant at one owner account |
| 6 | staff, act_staff | Phones treated as people; MAX(name) can invent a person; weekly view and owners missing | Agree on the identity part. Disagree on weekly view and owners: the approved page list marks both "to build" and "not live yet" | A phone counts only when it is one staff member (one name) at one owner account and not a live tenant |
| 7 | steps | Counts complaints, not steps; every rating, not the first; missing the tenant's answers | Agree | Steps and Complaints columns; first rating per complaint; the tenant's "is it fixed?" answers added as step 5. Reopened by staff still cannot be told from reopened by the tenant (page section 13) |
| 8 | groups, props | With a category chosen, "no complaint recorded" is false | Agree | Labels say "in the chosen category"; note says so |
| 9 | keep | No 120-day bound; later complaints escape the scope | Half. The card is a month-by-month table of first use, so a 120-day bound would hide months; the scope point is right | Later complaints must be at the same properties and in the chosen category |
| 10 | better | Uses the default target time, not the property's own | Known and labelled ("default target time", page section 13). The property setting in code is an escalation time, not the promise; mapping it needs a ruling | act_open title now says "default target time" too |
| 11 | g_habit | Tile title says tenants, number is complaints | Agree | Tile title: "Complaints from tenants who used the bot before: % raised in it again" |
| 12 | checks() | ALL OK can pass these bugs | Agree in part; this is the open skill issue (rentok-metabase-analyst-skill#2, verify can pass while the live page is wrong) | Added: steps "raised in the bot" equals the headline; resolve steps in the bot are not fewer than complaints resolved in the bot |

Codex's one proven wrong number (update_asks 331 against 446) was two different bases, not a broken query; the card is now labelled and counts people too.

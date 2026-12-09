Morning report, 9 Dec 2026: four feature adoption dashboards and their pages

Where to look
- Reviews: Metabase https://metabase.rentok.com/dashboard/263 · page https://claude.ai/artifact/E9afGmkrhThvMLXBvjb5YK
- Tasks: https://metabase.rentok.com/dashboard/265 · https://claude.ai/artifact/RWfLXrQMjM5EavjJ9Ld7tB
- KYC: https://metabase.rentok.com/dashboard/266 · https://claude.ai/artifact/WfkTmPS5Ma7AkQwvQctbAp
- Add-ons: https://metabase.rentok.com/dashboard/267 · https://claude.ai/artifact/2x6ZVsKs1EHXXvAA9jLkWw

Checks: every check passes on all four (Reviews 182, KYC 161, Tasks 120, Add-ons 47 on the last full runs). A page only takes new numbers when every check on its dashboard passes.

The honest grade: a fresh reader (Codex playing Srijan, screenshots only, no spec) could explain these cards without help
- Tasks 265: 9 of 25 on pass 1, 7 of 25 on pass 2.
- KYC 266: 9 of 29, then 9 of 29.
- Add-ons 267: 6 of 13, then 7 of 13.
- Reviews 263: 16 of 36, then 17 of 36, then 24 of 36 after two rounds of fixes.
Tasks, KYC and Add-ons moved little between passes: each round fixed what the reader named, and the next read found new things. Tasks and KYC were not re-read after their last layout fixes. The 12 cards still failing on Reviews are mostly the level names, "typical %" (it is the middle property), the share cards on daily sends, and the chain mixing a WhatsApp split with an NPS row. I am not calling these dashboards easy to read yet. The biggest single cause left is the level names (question below).

Why cards failed, by kind, and what replaced each (every row of every card: review/fresh_eyes_ledger_2026-12-09.md)
1. Level names (Power, Regular, Light, Slipping, Dormant) read as made up. Replaced: every level table now has a "What it means" column and shows levels with zero rows. Still failing on every pass; see the question below.
2. "Best level" for an owner hides weaker properties. Replaced: owner tables show the count of properties that stopped (Tasks, KYC) or are not hearing back (Reviews).
3. Numbers that did not add up: Reviews tenant table (56 answered + 4,140 not = 4,196, not the 4,195 asked) because "answered" counted tenants asked earlier. Replaced: "Asked, and answered", so the parts add up.
4. Two cards counting one thing differently: the Reviews lever said 43 of 361 properties have WhatsApp, the chain said 28 of 324. The lever counted daily notices, the chain left them out. Replaced: both leave them out. This changes the headline: without daily notices, tenants answer 6.47% on WhatsApp (it said 20.45%) against 1.22% on the pop-up. WhatsApp is still about five times better, but the gap is smaller than the page said yesterday.
5. Two axes on one chart, counts and percentages mixed (Reviews month by month coverage and others). Replaced: one axis per unit, or a table.
6. Titles promising more than the card shows, or sounding like cause ("what Reviews did for the owner"). Replaced: titles say a link, not a cause; date range in the title (30 days).
7. Current month or week not marked as unfinished. Replaced: "(so far)" on every running month and week, and a check that fails if it is missing.
8. Inside references a CEO cannot decode: card numbers, pg_id, issue numbers, section numbers, my name as proof. Replaced: plain words ("an engineering fix is filed"), and a check that fails on any of these.
9. Raw values: KYC method codes, a counted number with no share beside it, "9 owners on the list". Replaced: method names, shares beside counts, "owners RentOk switched WhatsApp on for".
10. Same-name owners impossible to tell apart. Replaced: the biggest property name beside a repeated owner name.
11. Cut-off text in Metabase. Replaced: taller cards.
12. Share cards on the pages showed 0.1 with no % sign. Replaced: % on every share card on all four pages.

"Is it growing?" on Reviews: one chart drew properties that started hearing back (green bars), properties that went silent (red bars) and the running total (a line) together, so a week of small changes looked like a week of collapse and the bars did not explain the line. Replaced: one line, properties hearing from tenants by week, with the week by week arithmetic in a table under it that adds up row by row.

What the pages do better than Autopay
- New numbers only after every check passes; a failed check keeps yesterday's file and the date says so.
- Every card says what it counts; every running period says "so far"; share cards carry the % sign.
- Same shared drawing code on all four pages.

Rs 18 lakh: it covers every add-on. The record says about 70% of add-on money (November Rs 12,91,475) comes from KYC, police verification and stamping; the roadmap says 90 to 95%. Not shown on any dashboard.

Gaps the data cannot answer yet
- "Other bills" in Sales Hub: Rs 2.99 lakh in February and Rs 4.38 lakh in March with no add-on name.
- Bills settled from advance do not show as add-on money.
- Some owners' KYC credit record goes below zero (more checks than credits on record); shown as 0.
- Genie's strict rule is not in the data.
- Metabase's "vs previous month" label on the top numbers compares with 30 days ago.

One question for you
The level names failed with the fresh reader on every pass, even with a meaning column. Rename them to say what they are: "3 of the last 4 months", "2 of the last 4 months", "Last 30 days only", "Stopped 31 to 60 days ago", "Stopped over 60 days ago"?
A: rename on all four dashboards and pages. B: keep the names.
My pick: A. It is the one kind of failure that came back on every pass, on every dashboard, after every fix.

One click for you: the daily refresh task "feature-adoption-pages-daily-refresh" needs your one "Run now" to be approved; after that it runs every morning on its own.

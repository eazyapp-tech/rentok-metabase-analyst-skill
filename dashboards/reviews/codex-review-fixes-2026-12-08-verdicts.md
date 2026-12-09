# My verdict on Codex's check of the fix pass (8 Dec 2026)

Codex's file: `codex-review-fixes-2026-12-08.md`. I checked each claim against the specs and, where it is about data, against production (read only).

| Codex claim | Agree? | Why |
|---|---|---|
| 1, 2, 6, 7, 9 done correctly | Yes | Matches the code and the results. |
| 3 Tasks headline says "the team" though the submitter is not checked | Partly | True: the link has no login (issue 8738). But "the team completed a task" is Sanchay's signed-off headline, and the card's note already says who submitted is not checked. Keep his words; raise once. |
| 4 verify.js still prints "every month" | Yes | Only in the check's own output line (`verify.js:26`). Cosmetic, fix the label. |
| 8 Keep table shows 0 in "Still submitting next month" for an open month | Yes | `specs/tasks/spec.js:113`. The count column must also say "not measurable yet". |
| 11 Lever sentence can still go blank | Yes | `specs/reviews/spec_add.js:36`: the app reply rate is concatenated without COALESCE in the ELSE branch. |
| Notice rule judges by today's schedule | Yes, known | Switching a daily schedule on or off changes history. Stays until issue 8729 (a survey type for notices) ships; say so on the card. |
| Working table's "Asked, no answer" still counts notices, and matches answers by tenant, not by campaign | Yes, real bug | `specs/reviews/spec_add.js:61-62`. Must exclude notices and match on campaign. |
| campaign_id is unsafe, ids collide | No | Measured: 327,366 campaign ids across 2,921,040 rows; none spans two templates or two properties. |
| Owner-search check weakened to `.some()` | Yes | Should check every row matches the owner or the property name. |
| ALL OK does not test the notice logic or table completeness | Yes | Add: with-notices >= without, levels sum to card 1480 for Reviews, nonblank lever in both branches. |
| Tasks "submitted" check only tests >= 0 | Yes | Compare with the sum of the by-kind table. |

Net: 8 real fixes, all small, none changes a headline number. One claim (ids collide) is wrong.

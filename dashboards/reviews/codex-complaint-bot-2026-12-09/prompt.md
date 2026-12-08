You are reviewing a live Metabase dashboard built from a spec. Assume it has at least three real bugs; find them. Read only: do not write to Metabase or edit files.

Files:
- Spec (all SQL, notes, layout, checks): dashboards/specs/complaint-bot/spec.js
- Last check run: dashboards/specs/complaint-bot/verify-run-2.log (ALL OK)
- What the page must answer, approved: /Users/eazypg/rentok-backend/docs/adoption/complaint-bot-system/02-page-questions.md
- Measure rules: /Users/eazypg/rentok-backend/docs/adoption/complaint-bot-system/01-measure-design.md
- Method: dashboards/PLAYBOOK.md
- Released backend code for meaning of columns: /Users/eazypg/rentok-backend (use git show origin/master:<path>), especially src/helpers/complaintBotGate.ts, src/controllers/complaintBotWebhook.ts, src/services/complaints/.

Look for: SQL that counts the wrong unit (events instead of distinct complaints, people mixed with complaints), time windows that mix IST and UTC wrongly (complaints and complaint_history store IST; complaint_bot_messages compare to now()), filters that silently do not apply or double count, joins that multiply rows, a "funnel" that is not nested, a card whose title or note says something its SQL does not do, words that clash with the approved list, anything in the approved list missing from the page, and checks in checks() that can pass while the page is wrong.

Report up to 12 findings, most serious first, each: card key, what is wrong, a concrete failure (input and wrong output), the fix. Then one line: is any number on the page wrong today? Write plainly, no em dashes.

# Verdict

None of the three dashboards is ready to be treated as the shared truth for feature adoption.

- **263 Reviews: 4/10.** Good structure, wrong adoption signal and incomplete action workflow.
- **265 Tasks: 5/10.** Best use of the agreed active-property base, but “sent” and “completed by the team” are not proven by the backend.
- **264 Autopay: 4/10.** Best product and payment lifecycle, but it does not use the agreed active-property base and contains money-path counting risks.

The supplied Reviews and Tasks snapshots report `ALL OK`, but the checks mostly prove that queries sharing the same assumptions agree with each other. They do not prove that the assumptions match product reality. See `verify.js:14-26`.

## Critical findings

### 1. Autopay does not measure the stated objective

**What:** No Autopay query uses card 1480’s roughly 7,855 active properties. The headline uses several different bases:

- all active tenants,
- tenants who paid rent last month,
- properties with recent RentOk online payments,
- non-test properties with an active tenant.

**Where:** `d264/01-where-we-stand.sql:41-69`, `d264/03-properties-goal.sql:2-23`

**Why it matters:** A percentage can look like RentOk-wide adoption while excluding cash, owner-UPI and bank-transfer properties. Those are explicitly part of the goal. Autopay cannot currently be compared with Reviews or Tasks.

**Fix:** Start every current property card from card 1480. The main headline should be:

> Active properties with at least one tenant whose rent was collected by V2 autopay in the latest rent cycle, out of all active properties.

Show live mandates and recent online-payer conversion as supporting measures.

### 2. Reviews’ headline is dominated by automatic notices, not demonstrated owner use

**What:** Daily one-question schedules count toward Light, Regular and Power. They produced 401 of 471 answered surveys in the supplied results. The same data shows 25,236 tenant-days where a tenant received more than ten surveys, almost all repeated surveys.

**Where:** `specs/reviews/sql.js:9-27`, `specs/reviews/spec.js:96-115`; evidence in `reviews-results.txt:73,85`

**Why it matters:** The 25 “Power” properties do not prove owners repeatedly use Reviews or read the answers. Automatic flooding can improve the adoption headline. This is not a sound product-market-fit signal.

**Fix:** Separate owner-initiated feedback surveys from automatic notices. Report:

- current adoption: a genuine feedback survey received an answer in 30 days;
- retained use: the same outcome in 3 of 4 months;
- owner value: answers opened or acted on, once those events exist.

Until owner-read events exist, call the metric a tenant-response proxy.

### 3. Tasks hides the main non-adopter population

**What:** The property table contains only properties that ever had a schedule. The Level filter omits `7 Never set up`. The five action cards stop at 15 owner rows.

**Where:** `tasks-spec.js:50-55,119-131,226`; evidence in `tasks-definitions-for-signoff.md:33-34` and `tasks-results.txt:77`

**Why it matters:** Of 7,855 active properties, 7,751 have never set up Tasks. Portfolio managers cannot retrieve or work the population that matters most.

**Fix:** Include every active property in the detail table. Add `7 Never set up`, portfolio manager, owner account, active tenants, last activity and recommended next action. Keep the top-15 cards only as leadership summaries.

### 4. Autopay rent cycles are not actually one tenant-month each

**What:** The comment says one row per tenant per rent month, but the query counts `autopay_debit_schedule` rows directly. There is no grouping by tenant and rent month before outcomes are counted.

**Where:** `d264/b-rent-cycles-by-outcome.sql:1,30-57`

**Why it matters:** A recreated mandate or duplicate schedule can produce multiple “rent cycles” for one tenant-month, inflating attempts, failures and collection rates.

**Fix:** First create exactly one row per `tenant_id, due_cycle_month`. Aggregate every schedule, attempt and split payment into that row, then assign one outcome. Add a check comparing raw schedule rows with unique tenant-months.

### 5. Cancelled or inactive invoices can corrupt Autopay outcomes

**What:** The rent-cycle query counts every Rent invoice in the month. It does not require an active invoice or an approved invoice state.

**Where:** `d264/b-rent-cycles-by-outcome.sql:47-53`

**Why it matters:** A cancelled or replaced invoice can make a fully paid cycle appear partially paid or failed. This is a money-path defect.

**Fix:** Use the approved invoice base, including `invoices.is_active = 1`, and explicitly define which invoice states represent a valid rent obligation.

## Major findings

### 6. Tasks’ “sent” metric is not delivery

**What:** The dashboard calls every created `task_instance` row “sent.” The backend notifies only active assignees, but creates owner-checklist rows from the unfiltered assignment list. Room cleaning can create rows without any active recipient.

**Where:** `tasks-spec.js:15,66-71,90-93,220`; `taskScheduler.ts:112-115,155-183,212-246`

**Why it matters:** “26,692 tasks sent” and the 1% completion rate are unsupported. Some rows may never have been delivered to anyone.

**Fix:** Record successful delivery per recipient. Until then, rename this to “task rows created” and separate:

- no active recipient,
- delivery attempted,
- delivered,
- link submitted.

### 7. Tasks cannot prove that a team member completed the task

**What:** Anyone with the token can submit the task. The request supplies the team-member ID and location, and the backend accepts them without authentication or verification.

**Where:** `taskController.ts:238-281`

**Why it matters:** With only 11 adopted properties, even one unverified submission materially changes the headline. The data proves a link was submitted, not that the assigned team used Tasks.

**Fix:** The truthful headline today is:

> 11 of 7,855 active properties had at least one task link submitted in the last 30 days, 0.14%.

Authenticate or otherwise verify the submitter before calling this team completion or product-market fit.

### 8. Reviews and Tasks hide non-adopters from their working tables

**What:** Reviews shows 7,342 never-sent properties but its property table contains only 513 ever-sent properties. Tasks similarly shows only 104 ever-set-up properties.

**Where:** `specs/reviews/sql.js:59-60`, `specs/reviews/spec_add.js:47-64,82-84`; `tasks-spec.js:119-131,226`

**Why it matters:** Both dashboards can describe failure but cannot carry customer success from the headline to every property requiring action.

**Fix:** The main operational table must always contain the full card-1480 base, including the lowest level. Filters and exports must work across every property.

### 9. Reviews’ active-tenant percentage mixes different populations

**What:** The numerator includes former tenants who answered at currently active properties. The base includes only tenants active today.

**Where:** `specs/reviews/spec_add.js:21-28,67-72`

**Why it matters:** The percentage can exceed 100% and is not “of active tenants.” The results already show 168 answering tenants in the executive card versus 142 active answering tenants in the detailed table.

**Fix:** Restrict both sides to current active tenants, or rebuild the tenant population as of each answer date.

The monthly coverage card repeats this error and hides impossible values with a 100% cap at `specs/reviews/sql.js:92-97`.

### 10. Reviews’ funnel is not a funnel

**What:** The note says each step is contained within the previous one, but the SQL calculates independent states. A tenant can answer an older survey in the last 30 days without the property sending a survey in that period.

**Where:** `specs/reviews/sql.js:34-51`, `specs/reviews/spec.js:41-46,104`

**Why it matters:** Leadership can interpret the steps as conversion rates when they are separate lifecycle states.

**Fix:** Either require every earlier condition at every later step or present the states as separate measures, not a funnel.

### 11. “Every month” is false in both Reviews and Tasks

**What:** Power means activity in 3 of the last 4 calendar months plus activity in the rolling last 30 days. It permits one missed month and does not necessarily require activity in the current calendar month.

**Where:** `specs/reviews/sql.js:12,20-24`, `specs/reviews/spec.js:96-97,129`; `tasks-spec.js:18,23-29,59`

**Why it matters:** A CEO will read “every month” as uninterrupted monthly use.

**Fix:** Rename it to “used in 3 of the last 4 months.” If uninterrupted monthly use is the goal, measure it directly.

### 12. Recent Tasks retention groups are falsely shown as churned

**What:** The next-month retention card includes properties whose next month has not finished or has not started.

**Where:** `tasks-spec.js:106-113`

**Why it matters:** New groups appear as 0% retained simply because the observation period is incomplete.

**Fix:** Show next-month retention only after the full next month closes. Show “not yet measurable” and the number old enough to measure.

### 13. Autopay cards disagree on recent online payment

**What:** Three cards use different periods and timestamps:

- paid date, 30 days;
- creation date, 30 days;
- paid date, 35 days.

Some do not exclude future-dated payments.

**Where:** `d264/01-where-we-stand.sql:32-39`, `d264/03-properties-goal.sql:10-17`, `d264/09-properties-to-act-on.sql:4-9`

**Why it matters:** The headline, owner card and action list can disagree while appearing to describe the same population.

**Fix:** Create one shared “rent paid in period” query using the actual paid date, one end boundary and one stated period.

### 14. Autopay payment classification does not enforce V2

**What:** A payment counts as Autopay when any `autopay_transaction` references it. The queries do not join the mandate, require `version = 2`, or require a successful Autopay transaction.

**Where:** `d264/01-where-we-stand.sql:9-12`, `d264/02-goal-by-month.sql:5-10`

**Why it matters:** The glossary says only V2 is counted, but the SQL can include old or otherwise ineligible transaction records.

**Fix:** Join `autopay`, require `autopay.version = 2`, and use an explicitly successful transaction state.

### 15. Autopay’s action list excludes most of the goal population

**What:** It lists only recent RentOk online payers. Cash, direct UPI and bank-transfer properties never enter the queue. It has no portfolio-manager assignment and stops at 500 properties.

**Where:** `dashboard-264-layout.md:25-26`, `d264/09-properties-to-act-on.sql:4-32`

**Why it matters:** Customer success cannot drive all active properties toward adoption.

**Fix:** Start from card 1480 and provide separate complete queues for:

- offline or cash rent payers;
- online payers not on Autopay;
- setup started but unfinished;
- paused or cancelled mandates;
- live mandates whose monthly debit failed.

### 16. Owner rows can merge unrelated accounts

**What:** Reviews and Tasks group rows by owner or company display text, not a verified owner identifier.

**Where:** `specs/reviews/spec.js:31-34`, `specs/reviews/spec_add.js:60-64`; `tasks-spec.js:31,50-55,125-131`

**Why it matters:** Two unrelated accounts with the same name can be combined, along with their properties and portfolio managers.

**Fix:** Group by `pg_id`, or by a verified parent-customer identifier if one exists. Names should be display fields only.

### 17. Three visible Autopay cards are not auditable

**What:** The supplied pack has no SQL for:

- cancellation reasons;
- first try versus retries;
- debit failure reasons.

**Where:** The cards appear at `dashboard-264-layout.md:15,20-21`, with no matching query under `d264/`.

**Why it matters:** Core payment-reliability and retention claims cannot be reviewed or reproduced.

**Fix:** Store every live card query and its result snapshot in the pack. Add checks connecting mandate status, attempts, failures and rent-cycle outcomes.

## Minor findings

### 18. Autopay can call a debit “collected” when no rent bill exists

**What:** When `bills = 0`, `paid_bills = bills` is true. The collected and open checks run before the no-bill check.

**Where:** `d264/b-rent-cycles-by-outcome.sql:59-67`

**Why it matters:** A successful debit without a rent obligation can appear as collected.

**Fix:** Test `bills = 0` before paid, failed or open outcomes.

### 19. Reviews’ biggest-lever card goes blank for a valid filter

**What:** Selecting “Not in Sales Hub” returns `NULL` because a missing WhatsApp rate is concatenated into the sentence.

**Where:** `specs/reviews/spec_add.js:29-33`; evidence in `reviews-results.txt:28`

**Fix:** Use `COALESCE` and supply a separate sentence when the segment has no WhatsApp properties.

### 20. Historical change cards use today’s active-property base

**What:** Reviews and Tasks recalculate old periods only for properties active today.

**Where:** `specs/reviews/spec_add.js:9-20`; `tasks-spec.js:42-47,94-113`

**Why it matters:** A newly active property is inserted into past periods and a formerly active property disappears. The result is not historical adoption at each date.

**Fix:** Rebuild active status as of each date, or label the charts “among properties active today.”

## What each reader will misread

| Dashboard | CEO | CPO and CTO | Customer success and portfolio managers |
|---|---|---|---|
| Reviews | 25 “Power” properties look like monthly retained use, but automatic notices and flooding dominate responses | Hard-coded WhatsApp eligibility is presented as delivery; owner-read value is not measured | The 7,342 never-sent properties are absent from the working table |
| Tasks | “Sent” sounds like delivered; “team completed” sounds authenticated; recent retention looks worse than it is | Created rows, delivery and verified completion are collapsed into one chain | The 7,751 never-set-up properties are unavailable |
| Autopay | Percentages look RentOk-wide but use changing, easier populations | Owner configuration is presented as buy-in; rent-cycle counting can misstate money outcomes | Cash, UPI and bank-transfer properties are excluded, with no portfolio-manager ownership |

## Are the headlines right?

### Reviews

No. The dashboard should lead with:

- **Current adoption:** 67 of 7,855 active properties heard from a tenant in 30 days, about 0.85%.
- **Retained response:** 25 of 7,855 had answers in 3 of 4 months, about 0.32%.

Both remain proxies until automatic notices are separated and owner-read activity is measured.

### Tasks

Mostly the right event, but overstated language. The current truthful headline is:

- **11 of 7,855 active properties had a task link submitted in 30 days, 0.14%.**
- **8 of 7,855 had submissions in 3 of 4 months, 0.10%.**

### Autopay

No valid RentOk-wide headline can be calculated from these queries because card 1480 is not used.

## What each dashboard does best

- **Reviews:** Best channel comparison, quality guardrails, stated data limitations and separation of current versus recurring response.
- **Tasks:** Best use of card 1480, clearest attempt to separate automatic row creation from human action, signed-off levels and executable agreement checks.
- **Autopay:** Best full product lifecycle, from setup to retention, payment outcome, failure reason and money moved. Its warning that money moved is not RentOk revenue is correct and should be copied.

## Shared template for every feature dashboard

Take the following into one template:

1. **One shared base:** card 1480 for every current property count.
2. **One truthful adoption event:** what a person actually did, not a setting or generated row.
3. **Current and retained use:** last 30 days plus a plainly named repeat-use measure.
4. **One counting unit per card:** property, owner, tenant, task or payment stated in the title.
5. **A nested lifecycle:** only call it a funnel when every later step passed the earlier steps.
6. **Outcome and quality:** whether the feature produced value, plus abuse, failure or reliability measures.
7. **A complete action workflow:** every active property, portfolio manager, owner, current state, next action, filter and export. Leadership can additionally get top-15 summaries.
8. **Historical truth:** use the active base as of each date and hide retention periods that are not yet measurable.
9. **Independent checks:** active total equals card 1480, level totals equal the base, action-table counts equal headline gaps, and money outcomes equal unique tenant-months.
10. **Reproducibility:** every live card’s SQL, note and result snapshot lives in the pack.

## Changes, most important first

1. Rebuild Autopay on card 1480 and fix the rent-cycle money logic.
2. Add the full non-adopter property table to Reviews and Tasks.
3. Separate generated, delivered, submitted and verified activity in Tasks.
4. Separate automatic notices from genuine feedback use in Reviews.
5. Replace “every month” with the exact 3-of-4-month rule.
6. Fix active-tenant population mismatches and historical active-base comparisons.
7. Add portfolio-manager ownership and uncapped working queues to all three.
8. Expand verification from internal agreement to independent business-rule checks.
9. Add the three missing Autopay queries and result snapshots.

Reviewed against every supplied spec, SQL file, backend excerpt and result snapshot. I did not rerun Metabase live, so the supplied numbers are verified for internal consistency only, not confirmed current.


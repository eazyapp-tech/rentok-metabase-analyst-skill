# Feature adoption dashboard: the playbook

How to build one adoption dashboard for any RentOk feature, the same way every time.

The method on top comes from the Autopay dashboard work: a feature card, first step versus habit, open questions on the page, and sums that stop a refresh. The scripts underneath come from the Reviews and Tasks dashboards: one spec per feature, one build script, one check script. Codex's review of all three (`reviews/codex-review-2026-12-08.md`) added the rules marked *Codex*.

Agreed 8 Dec 2026, Sanchay: "its method, my scripts".

## The goal every dashboard serves

Every active property uses the feature.

- **Active property:** Rs 100 or more collected in the last 90 days.
  - This is Metabase card 1480. It leaves out test, deleted and locked properties, the demo property and RentOk's own plans account.
  - Every current count starts from card 1480, through the `{{#1480-active-rentok-properties-base}}` tag. A dashboard that counts from another base cannot be compared with the rest (*Codex*).
- **Readers:**
  - Sanchay (product), Srijan (CEO) and Nimit (CTO) read the top of the page.
  - Customer success and portfolio managers work the lists.

## Three stops, and nothing else waits on him

1. **The feature card and every definition.** He approves the whole set, not only the goal.
2. **The question list and the words, before building.**
3. **The finished page.** It goes to him as a link only, after the checks pass and Codex has reviewed it.

Between stops, work without asking.

## Step 1. Fill the feature card from code and data

Read released code (`origin/master`) and query production read-only. Write the card before asking him anything. Ask him only the goal and the target.

| Line | What to write | Example: Tasks |
|---|---|---|
| Who counts | The unit of the headline: property, owner account, tenant | Active property |
| Who can use it | The real chance to use it, not just "every property" | Any active property with a team |
| The switch | What the owner turns on | A task schedule |
| First use | The first time a person does the thing | First task submitted |
| The habit | Use that repeats | Tasks submitted in 3 of the last 4 months |
| The stop | How use ends, and whether a reason is recorded | No submit for 31 days; no reason recorded |
| Rows the product makes by itself | Anything created whether or not a person acts | One task row per run, per room or team member |
| Proof | What proves a real person acted, and whether it is verified | Link submitted; no login (issue 8738) |
| Variants | Kinds that behave differently | Owner checklist, daily room cleaning |
| Money | How RentOk earns from it: a fee, keeping owners, a partner cut | Keeping owners |
| Harms (guardrails) | What must not get worse as use grows | Floods of task rows nobody gets |
| Target | A number he is 60 to 70% sure of | Asked at stop 1 |

### Rules for the card

- **The adoption event is something a person did.** It is never a setting, a schedule or a row the product made by itself (*Codex*).
  - Name it for what the data proves. "Task link submitted" is right. "Completed by the team" is wrong until the submitter is verified.
- **Rows the product makes are shown apart from use.**
  - Call them "rows created", never "sent", unless delivery is recorded per person.
  - Example: Tasks creates rows for inactive team members but messages only active ones.
- **Repeat use is counted per chance to use it**, unless the feature is monthly by nature.
- **Name the habit rule exactly.** Write "3 of the last 4 months", never "every month" (*Codex*).

## Step 2. The question list, in this order

Each heading on the page is a question. Use these, dropping any that do not apply:

1. **At a glance.**
   - Three counts with their change against last month: the headline, the habit, and the volume of real use.
   - Below each count, its share of the whole.
   - One live sentence built from the data, naming the biggest lever.
2. **Where are we against the goal?** A chain of steps, from found it to habit.
   - It may be called a funnel only if every step counts properties that passed every step before it (*Codex*). Otherwise call it "steps" and say they are separate.
3. **Rows created are not use.** Show rows created next to rows used, by kind.
4. **Is it growing?** Week by week and month by month.
5. **How many at each level?** Count properties and owner accounts.
6. **Do they keep using it, and why do they stop?**
   - Show next-month retention only after that month has closed. Until then, show "not measurable yet" (*Codex*).
7. **Who should we act on?** Top 15 lists, one per action, grouped by owner, with the portfolio manager.
8. **Which properties and owners, at what level.**
   - **Every active property is in this table**, including "never set up", with its portfolio manager and next action. Without them, customer success cannot work the gap (*Codex*).
   - It has the Level filter and the owner search.
9. **Related features**, kept out of the levels. Example: assets and move-in checklists on the Tasks page.
10. **What this page cannot show yet.** Each gap names its fix and its issue number.
11. **Open questions.** Each one has a pick, the options and who decides.
12. **Words on this page.** One glossary. A word has one meaning across every dashboard.

### Levels

Every property gets exactly one level. Use the same seven shapes for every feature, with the feature's own event:

| Level | Rule |
|---|---|
| Doing it in 3 of the last 4 months | Used in 3 of the last 4 months, one of them the last 30 days |
| Doing it in 2 of the last 4 months | Used in the last 30 days, and in 2 of the last 4 months |
| Doing it in the last 30 days only | Used in the last 30 days only |
| Stopped 31 to 60 days ago | Last used 31 to 60 days ago |
| Stopped over 60 days ago | Used before, nothing in 60 days |
| Set up, never used | Switched on, no use ever |
| Never set up | Not switched on |

Each feature names the level with its own verb (Reviews: "Heard back in 3 of the last 4 months"; Tasks: "Submitting ..."; KYC: "Verifying ..."). Never use one-word names like Power or Dormant: a reader cannot tell what they mean without the glossary (Sanchay, 9 Dec, after the names failed every fresh-eyes pass).

There is no minimum volume (Sanchay, 8 Dec, on Reviews: "Drop it").

### Numbers and charts

- **Numbers first, with the share beside them** (Sanchay, 8 Dec: "numbers make more sense").
- **One counting unit per card**, stated in its title.
- **Charts for questions, tables only for lists.**
  - No chart with two vertical axes.
  - No red for "not reached yet".
- **History uses today's active properties.** Label it "among properties active today", or rebuild the active base for each date (*Codex*).
- **Tenant shares use one population on both sides.** For example, current active tenants on top and below. Never former tenants over current ones (*Codex*).

## Step 3. Build with the scripts

Work in code mode: one spec, one build run, one check run, then fix only what fails. Never click card by card.

```
dashboards/
  mb.js       sign-in (METABASE_USER_EMAIL, METABASE_PASSWORD), queries, template tags
  build.js    node build.js specs/<feature>: backs up, creates or updates every card, lays out one page, sets filters
  verify.js   node verify.js specs/<feature>: runs every card on every Sales Hub value, then the spec's checks()
  specs/
    reviews/  worked example (dashboard 263)
    tasks/    worked example (dashboard 265): copy this one
```

### Start a new feature

1. Copy `specs/tasks/` to `specs/<feature>/`.
2. Create the dashboard with `POST /api/dashboard`, in collection 4 or the one he names.
3. Put its id in `built.json` as `{"did": <id>, "ids": {}}`.
4. In `spec.js`, change `FACTS`, the per-property facts with one `lvl` per property. Then change the cards in `NEW`, the notes in `NOTE`, the titles in `TITLE` and the `layout`.
5. Keep `BASE`, `OWN`, `PM` (portfolio manager), the owner search clause and the three filters as they are.
6. Run `node build.js specs/<feature>`, then `node verify.js specs/<feature>`.

### What the spec carries

| Field | What it is |
|---|---|
| `NEW` | Each card: name, display, visualization settings, SQL |
| `NOTE` | What each card counts, shown on its (i) |
| `TITLE` | Short titles shown on the page |
| `layout` | The page, top to bottom. `T` is text, `H` is a heading, `K` is a card |
| `PARAMS`, `EXTRA_PARAMS` | Sales Hub, Level and Owner or property filters |
| `checks` | The numbers that must agree |

### Checks that stop the page

`verify.js` must print `ALL OK` before the link goes to anyone. A broken sum is a bug, never a rounding note.

Every spec's `checks()` proves at least these:

- The headline equals the chain step and the sum of its levels.
- The habit count equals the "3 of the last 4 months" level.
- "In Sales Hub" plus "not in Sales Hub" equals all.
- The Level filter returns exactly that level's properties, and the owner search returns that owner.

Codex added these, and new specs should carry them:

- Every level total adds up to the card 1480 count.
- The working table's row count equals the active base.
- Each action list's gap matches the headline's gap.
- Groups never overlap.

A check that only compares two cards built on the same assumption proves nothing about the assumption. One check per spec should compare against an independent count: card 1480, or the product's own table.

### Traps already paid for

- **Metabase times out at 60 seconds.** Put big intermediate sets in `MATERIALIZED` CTEs, and limit joins to the base first.
- **Tabs.** A dashboard that has tabs must keep one. Sending `tabs: []` gives a 400.
- **The API returns at most 2,000 rows.** A check that counts a table by fetching it gets 2,000. Wrap the query in `SELECT COUNT(*) FROM (...) z` instead. The page also shows only 2,000 rows, so say on the card that a download gives all of them.
- **Live data moves during a run.** A check that compares two cards fetched minutes apart can be off by one. Put both sides in one query.
- **`verify.js` with card keys skips the reader checks.** `node verify.js specs/x keep` runs only that card's SQL; the reader checks (so far, inside references, order, units) run only on a full run. Run the full check before calling a fix done.
- **`codex exec` hangs on a closed terminal.** It waits for input. Run it with `< /dev/null`.
- **Portfolio manager.** It comes from Sales Hub tenant rows in the plans account (`pg_id` `Rt7Oa2L3A4PiHb0NvSh2rQvods93`), linked by `firebase_id` = the owner's property id. Yearly user groups show as "not assigned".
- **`kyc_history` has no index on `tenant_uuid`.** Join it from a `MATERIALIZED` set of the base's tenants, never with `EXISTS` per tenant (that took 45 to 70 seconds in the app's own recap code).
- **Owner name.** It is the `company_name`, else `owner_name`, else `pg_name` of the owner's first property. Rows group by owner account (`pg_id`) and only show the name: grouping by name merged 11 unrelated accounts called "Owner", 8 called "Vikas" and 5 called "Admin" (Codex, 9 Dec 2026).
- **A filter can change the plan.** A list that runs in 2 seconds with no filter timed out (over 60 seconds) with the Sales Hub filter, because Postgres inlined the CTEs into a different plan. Mark every CTE the list reuses `MATERIALIZED` (base, facts, owner names, tenant counts). Tasks act lists went from timeouts to 2 seconds (9 Dec 2026).
- **Some times are stored in India time, not UTC.** The backend's `getCreatedAt()` adds 330 minutes before saving, so these columns hold India wall-clock time with no zone: `task_instance.submitted_at`, `invoices.created_at`, `complaints.created_at`, `wallet.created_at` (measured 9 Dec 2026: their newest row sits 5.5 hours ahead of UTC now). Compared with `now()`, the last 5.5 hours look like the future and drop out, so Tasks lost the morning's work when checked at 11 AM and passed at 4 AM. Read such a column as `(col AT TIME ZONE 'Asia/Kolkata')` to get the real moment, and take its India day or month straight from `col`. Before using any new time column, compare its newest value with `now()`.
- **Add-on money is in Sales Hub bills.** Invoices on the RentOk plans account (`Rt7Oa2L3A4PiHb0NvSh2rQvods93`, test portfolios 1, 6, 7, 8, 9 left out), told apart by the free-text `due_type`. KYC packs (often with stamps and police verification) were Rs 10.2 lakh in 30 days, against Rs 12,108 bought in the app. Never value KYC money from `kyc_payments` alone.
- **Autopay fees come from the payment.** Use `payments.non_settlement_amount` minus the platform fee on the same payment; `settlement_deductions` misses about 2,300 fees from mid October to mid November. `payment_gateway` can be null: wrap any test on it in `COALESCE(..., false)` before `NOT`.

## Step 3b. Every card must be readable, not only right

Born 9 Dec 2026: on Reviews, the "Is it growing?" chart passed every number check, and Sanchay still could not read it. It mixed bars and a line on two axes, its rows did not add up (a "came back" group was missing), and its series order looked random. Checks that prove a number is right do not prove a reader understands the card. Each card meets all of these before it ships:

| # | Rule | Checked by |
|---|---|---|
| 1 | The title is a question or a plain statement. | fresh-eyes pass |
| 2 | Every label uses the app's words. | fresh-eyes pass |
| 3 | No two columns or series share a name. | verify.js |
| 4 | Order: time runs oldest to newest; steps and ladders in chain order (declare them in the spec's ORDER); categories largest first. | verify.js (time, categories) |
| 5 | No negative or mixed-sign bars or stacks (a score such as NPS may dip below zero on a line). A flow (in and out) is a table with + and - columns, not a chart. | verify.js |
| 6 | Units are named (axis title or the series name says properties, tenants, Rs...). One unit per chart. | verify.js |
| 7 | Counts first, the share beside them. | fresh-eyes pass |
| 8 | A one-line "what this says" note sits under the title. | verify.js |
| 9 | Empty or zero rows are explained in the note. | fresh-eyes pass |
| 10 | Totals add up, and the figure that adds up is on the card. A flow table: start + in - out = end on every row, and each row starts where the last one ended. | verify.js |
| 11 | No card repeats another. A chart and the table of its numbers may sit together; nothing else is shown twice. | fresh-eyes pass |
| 12 | A month or week still running is marked "so far" in its label, never shown beside full ones as if complete. | verify.js |
| 13 | No inside references a reader cannot decode: card numbers, table ids (pg_id), issue numbers alone, "section N", a person's name as proof. Name the heading, or say what the fix is. | verify.js |
| 14 | Every level name is defined on the card that shows it: a "What it means" column, or the note. Levels with no properties still show, at 0. | fresh-eyes pass |
| 15 | One unit per column. A column never holds properties in one row and owner accounts in the next; split it, or put the unit in its own column. | fresh-eyes pass |
| 16 | The title promises only what the card shows (a "move-in and move-out" title over move-in rows fails). | fresh-eyes pass |
| 17 | Raw stored values (aadhaar_otp_digi, pan_ocr) are mapped to plain words. | fresh-eyes pass |
| 18 | A list that promises one row per owner shows two owners with the same name apart (their biggest property in brackets). | fresh-eyes pass |
| 19 | Long text cards and long lists get the height they need: nothing a reader needs is cut off, and the action column sits next to the level. | fresh-eyes pass |
| 20 | Two series on one chart share one axis when they share a unit (graph.y_axis.auto_split false). | fresh-eyes pass |
| 21 | Two cards that count the same thing use the same rules (daily notices in or out), so their numbers match; a reader who sees 43 of 361 on one card and 28 of 324 on the next stops trusting both. | 263 pass |
| 22 | A row named as part of another row is counted inside it ("Asked, and answered" is inside "Asked"), so the parts add up to the whole. | 263 pass |
| 23 | A share shown as a big number carries its % sign on every surface: Metabase adds it with a suffix, the artifact page adds it for cards named "of ...". | 263 page |

Rules 12 to 20 came from the first fresh-eyes pass, 9 Dec 2026: Codex, reading as Srijan, read only 24 of 67 cards on Tasks, KYC and Add-ons without help. Each rule is a class of mistake found on several cards, fixed on every dashboard at once.

**The fresh-eyes pass.** Screenshot every card. Give the screenshots, without the spec, to a different model (Codex) acting as Srijan, the CEO: one sentence per card on what it tells him and what he would do. A card he misreads or cannot explain fails and gets fixed, then the pass runs again on the fixed cards. Script: `review/fresh_eyes.py`.

## Step 4. Review, then hand over

1. Run `verify.js`.
2. Run a cold Codex review from a different model family. Give it the code and results, never your conclusions, and tell it not to soften anything:

   ```
   codex exec -m gpt-5.6-sol -s read-only -C dashboards --add-dir <pack> -o reviews/codex-review-<date>.md "<brief>" < /dev/null
   ```

3. Check each Codex claim against code or data before acting on it. Record which ones you agree with and why.
4. Send him the link, the checks line, and the one question only he can answer.

## Not in this playbook yet

- **A daily live page outside Metabase.** The Autopay session's artifact kit is in `rentok-backend/docs/autopay/artifact/`. Its refresh runs on one laptop, so it needs a home before team use.
- **Alarms.** Nobody is told when a habit number falls. It needs a decision on who watches and how often.

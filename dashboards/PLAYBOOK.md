# Feature adoption dashboard: the playbook

How to build one adoption dashboard for any RentOk feature, the same way every time.

The method on top comes from the Autopay dashboard work: a feature card, first step versus habit, open questions on the page, and sums that stop a refresh. The scripts underneath come from the Reviews and Tasks dashboards: one spec per feature, one build script, one check script. Codex's review of all three (`reviews/codex-review-2026-12-08.md`) added the rules marked *Codex*.

Agreed 8 Dec 2026, Sanchay: "its method, my scripts".

## The goal every dashboard serves

Every eligible active property uses the feature.

- **Active property:** Rs 100 or more collected in the last 90 days.
  - This is Metabase card 1480. It leaves out test, deleted and locked properties, the demo property and RentOk's own plans account.
  - Every current count starts from card 1480, through the `{{#1480-active-rentok-properties-base}}` tag. A dashboard that counts from another base cannot be compared with the rest (*Codex*).
- **Readers:**
  - Sanchay (product), Srijan (CEO) and Nimit (CTO) read the top of the page.
  - Customer success and portfolio managers work the lists.

## Three stops, and nothing else waits on him

1. **The feature card and every definition.** He approves the whole set, not only the goal.
2. **The question list and the words, before building.** If the build changes a dashboard or cards that already exist, list them here by id and get one yes for the whole list. New cards the build creates, and later runs on those same cards, are covered by that yes. An existing card not on the list needs its own yes.
3. **The finished page.** It goes to him as a link only, after the checks pass and Codex has reviewed it.

Between stops, work without asking.

## Step 1. Fill the feature card from code and data

Read released code (`origin/master`) and query production read-only. Write the card before asking him anything.

Mark every line with where its answer came from: **code** (file:line), **data** (the query and its number), **his decision**, or **open**. Facts need code or data. The goal, the target, the harms that matter and how RentOk earns are his decisions: bring each with your pick, never dressed as a fact.

| Line | What to write | Example: Tasks |
|---|---|---|
| Who counts | The unit of the headline: property, owner account, tenant | Active property |
| Who can use it | The real chance to use it, not just "every property" | Any active property with a team |
| The switch | What the owner turns on | A task schedule |
| First use | The first time a person does the thing | First task submitted |
| The habit | Use that repeats | Tasks submitted in 3 of the last 4 months |
| How use ends | How use ends, and whether a reason is recorded | No submit for 31 days; no reason recorded |
| Rows the product makes by itself | Anything created whether or not a person acts | One task row per run, per room or team member |
| Proof | What proves a real person acted, and whether it is verified | Link submitted; no login (issue 8738) |
| Variants | Kinds that behave differently | Owner checklist, daily room cleaning |
| Money | How RentOk earns from it: a fee, keeping owners, a partner cut | Keeping owners |
| Harms (guardrails) | What must not get worse as use grows | Floods of task rows nobody gets |
| Target | A number he is 60 to 70% sure of | Asked at stop 1 |

### Rules for the card

- **The adoption event is a proven result the feature caused.** For a feature a person works (Tasks, Reviews) it is something a person did. For a feature that runs by itself once set up (a monthly auto-debit, a scheduled reminder) it is the run that succeeded, kept apart from the setup. It is never a setting, a schedule or a row created whatever the outcome (*Codex*).
  - Name it for what the data proves. "Task link submitted" is right. "Completed by the team" is wrong until the submitter is verified.
- **Rows the product makes are shown apart from use.**
  - Call them "rows created", never "sent", unless delivery is recorded per person.
  - Example: Tasks creates rows for inactive team members but messages only active ones.
- **Repeat use is counted against each chance to use it**, unless the feature is monthly by nature.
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
   - **Every eligible property is in this table**, including "never set up", with its portfolio manager and next action. Without them, customer success cannot work the gap (*Codex*). Properties that are not eligible are counted once at the top with the reason, not listed.
   - It has the owner search, and the Level filter for recurring features.
9. **Related features**, kept out of the levels. Example: assets and move-in checklists on the Tasks page.
10. **What this page cannot show yet.** Each gap names its fix and its issue number.
11. **Open questions.** Each one has a pick, the options and who decides.
12. **Words on this page.** One glossary. A word has one meaning across every dashboard.

### Who is eligible, and which shape of use

Card 1480 is the outer population. Inside it, count only those with a real chance to use the feature, and show the rest as **not eligible**, never as "never set up".

When the chance is read from RentOk's own records of the need (a complaint recorded, a bill raised), the excluded group may still have the need outside RentOk. Then do not call it not eligible: name it for what is true, show it with its size (properties and tenants), and say what it may hide. Example: the complaint bot counts properties where complaints already reach RentOk; 3,707 active properties with 6 or more tenants had no complaint recorded in 90 days, and their tenants still have problems.

Count every way the need is met today, not only the self-serve one. A complaint a manager types in for a tenant who phoned is a chance the bot missed, so it stays in the denominator.

Pick one shape of use on the feature card:

| Shape | When | How use is counted |
|---|---|---|
| Recurring by calendar | The need comes every month (rent, tasks) | The seven levels below |
| Each time the need comes up | The need comes when something happens (a complaint, a move-out) | Share of chances where the feature was used, by month |
| Once per person | Done once and finished (KYC, a signed agreement) | Share of eligible people who finished, and how long it took |

Never put a once-per-person feature through the seven levels: a finished KYC would show as Dormant.

### Levels (recurring features only)

Every eligible property gets exactly one level. Use the same seven shapes for every recurring feature, with the feature's own event:

| Level | Rule |
|---|---|
| Power | Used in 3 of the last 4 months, one of them the last 30 days |
| Regular | Used in the last 30 days, and in 2 of the last 4 months |
| Light | Used in the last 30 days only |
| Slipping | Last used 31 to 60 days ago |
| Dormant | Used before, nothing in 60 days |
| Set up, never used | Switched on, no use ever |
| Never set up | Not switched on |

There is no minimum volume (Sanchay, 8 Dec, on Reviews: "Drop it").

### Numbers and charts

- **Numbers first, with the share beside them** (Sanchay, 8 Dec: "numbers make more sense").
- **One counting unit per card**, stated in its title.
- **Charts for questions, tables only for lists.**
  - No chart with two vertical axes.
  - No red for "not reached yet".
- **History rebuilds the active and eligible population for each period.** Using today's active properties for last month drops properties that left and can show growth when use fell. A chart of today's properties over time is allowed only under its own title, "properties active today, over time" (*Codex*).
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
4. In `spec.js`, change `FACTS`, the per-property facts (one `lvl` per property for a recurring feature; the eligible flag and the share of chances or the finished flag for the other two shapes). Then change the cards in `NEW`, the notes in `NOTE`, the titles in `TITLE` and the `layout`.
5. Keep `BASE`, `OWN`, `PM` (portfolio manager), the owner search clause and the Sales Hub filter as they are. Keep the Level filter for a recurring feature only.
6. Run `node verify.js specs/<feature>` until it prints `ALL OK`. It checks the SQL in the spec before anything is written.
7. Run `node build.js specs/<feature>`. It stops with an error if the dashboard update fails.
8. Open the live dashboard and compare it with the spec: every card present, titles, filters wired, Sales Hub filter on every card that should have it. `verify.js` does not read the live dashboard or catch a card missing the Sales Hub tag yet (issue 2 in this repo).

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

Every spec's `checks()` proves at least these. `verify.js` does not yet refuse a spec that leaves one out (issue 2), so check the list by hand.

- The headline equals the chain step.
- "In Sales Hub" plus "not in Sales Hub" equals all.
- The owner search returns that owner.
- The working table's row count equals the eligible base, and eligible plus "not eligible" equals the card 1480 count (for a feature counted per person, the matching person count).
- Each action list's gap matches the headline's gap.
- Groups never overlap.

For a recurring feature, also:

- The headline equals the sum of its levels, and the habit count equals the Power level.
- The Level filter returns exactly that level's properties.

A check that only compares two cards built on the same assumption proves nothing about the assumption. One check per spec should compare against an independent count: card 1480, or the product's own table.

### Traps already paid for

- **Metabase times out at 60 seconds.** Put big intermediate sets in `MATERIALIZED` CTEs, and limit joins to the base first.
- **Tabs.** A dashboard that has tabs must keep one. Sending `tabs: []` gives a 400.
- **The API returns at most 2,000 rows.** A check that counts a table by fetching it gets 2,000. Wrap the query in `SELECT COUNT(*) FROM (...) z` instead. The page also shows only 2,000 rows, so say on the card that a download gives all of them.
- **Live data moves during a run.** A check that compares two cards fetched minutes apart can be off by one. Put both sides in one query.
- **`codex exec` hangs on a closed terminal.** It waits for input. Run it with `< /dev/null`.
- **Portfolio manager.** It comes from Sales Hub tenant rows in the plans account (`pg_id` `Rt7Oa2L3A4PiHb0NvSh2rQvods93`), linked by `firebase_id` = the owner's property id. Yearly user groups show as "not assigned".
- **The portfolio-manager lookup can time out.** The version in the Tasks and Reviews specs joins every tenant to a property by `id::text = firebase_id`; on a page with heavier cards (the complaint bot, 9 Dec 2026) four cards hit the 60-second limit. Fix: first take only the plans account's live tenants with a uuid-shaped `firebase_id` into their own `MATERIALIZED` CTE, then join that small set to `property`. Cards went from timing out to 2 to 3 seconds. Copy `PM` from `specs/complaint-bot/spec.js`.
- **Owner name.** It is the `company_name`, else `owner_name`, else `pg_name` of the owner's first property. Rows group by name, so one owner's accounts sit together. The account count is always shown.

## Money and scheduled features

Read this before the first query for any feature that runs on a schedule (rent reminders, auto-debits, recharges). The second table applies only when money moves. Each rule below is a mistake the Autopay dashboard (264) made and then measured. Its queries are the worked example: `rentok-backend/docs/autopay/cards/`.

**Every scheduled feature**

| Rule | Why | Autopay example |
|---|---|---|
| Count the thing the habit is about, once | Attempts and retries inflate failure | One rent cycle per tenant per month, not each debit try |
| Group by the period the thing is for, not the day the job ran | Jobs run before the period starts | Rent for December triggers on 30 Nov; group by `due_cycle_month` |
| Read the outcome from what actually happened (the money, the bill, the reply), never from the job's status alone | A job is skipped for many reasons, including "already paid" | Status 3 (skipped) hid 956 of 1,268 cycles that were paid another way |
| Rebuild past state from an event log, and check a second source | Some transitions leave no event | 696 mandates went live with no ACTIVE event; `end_date` is set only on activation |
| Split every state that behaves differently | A paused setup does nothing | Live, paused in the RentOk app, paused in the UPI app |
| Filter by when it happened, in India time, with an upper bound | Columns mix UTC and IST; backdated rows exist | `paid_date` is IST, `created_at` is UTC |
| One row per person per period | Replaced records double count | A replaced mandate gave 160 duplicate tenant-months |

**Only when money moves**

| Rule | Why | Autopay example |
|---|---|---|
| Count split payments as one thing | A large amount is taken in parts | "Collected" needs every part; some parts is "Part by autopay" |
| Use the amount the bank confirmed | Schedule amounts are often an upper limit | `amount` on the schedule is the mandate limit; use the gateway's `payment_amount` |
| Keep setup money apart from the habit | Money at setup is the first step | "Paid at setup", "Monthly auto-debit", "Setup leftover" |

## When a review says something is wrong

1. Check each claim against the code or the data before changing anything.
2. Fix every claim that is true and changes what the page says: a wrong number, a wrong label, a broken filter, a query that fails, an action list that points at the wrong people. Fix these even when they touch 0 rows today.
3. For a claim that is only about size (a double count, a missed edge case), measure it. Fix it if it moves a number someone reads; otherwise write it down with its count.
4. After fixing, rerun `verify.js`, then `build.js`, then check the changed cards on the live dashboard. That is a check of your fixes, not a new review.
5. Stop reviewing when a round brings no true claim of kind 2 and every claim of kind 3 is measured. Another round after that only repeats itself.

## Step 4. Review, then hand over

1. Run `verify.js`.
2. Run a cold Codex review from a different model family. Give it the code and results, never your conclusions, and tell it not to soften anything:

   ```
   codex exec -m gpt-5.6-sol -s read-only -C dashboards --add-dir <pack> -o reviews/codex-review-<date>.md "<brief>" < /dev/null
   ```

3. Check each Codex claim against code or data before acting on it. Record which ones you agree with and why.
4. Send him the link, the checks line, and the one question only he can answer.

## Not in this playbook yet

- **A daily live page outside Metabase.** The Autopay page's kit is in `rentok-backend/docs/autopay/artifact/`: `build_snapshot.py` turns exported cards into one data file the page reads, refreshed by a 07:00 scheduled task. That task runs on one laptop, so it needs a home before team use.
  - Trap, found 10 Dec 2026: a saved-rows source must name a collection, an odd number of path parts. `data/decisions` is read as one document, so decisions recorded on the page never showed (Autopay and complaint bot pages both). Use `data/team/decisions`, and write each decision to `data/team/decisions/<question id>`. Checked on screen: question 1 then read "Decided: B".
- **Alarms.** Nobody is told when a habit number falls. It needs a decision on who watches and how often.

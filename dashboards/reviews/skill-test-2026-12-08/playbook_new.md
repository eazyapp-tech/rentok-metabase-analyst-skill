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
- The habit count equals the Power level.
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
- **`codex exec` hangs on a closed terminal.** It waits for input. Run it with `< /dev/null`.
- **Portfolio manager.** It comes from Sales Hub tenant rows in the plans account (`pg_id` `Rt7Oa2L3A4PiHb0NvSh2rQvods93`), linked by `firebase_id` = the owner's property id. Yearly user groups show as "not assigned".
- **Owner name.** It is the `company_name`, else `owner_name`, else `pg_name` of the owner's first property. Rows group by name, so one owner's accounts sit together. The account count is always shown.

## Money and scheduled features

Read this before the first query for any feature that takes money or runs on a schedule: Autopay, e-NACH, rent reminders, recharges. Each rule below is a mistake the Autopay dashboard (264) made and then measured. Its queries are the worked example: `rentok-backend/docs/autopay/cards/`.

| Rule | Why | Autopay example |
|---|---|---|
| Count the thing the habit is about, once | Attempts and retries inflate failure | One rent cycle per tenant per month, not each debit try |
| Group by the period the thing is for, not the day the job ran | Jobs run before the period starts | Rent for December triggers on 30 Nov; group by `due_cycle_month` |
| Read the outcome from the money or the bill, never from the job's status alone | A job is skipped for many reasons, including "already paid" | Status 3 (skipped) hid 956 of 1,268 cycles that were paid another way |
| Use the amount the bank confirmed | Schedule amounts are often an upper limit | `amount` on the schedule is the mandate limit; use the gateway's `payment_amount` |
| Rebuild past state from an event log, and check a second source | Some transitions leave no event | 696 mandates went live with no ACTIVE event; `end_date` is set only on activation |
| Count split payments as one thing | A large amount is taken in parts | "Collected" needs every part; some parts is "Part by autopay" |
| Split every state that collects differently | A paused mandate collects nothing | Live, paused in the RentOk app, paused in the UPI app |
| Filter by when it happened, in India time, with an upper bound | Columns mix UTC and IST; backdated rows exist | `paid_date` is IST, `created_at` is UTC |
| One row per person per period | Replaced records double count | A replaced mandate gave 160 duplicate tenant-months |
| Keep setup money apart from the habit | Money at setup is the first step | "Paid at setup", "Monthly auto-debit", "Setup leftover" |

## When a review says something is wrong

1. Measure each claim on production data before changing anything.
2. Fix every claim that moves a number on the page.
3. Write down, with its count, each claim that measured 0 or too small to matter, and stop there.
4. Never run another review round to feel safer. A round that finds only 0s is the signal you are done.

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
- **Alarms.** Nobody is told when a habit number falls. It needs a decision on who watches and how often.

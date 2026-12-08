---
name: adoption-dashboard
description: Use when someone at RentOk asks whether a feature is being adopted, asks for an adoption dashboard or adoption numbers for any feature (Autopay, Reviews, Tasks, KYC, complaint bot, electricity meters, a roadmap "Adopt" row), wants a Metabase dashboard of who uses a feature and who to act on, or asks to fix or rate an existing feature dashboard.
---

# Adoption dashboard

## Overview

One way to measure whether a RentOk feature is being adopted, for any feature, ending in a Metabase dashboard the team can act on. The hard part is never the charts. It is deciding what counts as use, from code and data, before a single card exists.

The method and the scripts live beside this skill, in the same repo:

```bash
L="$(readlink ~/.claude/skills/adoption-dashboard)"; D="$(dirname "$L")/../dashboards"
test -f "$D/PLAYBOOK.md" && cat "$D/PLAYBOOK.md" || echo "Not installed as a link to the rentok-metabase-analyst-skill clone. Install: ln -s <clone>/skill/adoption-dashboard ~/.claude/skills/adoption-dashboard (absolute path)"
```

Read `PLAYBOOK.md` whole before the first query. It holds the feature card, the question order, the seven levels, the spec format, the checks and the traps. This file is only the contract around it.

## The contract

| Moment | What you do | What waits on Sanchay |
|---|---|---|
| Start | Name the feature, read its roadmap line if it has one, read released code (`origin/master`) and query production read-only | Nothing |
| Stop 1 | The filled feature card: who is eligible, the shape of use, every definition. Each line marked code (file:line), data (query and number), his decision (with your pick) or open | He approves the whole set, and decides the goal and the target |
| Stop 2 | The question list and the words, in the playbook's order, plus the ids of any existing dashboard or cards the build will change | One yes for the list and the build |
| Build | `node verify.js specs/<feature>` until `ALL OK`, then `node build.js specs/<feature>`, then compare the live dashboard with the spec, then a cold Codex review | Nothing |
| Stop 3 | The link, the checks line, and the one question only he can answer | His read |

Between stops, do not ask. Inside a stop, bring one question at a time with your pick and one line of why.

## Before any write to Metabase

- Creating a new dashboard or card in collection 4 (his) or the one he names is part of the build he approved at stop 2.
- Changing a card or dashboard that already exists needs it on the list he approved at stop 2. A card that is not on that list needs its own yes. Back up first (`build.js` backs up its own dashboard).
- Never use a stored Metabase password from a config file. `mb.js` reads `METABASE_USER_EMAIL` and `METABASE_PASSWORD` from the environment, which the person sets. Without them, use the person's signed-in browser and Metabase's own API (`PUT /api/card/<id>`).

## Quick reference

| Question | Answer |
|---|---|
| Base for every count | Card 1480, active properties (Rs 100+ collected in 90 days); inside it, only the eligible, the rest shown as "not eligible" |
| Adoption event | A proven result the feature caused: a person's action, or a successful automatic run kept apart from setup. Never a setting or a row made whatever the outcome |
| Shape of use | Recurring by calendar, each time the need comes up, or once per person; pick one on the feature card |
| Levels | Recurring features only: Power, Regular, Light, Slipping, Dormant, Set up never used, Never set up; they add up to the eligible base |
| Funnel | Only if each step counts those who passed every step before; else "steps" |
| Charts | Numbers first with the share beside them; one axis; no red for "not reached yet" |
| Done | `verify.js` prints `ALL OK` (not "QUERY OK, FULL CHECKS SKIPPED"), the live dashboard matches the spec, Codex reviewed, every true claim fixed |
| Money or scheduled features | Read the playbook section "Money and scheduled features" before the first query |

## Common mistakes (each one happened)

| Mistake | Fix |
|---|---|
| 12 of 13 cards built as tables | Charts for questions, tables only for lists |
| "On autopay" hid three states, two of which collect nothing | Split every state that behaves differently (live, paused here, paused elsewhere) |
| Counted attempts, so success looked like 36% | Count the thing the habit is about (a rent cycle, a complaint), once |
| Grouped by the date the job ran, so November showed December's rent | Group by the period the thing is for |
| Read a status of "skipped" as "unpaid" | Read the outcome from the money or the bill, not the job's status |
| Took the mandate's upper limit as the amount collected | Use the amount the bank or gateway confirmed |
| Called separate steps a funnel | Nest the steps, or call them steps |
| Asked him only the goal, then got the definitions wrong | Stop 1 approves every definition, not only the goal |
| Counted every active property, so a feature nobody could use looked unadopted | Count the eligible only; show the rest as not eligible |
| Two dashboards gave one word two meanings | One base (card 1480), one glossary across dashboards |
| Kept fixing review findings round after round | Fix every true claim that changes what the page says, even at 0 rows; measure size-only claims; stop when a round brings neither |

## When not to use

- A one-off number in chat ("how many owners use Tasks?"): answer it with the rentok-metabase-analyst skill.
- A dashboard about money owed or collected that is not about a feature's adoption: that is a finance report.

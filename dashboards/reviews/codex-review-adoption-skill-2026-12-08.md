The discovery description passes: both “is KYC being adopted?” and “build an adoption dashboard for the complaint bot” directly match [SKILL.md:3](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/skill/adoption-dashboard/SKILL.md:3). The broader analyst skill may also match, but its routing line provides a valid fallback.

1. **The denominator is wrong for many features.** [PLAYBOOK.md:11](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:11), [PLAYBOOK.md:83](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:83), [README.md:20](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/README.md:20)  
   Concrete failure: every active property is forced into the dashboard and seven levels. KYC may apply only to tenants reaching a KYC step; complaint-bot adoption requires a complaint opportunity. Ineligible properties become “Never set up,” producing a false low adoption rate and false action lists.  
   Fix: keep card 1480 as the outer RentOk population, but define the eligible unit and opportunity for each feature. Exclude or separately show “not eligible.”  
   Confidence: 99%.

2. **The universal seven levels contradict opportunity-based measurement.** [PLAYBOOK.md:54](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:54), [PLAYBOOK.md:83](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:83), [SKILL.md:46](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/skill/adoption-dashboard/SKILL.md:46)  
   Concrete failure: KYC completed once becomes “Dormant” after 60 days. A complaint bot with no complaints cannot become Power even if it handled every available complaint. Calendar-month levels are invalid for one-time or irregular features.  
   Fix: choose among recurring-calendar, opportunity-based and one-time lifecycle models. Use the seven levels only for recurring features where they fit.  
   Confidence: 100%.

3. **“A person did it” excludes successful automation.** [PLAYBOOK.md:49](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:49), [SKILL.md:44](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/skill/adoption-dashboard/SKILL.md:44)  
   Concrete failure: scheduled reminders and automatic debits can deliver value without a repeated human action. The rule would classify a functioning automation as unused.  
   Fix: define adoption as a verified value event attributable to the feature. For automation, separate setup from successful execution or delivery.  
   Confidence: 98%.

4. **The write-approval contract is impossible to follow for existing dashboards.** [SKILL.md:35](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/skill/adoption-dashboard/SKILL.md:35), [PLAYBOOK.md:20](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:20), [PLAYBOOK.md:109](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:109)  
   Concrete failure: the skill requires approval for every existing card change, every time. The playbook says nothing else waits on Sanchay and runs one bulk update. An agent cannot obey both.  
   Fix: at Stop 2, list the exact existing dashboard and cards that will change and get one batch approval. Any later-added card requires another approval.  
   Confidence: 99%.

5. **Stop 1 demands evidence that cannot exist.** [SKILL.md:26](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/skill/adoption-dashboard/SKILL.md:26), [PLAYBOOK.md:32](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:32)  
   Concrete failure: every definition supposedly needs both a `file:line` and a query result, but the goal, target, harms and how RentOk earns are product decisions. An agent must fabricate evidence or leave them unsettled.  
   Fix: label each answer as code evidence, data evidence, product decision or unresolved. Require only the relevant evidence type.  
   Confidence: 98%.

6. **Skill path resolution works only for an absolute symlink.** [SKILL.md:12](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/skill/adoption-dashboard/SKILL.md:12)  
   Concrete failure: an absolute symlink resolves correctly. A relative symlink is resolved from the current working directory, not from `~/.claude/skills`. A copied skill falls back to `~/.claude/dashboards`, so `PLAYBOOK.md`, `build.js`, `verify.js` and `mb.js` cannot be found.  
   Fix: either package the playbook and scripts inside the skill, or explicitly require an absolute symlink and fail with a clear installation error. Resolve relative links from the symlink’s containing directory if they must be supported.  
   Confidence: 100%.

7. **The README’s new-dashboard instruction breaks both commands and can overwrite Tasks cards.** [README.md:15](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/README.md:15), [build.js:5](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/build.js:5)  
   Concrete failure: deleting `built.json` causes `spec.js`, `build.js` and `verify.js` to fail during startup. Merely changing the dashboard ID while retaining copied card IDs updates the existing Tasks cards.  
   Fix: require `built.json` to be replaced with `{"did": <new id>, "ids": {}}`, matching the playbook. Remove both current alternatives.  
   Confidence: 100%.

8. **A failed dashboard update exits successfully.** [build.js:24](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/build.js:24)  
   Concrete failure: a non-200 dashboard update is printed, then `built.json` is written and the process exits 0. Cards can be changed while layout and filters remain stale.  
   Fix: throw on any non-200 response before writing `built.json`.  
   Confidence: 100%.

9. **`ALL OK` does not verify the live dashboard.** [PLAYBOOK.md:143](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:143), [verify.js:4](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/verify.js:4)  
   Concrete failure: `verify.js` runs SQL from local `spec.js`. It never fetches the saved cards or dashboard, so stale SQL, missing cards, failed layout, wrong titles, notes, visualizations and broken filter mappings can coexist with `ALL OK`.  
   Fix: use the current verifier as a pre-build SQL gate, then add a post-build comparison against the live dashboard and saved cards.  
   Confidence: 100%.

10. **The Sales Hub verification claim is false.** [PLAYBOOK.md:115](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:115), [README.md:10](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/README.md:10), [verify.js:11](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/verify.js:11)  
    Concrete failure: a card missing `{{saleshub}}` is run only unfiltered. The verifier treats the missing filter tag, exactly the defect it should catch, as “not applicable.”  
    Fix: declare explicit exempt cards and fail when any other layout card lacks the Sales Hub tag.  
    Confidence: 100%.

11. **`ALL OK` can mean that required checks never ran.** [PLAYBOOK.md:145](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:145), [verify.js:14](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/verify.js:14)  
    Concrete failure: supplying `[keys]` skips `S.checks` and still prints `ALL OK`. An empty custom `checks()` also passes. The verifier does not enforce the promised minimum checks, independent count, action-gap checks or group non-overlap.  
    Fix: reserve `ALL OK` for a complete run with named mandatory assertions. Targeted runs should print `QUERY OK, FULL CHECKS SKIPPED`.  
    Confidence: 100%.

12. **Named collections are ignored for new cards.** [PLAYBOOK.md:124](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:124), [build.js:13](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/build.js:13)  
    Concrete failure: the playbook permits another collection, but `build.js` always creates cards in collection 4. Dashboard and cards can be scattered across collections.  
    Fix: store `collectionId` in the spec or derive it from the dashboard.  
    Confidence: 100%.

13. **The build order contradicts itself and writes before verification.** [README.md:17](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/README.md:17), [PLAYBOOK.md:128](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:128), [SKILL.md:28](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/skill/adoption-dashboard/SKILL.md:28)  
    Concrete failure: README says verify then build; the skill and playbook say build then verify. Build-first mutates live cards before their SQL passes.  
    Fix: define three gates: local SQL verification, approved build, live-dashboard verification.  
    Confidence: 100%.

14. **The money section incorrectly applies Autopay rules to all scheduled features.** [PLAYBOOK.md:171](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:171)  
    Concrete failure: rent reminders are told to follow bank-confirmed amounts, split-payment and mandate-state rules. Those fields and states do not exist for a non-money scheduled feature.  
    Fix: separate “all scheduled features” from “money-moving features only.”  
    Confidence: 99%.

15. **The review rule suppresses real defects.** [PLAYBOOK.md:188](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:188), [SKILL.md:65](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/skill/adoption-dashboard/SKILL.md:65)  
    Concrete failure: wrong labels, broken future-data branches, authorization problems, invalid actions and broken filters can affect zero rows today. “Too small to matter” has no threshold. “Never run another review round” also prevents regression review after fixes.  
    Fix: assess correctness, severity and current numeric impact separately. Fix semantic, runtime, security and actionability defects regardless of current row count; rerun targeted verification after changes.  
    Confidence: 100%.

16. **The default growth view is survivorship-biased.** [PLAYBOOK.md:61](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:61), [PLAYBOOK.md:104](/Users/eazypg/projects/rentok-metabase-analyst-skill-adoption/dashboards/PLAYBOOK.md:104)  
    Concrete failure: using today’s active properties for last month removes churned properties and inserts properties that may not have been active or eligible then. It can show growth when adoption fell. A label does not make the comparison valid.  
    Fix: rebuild the active and eligible population as of each historical period. Keep “among properties active today” only as a separately named current-population view.  
    Confidence: 96%.

The three scripts pass `node --check`; that proves syntax only. No Metabase writes or live queries were run.

**Verdict: usable after fixes.** Findings 1, 2, 4, 7, 8, 9, 11 and 15 block use now.

## What we did with each finding (8 Dec 2026, checked against the code before acting)

| # | Verdict | Action |
|---|---|---|
| 1 | Agree | Card 1480 stays the outer population; each feature counts its eligible only and shows the rest as "not eligible" (PLAYBOOK "Who is eligible", working table, checks) |
| 2 | Agree | Three shapes of use (recurring, per chance, once per person); the seven levels for recurring features only |
| 3 | Agree | Adoption event is a proven result the feature caused; automatic runs count, kept apart from setup |
| 4 | Agree | Stop 2 lists existing dashboards and cards by id for one yes; later additions need their own |
| 5 | Agree | Each card line marked code, data, his decision or open |
| 6 | Agree | Path command now fails with an install message unless the skill is an absolute link to the clone |
| 7 | Agree, confirmed at build.js:5 and specs/tasks/spec.js:232 | README fixed: replace built.json with a new did and empty ids, never delete it |
| 8 | Agree, confirmed at build.js:24-26 | build.js now throws on a failed dashboard update before writing built.json |
| 9 | Agree, confirmed | Not fixed in code: needs a live read of every card; manual live check added to the steps; filed |
| 10 | Agree, confirmed at verify.js:11 | Not fixed in code: a strict rule could fail the Reviews and Tasks specs, which cannot be rerun here without Metabase sign-in; filed |
| 11 | Agree, confirmed at verify.js:15 | A targeted run now prints "QUERY OK, FULL CHECKS SKIPPED"; enforcing minimum checks filed with 9 and 10 |
| 12 | Agree, confirmed at build.js:13 | collection_id now comes from the spec's collectionId, default 4 |
| 13 | Agree | One order everywhere: verify, build, check the live dashboard |
| 14 | Agree | Money section split: every scheduled feature, and only when money moves |
| 15 | Agree | Review rule rewritten: fix every true claim that changes what the page says even at 0 rows; measure size-only claims; rerun checks after fixes |
| 16 | Agree in part | History rebuilds the population per period; a chart of today's properties over time stays allowed under its own title |

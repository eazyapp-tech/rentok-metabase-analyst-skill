# Fix verdict

1. **Done correctly.** Both working tables start from every active property, provide a next action, and include the lowest level.

   - Tasks: `specs/tasks/spec.js:122-127,229`
   - Reviews: `specs/reviews/spec_add.js:58-67,94-96`
   - Tasks results verify 7,855 total properties and all 7,751 `Never set up` properties: `PACK/tasks-results.txt:116-117`.
   - Reviews has no equivalent total-count check, but its SQL is correct.

2. **Done correctly.** Visible Tasks measures now say “task rows created,” not “sent.” Internal names such as `sent30` remain but are not displayed.

3. **Done wrongly.** The caveat was added, but the headline still says “the team completed” and attributes submissions to “the team,” although the submitter is not verified.

   - `specs/tasks/spec.js:61`
   - `specs/tasks/spec.js:149`
   - `specs/tasks/spec.js:174`
   - `specs/tasks/spec.js:186-190`

   The truthful wording is “someone submitted a task link.”

4. **Done wrongly.** Dashboard wording uses “3 of the last 4 months,” but verification output still calls it “every month.”

   - `verify.js:26`

6. **Done correctly.** Reviews presents separate steps and explicitly says they are not a funnel.

   - `specs/reviews/spec.js:42-47`
   - `specs/reviews/spec.js:105`

7. **Done correctly.** The Reviews tenant percentage restricts both sides to tenants active today. Monthly coverage does the same and no longer caps impossible percentages at 100%.

   - `specs/reviews/spec_add.js:20,32-33`
   - `specs/reviews/sql.js:96-101`

8. **Done wrongly.** Only the percentage column says `not measurable yet`. The adjacent `Still submitting next month` count still shows `0` for an unfinished month, so the same row says both “zero retained” and “not measurable.”

   - `specs/tasks/spec.js:112-115`

   The supplied results do not expose this branch because only the first six rows are printed: `PACK/tasks-results.txt:53-56`.

9. **Done correctly.** Both dashboards label historical comparisons as being among properties active today.

   - `specs/reviews/spec.js:157`
   - `specs/reviews/spec_add.js:79-80`
   - `specs/tasks/spec.js:149-150,157,192`

11. **Done wrongly.** All supplied filter values now return text, but “never blank” is not guaranteed. When WhatsApp properties exist but there is no app-only row, the `ELSE` branch concatenates a `NULL` app response rate and the whole sentence becomes blank.

   - `specs/reviews/spec_add.js:34-38`
   - Current results happen to be nonblank: `PACK/reviews-results.txt:37-40`.

**Daily notices: done wrongly.** The cards are placed correctly and current results show the intended split: Power 8 versus 25 with notices, heard 45 versus 67, tenants 72 versus 168. But the classifier does not identify which schedule created a campaign. It labels every campaign from a one-question template as a notice whenever that template has an active daily schedule today.

- `specs/reviews/sql.js:7-20`
- `specs/reviews/spec_add.js:14-17`

A manually sent survey using that template is wrongly excluded, and historical headline numbers can change merely because the schedule is switched on or off today.

# New bugs introduced

## Major: Reviews’ working table now combines incompatible populations

`FACTS` excludes daily notices, but the property table’s `Asked, no answer` query includes every campaign. It also treats any answer from the same tenant and property as answering every campaign because it never matches the answer to `c.campaign_id`.

- `specs/reviews/spec_add.js:59-67`

A property can therefore be `7 Never sent` under the new definition while still showing tenants under `Asked, no answer`. An answer to one survey can also erase another unanswered survey.

## Major: the notice anti-join uses an unsafe identifier

The exclusion propagates notice status through `campaign_id` alone.

- `specs/reviews/sql.js:7-20`

That identifier is timestamp-generated rather than a database primary key. Concurrent campaigns can share it, causing an ordinary survey to be excluded because an unrelated notice has the same value. Notice classification should use the campaign’s template and property, preferably the question metadata for result rows.

## Moderate: the Reviews owner-filter check can pass when filtering is broken

`verify.js:23` was weakened from checking every returned row to checking whether any row matches Navkar. Returning every owner would now pass as long as one Navkar row exists.

`PACK/reviews-results.txt:152` proves only that one of two rows matched.

## Moderate: `ALL OK` does not test the new notice logic

No assertion checks:

- excluded count versus with-notices count;
- the three with-notices cards across Sales Hub filters;
- notice exclusion from the levels and steps;
- the current-active-tenant population;
- Reviews table completeness;
- a nonblank lever for both missing-channel cases.

The comparisons at `verify.js:17-26` mostly compare cards derived from the same shared assumptions.

## Moderate: the submitted-task check proves almost nothing

`specs/tasks/spec.js:245` checks only that the submitted count is nonnegative. Any wrong nonnegative value passes. It is not compared with the task-kind, trend or weekly totals.

No SQL execution errors appear in either supplied result file. Both end in `ALL OK`, but the checks above explain why that verdict is not sufficient.
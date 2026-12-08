# Daily refresh of the feature adoption pages

One Claude desktop scheduled task, `feature-adoption-pages-daily-refresh`, runs every morning at about 7:15 to 7:30 AM IST so the pages show today's numbers by 8 AM.

It needs the Mac awake and the Claude desktop app open. If the Mac is asleep, the run is skipped and each page keeps yesterday's numbers; its "Numbers as of" date shows that, and the page marks the data stale after 48 hours.

## What one run does

1. `cd ~/projects/rentok-metabase-analyst-skill/dashboards && zsh artifacts/refresh.sh kyc tasks reviews addons > artifacts/refresh_run.txt`
   For each feature this runs the full `verify.js` check against production (read only, through `mb.js`, which signs in with the `METABASE_USER_EMAIL` and `METABASE_PASSWORD` environment variables, set in ~/.zshrc; the Claude shell loads them). Only if every check passes does it replace `artifacts/<feature>/snapshot.json`. A failed check keeps yesterday's file and writes `FAILED` in `artifacts/refresh_run.txt`.
2. For each feature whose `snapshot.json` was written in this run (refresh_run.txt says `OK`):
   - `upload_asset` the file to the feature's artifact (slugs in `artifacts/slugs.json`), name `snapshot.json`.
   - `db_get datasets/snapshot` for its version, then `db_write update datasets/snapshot` with `ifVersion`, setting `source.url` to the new asset url and `updated.at` to the snapshot's `at`.
3. Report one line per feature: OK with the check count, or FAILED with the first failing check from `artifacts/<feature>/verify_last.txt`.

Nothing else is written. The page files (`files/index.html`, `files/lib.js`, `files/cards.js`) change only when a dashboard's spec changes; then run `node artifacts/page.js specs/<feature>` and write the three files again by hand.

## The task's prompt

```
Refresh the four feature adoption pages (KYC, Tasks, Reviews, Add-ons).
1. Run: cd ~/projects/rentok-metabase-analyst-skill/dashboards && zsh artifacts/refresh.sh kyc tasks reviews addons > artifacts/refresh_run.txt
   (it can take 15 minutes; run it in the background and wait for it to finish).
2. Read artifacts/refresh_run.txt. For each feature marked OK: upload artifacts/<feature>/snapshot.json with
   upload_asset to the slug in artifacts/slugs.json (name snapshot.json); db_get datasets/snapshot on that slug;
   db_write op update on datasets/snapshot with ifVersion from the read, data {source: {kind: "file", url: <new asset url>,
   name: "snapshot.json", format: "json"}, updated: {at: <the "at" field of the snapshot file>, by: "daily refresh after checks pass"}}.
   Send one db_write at a time.
3. For a feature marked FAILED, change nothing on its page and note the first BAD line of artifacts/<feature>/verify_last.txt.
Rules: read only on production data. Never read or use any saved Metabase password or saved CleverTap keys; mb.js uses the
METABASE_USER_EMAIL and METABASE_PASSWORD environment variables. Never touch the Autopay page (slug 07dc003b-...) or its
schedule. Never change a Metabase dashboard or card. End with one line per feature.
```

Created 9 Dec 2026 at 01:30 IST (cron 15 7 * * *; the app adds up to 15 minutes). Runs start in the default permission mode and may pause to ask: open the task in the app once and click "Run now" so it learns the approvals.

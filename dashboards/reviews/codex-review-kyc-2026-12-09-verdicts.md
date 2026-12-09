# My verdicts on the Codex review of the KYC dashboard (266), 9 Dec 2026

Codex rated the page 2/10 (`codex-review-kyc-2026-12-09.md`). Each point, what I decided and what changed.

| # | Codex said | Verdict | What changed |
|---|---|---|---|
| 1 | Past adoption drops when a tenant's status changes today | Agree | Property adoption now counts every successful check, whatever the tenant's status today. Tenant coverage stays on tenants living there now. |
| 2 | Levels ignore how many tenants are verified; no backlog list | Partly agree | Levels stay about habit (Sanchay's headline). Added a "% verified" column and a list for properties verifying but with fewer than half of 10 or more tenants verified. |
| 3 | Rs 16.3 lakh left on the table is invented | Partly agree | Now valued at Sanchay's average Rs 49 a credit (8 Dec) and labelled an estimate. Recorded cash added: Sales Hub KYC bills, Rs 10.2 lakh in 30 days (found 9 Dec). |
| 4 | Credits used counts every kyc_requests row | Agree | Filtered to tenant Aadhaar checks (user_type 1, kyc_type 1). The data holds only these today, so the number did not move. |
| 5 | Fixed Rs 99 contradicts the data | Superseded | Rs 49 average paid (Sanchay, 8 Dec); Rs 99 stays only as the in-app list price. |
| 6 | "Switched off" misses properties off today that verified before | Agree | The switched-off list now uses the setting alone (672 properties). The level keeps its use, and the note says so. |
| 7 | Move-in means three things | Agree | One rule everywhere: joined in the last 30 days (not the 31st), staying or moved out. |
| 8 | Lists not ranked by revenue | Agree on the words | Lists are ranked by tenants not verified, which is credits to sell; the words now say that. |
| 9 | Owner rows merge unrelated accounts with the same name | Agree | One row per owner account on KYC, Reviews and Tasks; the name is only shown. |
| 10 | 1,079 older verified tenants not counted | Agree | Own card added: 1,079 marked verified with no check on record. |
| 11 | ALL OK never checks the saved dashboard | Agree | verify.js now reads the saved dashboard: every card on the page and its saved query equal to the spec. |
| 12 | Independent checks repeat the same assumptions | Agree | They now count straight from kyc_history, kyc_requests and card 1480. |
| 13a | Lever check proves nothing | Disagree, kept | It is a guard that the sentence is never blank, labelled as that. |
| 13b | Empty search passes | Agree | Owner search must find the named owner, and the count is checked independently. |
| 13c | Only the Power level filter tested | Agree | All levels tested. |
| 13d | 2,000-row cap not said | Agree | Notes on the long tables say Metabase shows the first 2,000 rows. |

Full check after the fixes: 9 Dec 2026, ALL OK (`node verify.js specs/kyc`).

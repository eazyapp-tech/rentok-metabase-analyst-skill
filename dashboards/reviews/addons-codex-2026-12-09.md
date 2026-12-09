
codex
# 2/10

Dashboard 267 is not safe for leadership or portfolio-manager decisions. I reviewed every local file and checked ambiguous meanings against released backend commit `8050e36d8`. I did not rerun production queries.

## Critical

1. **The add-on revenue total includes bills that are not confirmed add-ons.**  
   [spec.js:14](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:14), [spec.js:21](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:21), [spec.js:46](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:46)

   **Wrong:** Every due type outside the plan list becomes “Other” and is included in total add-on revenue. This includes `AMC`, `Others`, and `RentOk Service Fees`. `Brand Integration (White label) Setup fees`, which mixes WhatsApp and app work, is assigned entirely to the white-label app.

   **Failing case:** The research found ₹46,490 collected recently and ₹60,000 previously for mixed brand integration. The dashboard reports all of it as white-label-app revenue. A newly typed renewal name would be counted as an add-on too.

   **Fix:** Use an approved list of add-on due types. Keep mixed setup in its own row. Show unknown bills separately and exclude them from verified add-on totals and buyer counts.

2. **“Collected” can mean an invoice settled with old advance money, not cash received in this period.**  
   [spec.js:22](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:22), [spec.js:58](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:58)

   **Wrong:** The dashboard sums invoice `paid_amount` using the invoice’s `paid_date`. RentOk’s own collection report separates cash payments from advance and credit adjustments.

   **Failing case:** An owner pays ₹10,000 as an advance in November and applies it to a KYC invoice in December. December is shown as ₹10,000 collected even though no new cash arrived then. A ₹1,000 bill paid in two parts can also become two paid child invoices and appear as two bills.

   **Fix:** Show cash received and invoice value settled as separate numbers. Join through payments, exclude adjustment modes from cash, and count distinct `COALESCE(root_invoice_id, id)` for bills.

3. **The AutoPay fee number misses real owner-paid fees and counts some zero-fee payments as charged.**  
   [spec.js:26](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:26), [spec.js:52](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:52), [spec.js:75](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:75)

   **Wrong:** The query assumes every mandate fee is inside `payments.non_settlement_amount`. The released backend passes owner-paid mandate fees separately.

   **Failing case:** A debit has a ₹50 platform fee and a ₹15 owner-paid mandate fee. The payment contains ₹50, so the query subtracts ₹50 and reports ₹0. RentOk actually kept ₹15. The row still increases “Times charged.”

   **Fix:** Use recorded mandate-fee deduction rows where available, with a documented fallback for older payments. Count only positive mandate charges.

## High

4. **Individual Aadhaar signatures are labelled as completed agreements.**  
   [spec.js:38](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:38), [spec.js:85](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:85), [spec.js:97](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:97)

   **Wrong:** Each signed request is counted as one agreement. The backend creates one request per signer and declares the agreement final only when every party has signed.

   **Failing case:** Three people sign one agreement, so the dashboard reports three agreements. If only one of three has signed, it reports one completed agreement even though the final document does not exist. Legacy Aadhaar e-sign completions are omitted.

   **Fix:** Count one finalized `tenant_uuid + agreement_round`, using the event that attaches the final agreement. Merge legacy completions with a rule that prevents double counting.

5. **The multi-party metric counts tenants, not agreement rounds, and can give an old agreement a new date.**  
   [spec.js:86](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:86), [spec.js:98](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:98)

   **Wrong:** Rows are grouped only by tenant and property. The query also removes old party rows before finding the first extra party.

   **Failing case:** A co-tenant was added 100 days ago and a witness yesterday. The query discards the co-tenant row, treats yesterday as the agreement’s first extra party, and counts the old round as new. Two rounds for the same tenant collapse into one unit.

   **Fix:** Group by tenant and `agreement_round`. Find the first extra-party date across the full round, then apply the reporting window.

6. **Genie counts bot notifications as complaints raised through the bot.**  
   [spec.js:90](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:90), [spec.js:100](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:100)

   **Wrong:** Any complaint linked to any bot message is called “raised through the bot.” Status notices, feedback requests, escalations and staff alerts create those links after complaints are raised elsewhere.

   **Failing case:** A tenant files in the app and later receives a WhatsApp update. The dashboard calls it bot-raised. The existing checked sample found **4,397 linked complaints but only 801 raised on WhatsApp**.

   **Fix:** Reuse the established rule requiring a tenant message immediately before creation and the bot’s complaint-number confirmation afterwards. Otherwise rename the number “Complaints linked to a bot message.”

7. **“KYC (Aadhaar check)” includes PAN, passport, voter ID and driving-licence activity.**  
   [spec.js:83](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:83), [spec.js:94](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:94)

   **Wrong:** The shared writer assigns `kyc_type = 1` when it creates rows for several document types. It may later update the same row without changing its creation date.

   **Failing case:** A tenant supplies only PAN details. The row is counted as an Aadhaar check. Aadhaar added later can remain attributed to the earlier period.

   **Fix:** Count successful Aadhaar verification events. If the current table must be used, label it “KYC request records,” not Aadhaar checks.

8. **WhatsApp usage includes failed messages and assigns one sender’s activity to multiple owners.**  
   [spec.js:88](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:88), [spec.js:99](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:99)

   **Wrong:** The query counts every billing row by its insertion time. A failed-only webhook creates a row. Seven phone numbers map to several owner accounts, so one message can mark several owners as users.

   **Failing case:** A message fails without a successful send event. It still increases “messages sent.” If its phone number maps to owners A and B, both owners are reported as using WhatsApp.

   **Fix:** Use `sent_at` or `delivered_at` and an explicit status rule. Keep shared-number activity outside owner adoption unless message-level evidence identifies one account.

9. **The time rules can move money into the wrong month and admit future records.**  
   [spec.js:9](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:9), [spec.js:35](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:35), [spec.js:108](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:108)

   **Wrong:** `paid_date` is stored without timezone information, but the monthly query applies `AT TIME ZONE 'Asia/Kolkata'` and then truncates using the database session timezone. Rolling windows have no upper bound. Move-ins use the session’s `current_date`, not an explicit IST date.

   **Failing case:** In a UTC session, an invoice stored as `2026-12-01 00:15` IST can be placed in November. An invoice dated tomorrow still satisfies “after 30 days ago.”

   **Fix:** Define how each timestamp is stored. Use one frozen IST report time and half-open windows: `event >= start AND event < end`. Test records immediately before, on and after every boundary.

10. **The owner list presents possible demand as “money missed.”**  
    [spec.js:118](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:118), [spec.js:122](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:122), [spec.js:142](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:142)

    **Wrong:** Every unverified move-in is multiplied by ₹49, regardless of unused credits, eligibility, failed checks or whether the owner wants another check.

    **Failing case:** An owner has 20 unverified move-ins and 100 unused credits. The list reports ₹980 of missed sales and tells the portfolio manager to sell more credits.

    **Fix:** Separate verification follow-up from sales opportunity. Show available credits, eligible tenants and credit shortfall. Label the rupee value “estimated shortfall value,” never recorded or missed revenue.

11. **The dashboard does not measure every requested paid add-on.**  
    [spec.js:81](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:81), [spec.js:115](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:115)

    **Wrong:** The usage table has no white-label app, website or legal row. The action list is mainly a KYC list and provides no owner action for WhatsApp, app, website, legal or multi-party adoption. KYC purchases count orders, not credits bought.

    **Failing case:** An owner paid for a white-label app but never completed setup. Leadership sees revenue, but no adoption count or owner follow-up exposes the failure.

    **Fix:** Give every requested add-on the same set: eligible owner accounts, configured accounts, active users or completed units, current and prior period counts, recorded rupees, and an owner-account action list. Where use cannot be measured, show “not measurable” and the missing field.

## Verification failure

12. **`ALL OK` can be printed while the dashboard is materially wrong.**  
    [spec.js:175](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:175), [spec.js:182](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:182), [verify.js:20](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/verify.js:20), [verify.js:44](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/verify.js:44)

    **Wrong:** Most checks compare totals produced from the same mistaken SQL. The “independent” Sales Hub check uses the same plan exclusion rule, so both sides accept the same unknown bills. Only the newest monthly row is checked. No check validates the usage rows, owner uniqueness, portfolio manager, add-on inventory, saved tab, filter mapping or effective chart setup.

    **Failing case:** The verifier was exercised with a Metabase stub containing an empty usage table, negative tenant counts, 900% coverage, duplicate owners, the wrong portfolio manager, missing months, cards on the wrong tab and a filter that did nothing. It still returned `ALL OK`. A mistyped targeted card name also runs zero queries and succeeds.

    **Fix:** Check each metric against source IDs by category and both periods. Require the exact add-on inventory, one row per expected month, valid percentages, unique owner IDs, correct portfolio managers, effective filters and saved dashboard metadata. Reject unknown targeted card names.


tokens used
186,916
# 2/10

Dashboard 267 is not safe for leadership or portfolio-manager decisions. I reviewed every local file and checked ambiguous meanings against released backend commit `8050e36d8`. I did not rerun production queries.

## Critical

1. **The add-on revenue total includes bills that are not confirmed add-ons.**  
   [spec.js:14](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:14), [spec.js:21](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:21), [spec.js:46](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:46)

   **Wrong:** Every due type outside the plan list becomes “Other” and is included in total add-on revenue. This includes `AMC`, `Others`, and `RentOk Service Fees`. `Brand Integration (White label) Setup fees`, which mixes WhatsApp and app work, is assigned entirely to the white-label app.

   **Failing case:** The research found ₹46,490 collected recently and ₹60,000 previously for mixed brand integration. The dashboard reports all of it as white-label-app revenue. A newly typed renewal name would be counted as an add-on too.

   **Fix:** Use an approved list of add-on due types. Keep mixed setup in its own row. Show unknown bills separately and exclude them from verified add-on totals and buyer counts.

2. **“Collected” can mean an invoice settled with old advance money, not cash received in this period.**  
   [spec.js:22](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:22), [spec.js:58](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:58)

   **Wrong:** The dashboard sums invoice `paid_amount` using the invoice’s `paid_date`. RentOk’s own collection report separates cash payments from advance and credit adjustments.

   **Failing case:** An owner pays ₹10,000 as an advance in November and applies it to a KYC invoice in December. December is shown as ₹10,000 collected even though no new cash arrived then. A ₹1,000 bill paid in two parts can also become two paid child invoices and appear as two bills.

   **Fix:** Show cash received and invoice value settled as separate numbers. Join through payments, exclude adjustment modes from cash, and count distinct `COALESCE(root_invoice_id, id)` for bills.

3. **The AutoPay fee number misses real owner-paid fees and counts some zero-fee payments as charged.**  
   [spec.js:26](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:26), [spec.js:52](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:52), [spec.js:75](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:75)

   **Wrong:** The query assumes every mandate fee is inside `payments.non_settlement_amount`. The released backend passes owner-paid mandate fees separately.

   **Failing case:** A debit has a ₹50 platform fee and a ₹15 owner-paid mandate fee. The payment contains ₹50, so the query subtracts ₹50 and reports ₹0. RentOk actually kept ₹15. The row still increases “Times charged.”

   **Fix:** Use recorded mandate-fee deduction rows where available, with a documented fallback for older payments. Count only positive mandate charges.

## High

4. **Individual Aadhaar signatures are labelled as completed agreements.**  
   [spec.js:38](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:38), [spec.js:85](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:85), [spec.js:97](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:97)

   **Wrong:** Each signed request is counted as one agreement. The backend creates one request per signer and declares the agreement final only when every party has signed.

   **Failing case:** Three people sign one agreement, so the dashboard reports three agreements. If only one of three has signed, it reports one completed agreement even though the final document does not exist. Legacy Aadhaar e-sign completions are omitted.

   **Fix:** Count one finalized `tenant_uuid + agreement_round`, using the event that attaches the final agreement. Merge legacy completions with a rule that prevents double counting.

5. **The multi-party metric counts tenants, not agreement rounds, and can give an old agreement a new date.**  
   [spec.js:86](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:86), [spec.js:98](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:98)

   **Wrong:** Rows are grouped only by tenant and property. The query also removes old party rows before finding the first extra party.

   **Failing case:** A co-tenant was added 100 days ago and a witness yesterday. The query discards the co-tenant row, treats yesterday as the agreement’s first extra party, and counts the old round as new. Two rounds for the same tenant collapse into one unit.

   **Fix:** Group by tenant and `agreement_round`. Find the first extra-party date across the full round, then apply the reporting window.

6. **Genie counts bot notifications as complaints raised through the bot.**  
   [spec.js:90](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:90), [spec.js:100](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:100)

   **Wrong:** Any complaint linked to any bot message is called “raised through the bot.” Status notices, feedback requests, escalations and staff alerts create those links after complaints are raised elsewhere.

   **Failing case:** A tenant files in the app and later receives a WhatsApp update. The dashboard calls it bot-raised. The existing checked sample found **4,397 linked complaints but only 801 raised on WhatsApp**.

   **Fix:** Reuse the established rule requiring a tenant message immediately before creation and the bot’s complaint-number confirmation afterwards. Otherwise rename the number “Complaints linked to a bot message.”

7. **“KYC (Aadhaar check)” includes PAN, passport, voter ID and driving-licence activity.**  
   [spec.js:83](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:83), [spec.js:94](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:94)

   **Wrong:** The shared writer assigns `kyc_type = 1` when it creates rows for several document types. It may later update the same row without changing its creation date.

   **Failing case:** A tenant supplies only PAN details. The row is counted as an Aadhaar check. Aadhaar added later can remain attributed to the earlier period.

   **Fix:** Count successful Aadhaar verification events. If the current table must be used, label it “KYC request records,” not Aadhaar checks.

8. **WhatsApp usage includes failed messages and assigns one sender’s activity to multiple owners.**  
   [spec.js:88](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:88), [spec.js:99](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:99)

   **Wrong:** The query counts every billing row by its insertion time. A failed-only webhook creates a row. Seven phone numbers map to several owner accounts, so one message can mark several owners as users.

   **Failing case:** A message fails without a successful send event. It still increases “messages sent.” If its phone number maps to owners A and B, both owners are reported as using WhatsApp.

   **Fix:** Use `sent_at` or `delivered_at` and an explicit status rule. Keep shared-number activity outside owner adoption unless message-level evidence identifies one account.

9. **The time rules can move money into the wrong month and admit future records.**  
   [spec.js:9](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:9), [spec.js:35](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:35), [spec.js:108](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:108)

   **Wrong:** `paid_date` is stored without timezone information, but the monthly query applies `AT TIME ZONE 'Asia/Kolkata'` and then truncates using the database session timezone. Rolling windows have no upper bound. Move-ins use the session’s `current_date`, not an explicit IST date.

   **Failing case:** In a UTC session, an invoice stored as `2026-12-01 00:15` IST can be placed in November. An invoice dated tomorrow still satisfies “after 30 days ago.”

   **Fix:** Define how each timestamp is stored. Use one frozen IST report time and half-open windows: `event >= start AND event < end`. Test records immediately before, on and after every boundary.

10. **The owner list presents possible demand as “money missed.”**  
    [spec.js:118](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:118), [spec.js:122](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:122), [spec.js:142](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:142)

    **Wrong:** Every unverified move-in is multiplied by ₹49, regardless of unused credits, eligibility, failed checks or whether the owner wants another check.

    **Failing case:** An owner has 20 unverified move-ins and 100 unused credits. The list reports ₹980 of missed sales and tells the portfolio manager to sell more credits.

    **Fix:** Separate verification follow-up from sales opportunity. Show available credits, eligible tenants and credit shortfall. Label the rupee value “estimated shortfall value,” never recorded or missed revenue.

11. **The dashboard does not measure every requested paid add-on.**  
    [spec.js:81](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:81), [spec.js:115](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:115)

    **Wrong:** The usage table has no white-label app, website or legal row. The action list is mainly a KYC list and provides no owner action for WhatsApp, app, website, legal or multi-party adoption. KYC purchases count orders, not credits bought.

    **Failing case:** An owner paid for a white-label app but never completed setup. Leadership sees revenue, but no adoption count or owner follow-up exposes the failure.

    **Fix:** Give every requested add-on the same set: eligible owner accounts, configured accounts, active users or completed units, current and prior period counts, recorded rupees, and an owner-account action list. Where use cannot be measured, show “not measurable” and the missing field.

## Verification failure

12. **`ALL OK` can be printed while the dashboard is materially wrong.**  
    [spec.js:175](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:175), [spec.js:182](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/spec.js:182), [verify.js:20](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/verify.js:20), [verify.js:44](/private/tmp/claude-501/s/772196150998/scratchpad/codex-addons/verify.js:44)

    **Wrong:** Most checks compare totals produced from the same mistaken SQL. The “independent” Sales Hub check uses the same plan exclusion rule, so both sides accept the same unknown bills. Only the newest monthly row is checked. No check validates the usage rows, owner uniqueness, portfolio manager, add-on inventory, saved tab, filter mapping or effective chart setup.

    **Failing case:** The verifier was exercised with a Metabase stub containing an empty usage table, negative tenant counts, 900% coverage, duplicate owners, the wrong portfolio manager, missing months, cards on the wrong tab and a filter that did nothing. It still returned `ALL OK`. A mistyped targeted card name also runs zero queries and succeeds.

    **Fix:** Check each metric against source IDs by category and both periods. Require the exact add-on inventory, one row per expected month, valid percentages, unique owner IDs, correct portfolio managers, effective filters and saved dashboard metadata. Reject unknown targeted card names.



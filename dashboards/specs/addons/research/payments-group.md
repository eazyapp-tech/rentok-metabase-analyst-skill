# Add-ons research: payment fees (Autopay, bank transfer, platform fee, instant settlement, UPI charge, other charges)

9 Dec 2026, read only. Code: origin/master 8050e36d8. Data: Metabase DB 2, active base card 1480. "Last 30" = now minus 30 days, "prev 30" = the 30 before. Money in rupees. SQL: `payments-sql/m1.sql` to `m10.sql` (copied from the helper's scratch folder).

## What RentOk keeps

| Charge | Last 30 | Prev 30 | RentOk keeps? |
|---|---|---|---|
| Autopay / e-NACH fee (setup charge and recurring debits) | Rs 35,160 · 2,345 units · 1,292 properties | Rs 37,425 · 2,508 units · 1,364 properties | Yes, all |
| Bank transfer (virtual account) fee | Rs 1,485 · 99 · 81 properties | Rs 1,770 · 118 · 98 | Yes |
| FlexiPe instant settlement charge | Rs 3,174 · 1,003 · 59 properties | Rs 3,835 · 1,231 · 58 | Yes |
| KYC / e-sign credit packs bought in the app | Rs 12,108 · 8 packs · 6 accounts | Rs 13,375 · 6 packs · 6 accounts | Yes |
| Platform fee (tenant pays) | Rs 64,581 · 1,083 · 142 properties | Rs 18,849 · 291 · 65 | No: all 1,828 settings have owner_share_percent 100 |
| UPI processing charge 0.4% | 0 | 0 | Starts 1 Jan 2027 (configRepository.ts:33); rentok_share 0 |

## How each is recorded
- **Autopay / e-NACH fee:** Rs 15 flat per mandate debit (`settlement_deduction_configs` autopay_mdr / enach_mdr; set in migrations/2026_09_30_autopay_fee_from_config.sql:28-35). Tenant pays by default; 130 properties owner-pays. Recorded in `payments.non_settlement_amount` (type 1 tenant, 2 owner; payment.ts:2563-2565). Minus the platform fee on the same payment (`ott_package_charges`), as payment.ts:2638-2641 does. Unit: successful payment (status 1, is_active 1) with non_settlement_amount > 0. Setup charge = description "Paid while setting up AutoPay"; recurring = payment_id `subs_%`.
  - Setup: 959 / 1,291 properties, 1,489 / 2,297 units, Rs 22,320 / 34,275. Recurring: 638 / 176, 856 / 211, Rs 12,840 / 3,150. e-NACH recurring only 7 / 10.
- **Trap:** do not total from `settlement_deductions`. About 2,300 autopay setup fees between about 14 Oct and 10 Nov have no row there (prev 30 shows Rs 5,986 there vs Rs 37,425 in payments). Also bank fees are mirrored there under code `mandate_fee`.
- **Bank transfer fee:** Rs 15 (`bank_mdr`), none at Rs 15 or less (virtual-accounts/bankFee.ts:18-27). `payments` with payment_gateway 'cashfree_vba'.
- **Platform fee:** `ott_package_settings` code 'platform_fee', Rs 10 to 200, once per tenant per month; `ott_package_charges` status 1 = paid.
- **FlexiPe instant settlement:** owner pays Rs 2 to 5 per paid due type (`due_type_bank_mapping.settlement_charges`); `wallet` rows category 'Settlement charges', type 2, remarks 'Bank Settlement charges - <payment id>' (the same category also holds RentOk EMI rows: filter on remarks). Plain instant settlement (`payout_flag`) has no fee in code.
- **KYC packs:** `kyc_payments.amount_paid > 0` (price comes from the app, Rs 99 or 199 a credit). E-sign use (`agreement_esign_credit.consumed_at`): 0 in 60 days.

## No money to RentOk
- Property settlement charge: rentok_share 0, 0 rows on the base in 60 days.
- Prepaid electricity: no partner or RentOk cut anywhere in code; full net_amount goes to the owner wallet (scripts/electricitySettlementToWallet.ts:100-106). Volume: 130 properties, 2,614 / 3,155 payments, Rs 10,87,381 / 13,47,146 invoice value.
- Add-on service bookings: owner's own price, no RentOk fee; last row 14 Jun 2026.
- WhatsApp recharges: 7 rows ever, last Sep 2025. Gateway charges: 0 above zero.

## Not measurable
- Rs 20 Basic-plan processing fee: not found in code.
- Prepaid meter partner cut: not in code or data.
- KYC credits added by hand in Appsmith carry Rs 0 (cash taken outside the app).

## Found in passing (for Sanchay's morning list, not filed)
- Ledger gap in `settlement_deductions` above (cause not found).
- A wallet secret is written into released code at `src/scripts/electricitySettlementToWallet.ts:24` and `src/helpers/payments.ts:2755` (value not copied here). Should be filed and rotated.

# Add-ons research: WhatsApp white label, Genie complaint bot, websites, legal and marketing, owner store

9 Dec 2026, read only, origin/master. Active base card 1480. Last 30 / prior 30 as in the other notes.

**In short:** no add-on price is in released code. The only place add-on money is recorded is **Sales Hub invoices** on the plans account (pg_id Rt7Oa2L3A4PiHb0NvSh2rQvods93, test portfolios pg_number 1, 6, 7, 8, 9 left out), told apart by the free-text `invoices.due_type`. Price is typed by sales; collected = `paid_amount` by `paid_date`. Link to the owner: `invoices.payer = owner property.id::text` (from docs/RENTOK_SALESHUB_PORTFOLIO_BASE_QUERY.md).

## WhatsApp white label
- Billed by hand: due types "Whatsapp Whitelabel", "WhatsApp Subscription", "WHATSAPP CHARGES". "Brand Integration (White label) Setup fees" mixes WhatsApp and app setup: kept apart.
- Who has it: a `waba_phone_map` row. Exclude pg_id '-2' (shared number, 1.94M messages in 30 days), '' and '-1'. Count messages per number (7 numbers map to several pg_ids).
- Use: `meta_message_billing` rows (from 7 Oct 2026 only).

| | Last 30 | Prior 30 |
|---|---|---|
| Owner accounts with the mapping | 94 accounts, 1,174 properties | |
| Accounts whose number sent | 83 | 79 |
| Messages | 361,720 | 390,046 |
| Delivered | 323,274 | 344,349 |
| Sales Hub bills (3 due types) | 26 bills, Rs 2,65,741 | 10 bills, Rs 1,38,854 |
| Collected | Rs 2,33,296 | Rs 1,48,760 |
| Brand Integration setup (mixed) | 3 bills, Rs 51,490, Rs 46,490 collected | 3 bills, Rs 60,000, Rs 60,000 |

Only 9 of the 20 recent WhatsApp payers match an active owner account.

## Genie complaint bot
- Rs 10 a complaint: not in code or data. Nothing billed.
- On: `complaint_bot_users.is_active = 1` or 11 accounts listed at src/helpers/complaintBotGate.ts:32. Whole owner account.
- Unit: distinct `complaint_bot_messages.complaint_id` (joins `complaints.complaint_id`, the public id).
- 50 accounts, 577 properties on. Complaints through the bot: 4,401 in base last 30 (4,237 prior), at 270 properties, 38 accounts. At the roadmap's Rs 10 that would be about Rs 44,000: derived, not recorded.

## Websites
- Due types "WEBSITE WHITE-LABEL" (2 bills ever, Rs 22,500) and "Custom Website Setup fees" (2, Rs 49,950); one "Others" bill "website" Rs 75,000 on 4 Nov, unpaid. 0 bills in both windows on the website due types.
- No column marks a paid site. brand_microsite / property_microsite look like the free auto sites (not confirmed). site_documents: 2 published.

## Legal and marketing
- "Legal Services - Lease Agreement": 5 bills ever (7 Jul to 3 Aug 2026), Rs 24,000 billed, Rs 14,000 collected, Rs 5,000 an agreement. 0 in both windows.
- Marketing: no due type, nothing in code.

## Owner store, add-on wallet: not found on origin/master.

## All Sales Hub due types (for filters)
Gold Plan, Rent, Silver Plan, KYC Credits & Police Verification, Basic Plan, KYC Credits, "KYC, Stamp and PV Credits", Whatsapp Whitelabel, Whitelabel App Integration, Advance, Enterprise Plan, KYC Credits with Stamps, KYC with INR 50/100/101/500 Stamp, Onboarding Plan, WhatsApp Subscription, Brand Integration (White label) Setup fees, Others, Whitelabel AMC, Onboarding Setup Fees, Token Amount, AMC, RentOk Service Fees, App White Label, "KYC,STAMP AND POLICE VERIFICATION", Legal Services - Lease Agreement, Silver 6 Months, Gold 12 Months, RENTOK RENEWAL, WHATSAPP CHARGES, WHITE-LABEL APP AMC, 6 Months Rent Package, Security Deposit, WEBSITE WHITE-LABEL, Silver 1 Month, Joining Fee, Custom Website Setup fees, Maintenance Bill.

## Not checked
invoices.amount unit in code (sums look like rupees); "Others" bills by description beyond the 40 most recent.

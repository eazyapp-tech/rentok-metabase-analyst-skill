# Add-ons research: police verification, e-stamping, Aadhaar e-sign, multi-party

9 Dec 2026, read only, released code (origin/master 8050e36d8) and production via Metabase. Active base = card 1480. "Last 30" = now minus 30 days; "prior 30" = the 30 days before. Queries: `verification-group-queries.js`.

**In short:** none of the four records any rupees. Only e-stamping and multi-party have real use today.

## Police verification
- Charged three ways, none records money:
  - Old Instaveritas credits (`instaveritas_credits`, `instaveritas_usage`, src/controllers/instaveritas.ts:395-433). 55 police credits ever, 6 uses all pending, last use Nov 2025. Dead.
  - "Aadhar Verification + Agreement + Police Verification" plan inside KYC (src/controllers/kyc.ts:758-781): price 299, discounted 199, shown to 152 accounts in POLICE_VERIFICATION_ACCOUNTS (src/helpers/constants.ts:431-689). Same KYC credit pool, so its money cannot be told apart from KYC.
  - Outside "PV Tool" (src/controllers/pvTool.ts:116-203): RentOk stores no request, status or charge.
- Use: `tenant.police_verification_url` set on upload (src/controllers/tenant.ts:12711). No date.
- Measured: 74,541 tenants with a police document across 2,462 active properties (ever). 30-day counts: not measurable (no date). Rupees: not recorded.

## E-stamping
- No price or payment recorded. The RentOk team loads stamp papers (`POST /addStampsFromUrl`, src/controllers/stampAgreements.ts:11-147); owners pay outside the app. `property.stamp_amount` is a setting, not a payment.
- Unit: `stamp_agreements` row; used when `agreement_file_url` is set, dated by `agreement_sign_date`.
- Measured: used 727 stamps at 276 properties in the last 30 days (761 the 30 before); loaded 666 at 136 properties (579 before). 5,021 unused stamps in stock at 549 properties. Rupees: not recorded.

## Aadhaar e-sign
- No separate price: uses the KYC credit pool (Rs 99 plan; agreementPdfRenderer.ts:284-300 checks the balance).
- New path: `agreement_esign_request` (status signed, `completed_at`) and `agreement_esign_credit`. Old path: `kyc_history` AADHAAR_ESIGN, status 1.
- Measured on the active base: 0 signed in the last 60 days on either path. Ever: new path 7 signed (19 Sep to 28 Oct 2026), old path 43 signed.
- **Possible money bug (not filed):** comments at src/services/tenant/agreementEsign.ts:760-764 and the migration agreement_aadhaar_esign.sql:133 say a completed e-sign also writes a kyc_requests row so the KYC balance drops; the code writes `kyc_request_id: null` (line 792) and never inserts one. New-path e-signs may not reduce the owner's KYC balance. Suggested P1, needs-decision.

## Multi-party agreements
- No price; an account switch `account.is_multi_party_enabled` (207 accounts on). Indirect cost: each party that Aadhaar e-signs uses a KYC credit.
- Unit: an agreement (`tenant_agreement_state`, by primary `tenant_uuid`) with at least one extra party (`party_type` co_tenant, parent_signatory, witness_first_party, witness_second_party), dated by its first extra-party row.
- Measured: 377 agreements with extra parties at 144 properties in the last 30 days (420 before); 450 extra-party rows. Rupees: not recorded.

## Not checked
Owner invoices for stamps or police verification outside this database (Zoho, billing team); the PV Tool's own records; which KYC payments were bought under the Rs 199 police plan.

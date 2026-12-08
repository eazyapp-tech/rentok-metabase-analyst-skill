// Add-ons: which paid add-ons owners use, and the money each brings. Base: card 1480 (active properties).
// Research behind every rule: research/*.md (9 Dec 2026). Money is in rupees.
const fs = require("fs"), path = require("path");
const B = "{{#1480-active-rentok-properties-base}}";
const PLANS = "Rt7Oa2L3A4PiHb0NvSh2rQvods93"; // Sales Hub bills are invoices on the RentOk plans account; test portfolios 1, 6, 7, 8, 9 left out
const RS = 49; // average paid per KYC Credit, Sanchay 8 Dec 2026
const BOT_IDS = ["qGFMZivFrDahpyJI7Ou1zpJQoqX2","AaGqweW83oSRoI956zzBAopGGV03","T9gVVglQdYgG5chGUWEDjmrZj0A2","uujbbDWG0fW4BYvEqV3yr18OSfg1","7mzsjJWUF5WeQfjVMaV4oPrii5c2","5GDIPJGSvbYlJu0xMQRKJzXFzx43","jvUeY9zg9KUIgu6e1fp0K8K4PoS2","kmtENuVIw8gVu6uxXWvBsuNcIun2","PWLf3kczTVdbz7jhs3MpiPB8hIF3","FE1FSViCXuM3tho1CjQGO0mJGg52","uyu3JhhfJlc2z5C4vtVWy794RX72"]; // src/helpers/complaintBotGate.ts:32 on origin/master
const BASE = `base AS MATERIALIZED (SELECT x.property_id, x.pg_id, x.pg_name FROM ${B} x), acct AS MATERIALIZED (SELECT DISTINCT pg_id FROM base)`;
const L30 = (c) => `${c} >= now() - interval '30 days' AND ${c} <= now()`, P30 = (c) => `${c} >= now() - interval '60 days' AND ${c} < now() - interval '30 days'`;
// invoices.paid_date and payments.paid_date hold India clock time with no zone (checked 9 Dec 2026: the newest one equals now in IST), so they are compared with now in IST
const NOWI = `(now() AT TIME ZONE 'Asia/Kolkata')`;
const L30I = (c) => `${c} >= ${NOWI} - interval '30 days' AND ${c} <= ${NOWI}`, P30I = (c) => `${c} >= ${NOWI} - interval '60 days' AND ${c} < ${NOWI} - interval '30 days'`;
const WA = `'Whatsapp Whitelabel','WhatsApp Subscription','WHATSAPP CHARGES'`;
const APP = `'Whitelabel App Integration','App White Label','Whitelabel AMC','WHITE-LABEL APP AMC'`;
const SETUP = `'Brand Integration (White label) Setup fees'`;
const WEB = `'WEBSITE WHITE-LABEL','Custom Website Setup fees','Custom Website'`;
const PLAN = `'Gold Plan','Silver Plan','Basic Plan','Enterprise Plan','Onboarding Plan','Silver 6 Months','Gold 12 Months','Silver 1 Month','RENTOK RENEWAL','Onboarding Setup Fees','6 Months Rent Package','Advance','Token Amount','Rent','Security Deposit','Joining Fee','Maintenance Bill'`;
const GRP = `CASE WHEN i.due_type='KYC Credits' THEN '1 KYC Credits'
   WHEN i.due_type ILIKE '%KYC%' THEN '2 KYC packs with stamp papers or police verification'
   WHEN i.due_type IN (${WA}) THEN '3 WhatsApp white label'
   WHEN i.due_type IN (${APP}) THEN '4 White-label tenant app'
   WHEN i.due_type IN (${WEB}) THEN '5 Website for the owner'
   WHEN i.due_type='Legal Services - Lease Agreement' THEN '6 Legal services'
   WHEN i.due_type IN (${SETUP}) THEN '7 White-label setup (app and WhatsApp together)'
   WHEN i.due_type IN (${PLAN}) THEN '9 Plans, renewals and advances (not add-ons, shown for scale)'
   ELSE '8 Other bills, not sorted (AMC, Others, service fees; not counted as add-ons)' END`;
// the add-on list itself, written out, for the independent check
const ADDON = (c) => `(${c} ILIKE '%KYC%' OR ${c} IN (${WA},${APP},${WEB},${SETUP},'Legal Services - Lease Agreement'))`;
const SH = `sh AS MATERIALIZED (SELECT ${GRP} grp, i.due_type, i.paid_amount, i.paid_date, COALESCE(i.root_invoice_id, i.id) bill, lp.pg_id payer_acct
   FROM invoices i JOIN property p ON p.id=i.property_fk_id LEFT JOIN property lp ON lp.id::text=i.payer
   WHERE p.pg_id='${PLANS}' AND p.pg_number NOT IN (1,6,7,8,9) AND i.is_active=1 AND i.paid_amount>0 AND i.paid_date >= date '2026-01-01' AND i.paid_date <= ${NOWI})`;
// fees RentOk keeps inside the product (research/payments-group.md): autopay and bank fees from payments.non_settlement_amount minus the platform fee on the same payment
const PAYF = `payf AS MATERIALIZED (SELECT p.property_fk_id property_id, p.paid_date, GREATEST(0, p.non_settlement_amount - COALESCE((SELECT SUM(o.total_amount) FROM ott_package_charges o
     WHERE (o.payment_uuid = p.id OR o.order_id = p.payment_id) AND o.status = 1), 0)) fee, COALESCE(p.payment_gateway='cashfree_vba', false) bank
   FROM payments p JOIN base b ON b.property_id=p.property_fk_id WHERE p.status=1 AND p.is_active=1 AND p.non_settlement_amount>0 AND p.paid_date >= ${NOWI} - interval '60 days' AND p.paid_date <= ${NOWI}),
 ownf AS MATERIALIZED (SELECT d.property_id, d.rentok_share fee, d.created_at FROM settlement_deductions d JOIN base b ON b.property_id=d.property_id
   WHERE d.code='mandate_fee' AND d.bearer='owner' AND d.status=1 AND d.reversed_at IS NULL AND d.rentok_share>0 AND d.created_at >= now() - interval '60 days')`;
const PM = `pm AS MATERIALIZED (SELECT lp.pg_id, string_agg(DISTINCT hp.pg_name, ', ') FILTER (WHERE hp.pg_name !~* '^([0-9]{4} users|users older|test account)') nm
   FROM tenant t JOIN property hp ON hp.id=t.property_id JOIN property lp ON lp.id::text=t.firebase_id
   WHERE hp.pg_id='${PLANS}' AND t.status IN (1,2) AND LENGTH(t.firebase_id)=36 AND lp.pg_id IN (SELECT pg_id FROM acct) GROUP BY 1)`;
const OWN = `own AS MATERIALIZED (SELECT o.pg_id, COALESCE(NULLIF(TRIM(o.company_name),''), NULLIF(TRIM(o.owner_name),''), o.pg_name, o.pg_id) nm FROM property o WHERE o.pg_number=1 AND o.pg_id IN (SELECT pg_id FROM acct))`;
// tenants who moved in during the last 30 days at active properties, and what each add-on did for them
const MI = `mi AS MATERIALIZED (SELECT t.id, t.property_id, b.pg_id, b.pg_name, (COALESCE(t.police_verification_url,'')<>'') pv FROM tenant t JOIN base b ON b.property_id=t.property_id
   WHERE t.status IN (0,1) AND t.date_of_joining::date > (now() AT TIME ZONE 'Asia/Kolkata')::date - 30 AND t.date_of_joining::date <= (now() AT TIME ZONE 'Asia/Kolkata')::date),
 kv AS MATERIALIZED (SELECT DISTINCT k.tenant_uuid FROM kyc_history k JOIN mi ON mi.id=k.tenant_uuid WHERE k.verification_status=1),
 st AS MATERIALIZED (SELECT DISTINCT s.tenant_id::text tid FROM stamp_agreements s JOIN mi ON mi.id::text=s.tenant_id::text WHERE s.agreement_file_url IS NOT NULL),
 es AS MATERIALIZED (SELECT DISTINCT r.tenant_uuid FROM agreement_esign_request r JOIN mi ON mi.id=r.tenant_uuid WHERE r.status='signed')`;
const pct = (n, d) => `ROUND(100.0*${n}/NULLIF(${d},0),1)`;
const IST = (c) => `(${c} AT TIME ZONE 'Asia/Kolkata')::date`;
const OWNF = `[[AND (COALESCE(own.nm, l.pg_id) ILIKE '%' || {{owner}} || '%' OR l.names ILIKE '%' || {{owner}} || '%')]]`;
const two = (prev, last) => `SELECT ${IST("(now() - interval '30 days')")} AS "Date", ${prev} AS "Value" UNION ALL SELECT ${IST("now()")}, ${last}`;

const NEW = {
  ex_sh: { name: "Add-ons · Add-on bills collected in Sales Hub", display: "smartscalar", vs: {},
    sql: `WITH ${SH} ${two(`(SELECT COALESCE(SUM(paid_amount),0) FROM sh WHERE grp<'8' AND ${P30I("paid_date")})`, `(SELECT COALESCE(SUM(paid_amount),0) FROM sh WHERE grp<'8' AND ${L30I("paid_date")})`)} ORDER BY 1` },
  ex_fees: { name: "Add-ons · Fees RentOk keeps inside the product", display: "smartscalar", vs: {},
    sql: `WITH ${BASE}, ${PAYF},
 fl AS (SELECT w.amount, w.created_at FROM wallet w JOIN payments pay ON pay.id::text = substring(w.remarks from '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})') JOIN base b ON b.property_id=pay.property_fk_id
   WHERE w.category='Settlement charges' AND w.type=2 AND w.remarks LIKE 'Bank Settlement charges - %' AND w.created_at >= now() - interval '60 days'),
 kp AS (SELECT amount_paid, created_at FROM kyc_payments WHERE amount_paid>0 AND pg_id IN (SELECT pg_id FROM acct) AND created_at >= now() - interval '60 days')
 ${two(`(SELECT COALESCE(SUM(fee),0) FROM payf WHERE ${P30I("paid_date")}) + (SELECT COALESCE(SUM(fee),0) FROM ownf WHERE ${P30("created_at")}) + (SELECT COALESCE(SUM(amount),0) FROM fl WHERE ${P30("created_at")}) + (SELECT COALESCE(SUM(amount_paid),0) FROM kp WHERE ${P30("created_at")})`,
   `(SELECT COALESCE(SUM(fee),0) FROM payf WHERE ${L30I("paid_date")}) + (SELECT COALESCE(SUM(fee),0) FROM ownf WHERE ${L30("created_at")}) + (SELECT COALESCE(SUM(amount),0) FROM fl WHERE ${L30("created_at")}) + (SELECT COALESCE(SUM(amount_paid),0) FROM kp WHERE ${L30("created_at")})`)} ORDER BY 1` },
  ex_accts: { name: "Add-ons · Owner accounts that paid for an add-on", display: "smartscalar", vs: {},
    sql: `WITH ${BASE}, ${SH}, kp AS (SELECT pg_id, created_at FROM kyc_payments WHERE amount_paid>0 AND created_at >= now() - interval '60 days'),
 u AS (SELECT payer_acct a, paid_date d FROM sh WHERE grp<'8' UNION ALL SELECT pg_id, created_at FROM kp)
 ${two(`(SELECT COUNT(DISTINCT a) FROM u WHERE a IN (SELECT pg_id FROM acct) AND ${P30I("d")})`, `(SELECT COUNT(DISTINCT a) FROM u WHERE a IN (SELECT pg_id FROM acct) AND ${L30I("d")})`)} ORDER BY 1` },
  money: { name: "Add-ons · Money from add-ons sold by the RentOk team (Sales Hub bills)", display: "table", vs: {},
    sql: `WITH ${BASE}, ${SH}
 SELECT grp AS "Add-on", COUNT(DISTINCT bill) FILTER (WHERE ${L30I("paid_date")}) AS "Bills paid (30 days)", COALESCE(SUM(paid_amount) FILTER (WHERE ${L30I("paid_date")}),0) AS "Rs collected (30 days)",
  COALESCE(SUM(paid_amount) FILTER (WHERE ${P30I("paid_date")}),0) AS "Rs collected (30 days before)",
  COUNT(DISTINCT payer_acct) FILTER (WHERE ${L30I("paid_date")}) AS "Owner accounts billed (30 days)",
  COUNT(DISTINCT payer_acct) FILTER (WHERE ${L30I("paid_date")} AND payer_acct IN (SELECT pg_id FROM acct)) AS "Of them, with an active property",
  string_agg(DISTINCT due_type, ', ') FILTER (WHERE paid_date >= ${NOWI} - interval '60 days') AS "Due types in Sales Hub (60 days)"
 FROM sh GROUP BY grp ORDER BY grp` },
  fees: { name: "Add-ons · Fees RentOk keeps inside the product", display: "table", vs: {},
    sql: `WITH ${BASE}, ${PAYF},
 fl AS (SELECT pay.property_fk_id property_id, w.amount, w.created_at FROM wallet w JOIN payments pay ON pay.id::text = substring(w.remarks from '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})') JOIN base b ON b.property_id=pay.property_fk_id
   WHERE w.category='Settlement charges' AND w.type=2 AND w.remarks LIKE 'Bank Settlement charges - %' AND w.created_at >= now() - interval '60 days'),
 kp AS (SELECT pg_id, amount_paid, created_at FROM kyc_payments WHERE amount_paid>0 AND pg_id IN (SELECT pg_id FROM acct) AND created_at >= now() - interval '60 days'),
 pf AS (SELECT pr.id property_id, o.total_amount, o.owner_fee_share, o.created_at FROM ott_package_charges o JOIN property pr ON pr.pg_id=o.pg_id AND pr.pg_number=o.pg_number JOIN base b ON b.property_id=pr.id
   WHERE o.code='platform_fee' AND o.status=1 AND o.created_at >= now() - interval '60 days')
 SELECT v.w AS "Charge", CASE WHEN v.o=5 THEN NULL ELSE v.p END AS "Properties charged (30 days)", CASE WHEN v.o=5 THEN v.p END AS "Owner accounts charged (30 days)", v.n AS "Times charged (30 days)", v.r AS "Rs RentOk keeps (30 days)", v.rp AS "Rs RentOk keeps (30 days before)", v.note AS "Note"
 FROM (VALUES
  (1,'Autopay and e-NACH fee (Rs 15 a debit), tenant pays',(SELECT COUNT(DISTINCT property_id) FROM payf WHERE NOT bank AND fee>0 AND ${L30I("paid_date")}),(SELECT COUNT(*) FROM payf WHERE NOT bank AND fee>0 AND ${L30I("paid_date")}),(SELECT COALESCE(SUM(fee),0) FROM payf WHERE NOT bank AND ${L30I("paid_date")}),(SELECT COALESCE(SUM(fee),0) FROM payf WHERE NOT bank AND ${P30I("paid_date")}),'Setup charge and monthly debits, paid by the tenant on top of the rent.'),
  (2,'Autopay and e-NACH fee, owner pays',(SELECT COUNT(DISTINCT property_id) FROM ownf WHERE ${L30("created_at")}),(SELECT COUNT(*) FROM ownf WHERE ${L30("created_at")}),(SELECT COALESCE(SUM(fee),0) FROM ownf WHERE ${L30("created_at")}),(SELECT COALESCE(SUM(fee),0) FROM ownf WHERE ${P30("created_at")}),'At properties that chose owner pays. Taken from the owner''s payout, so it is not in the payment; read from the deductions record.'),
  (3,'Bank transfer fee (Rs 15 a transfer)',(SELECT COUNT(DISTINCT property_id) FROM payf WHERE bank AND fee>0 AND ${L30I("paid_date")}),(SELECT COUNT(*) FROM payf WHERE bank AND fee>0 AND ${L30I("paid_date")}),(SELECT COALESCE(SUM(fee),0) FROM payf WHERE bank AND ${L30I("paid_date")}),(SELECT COALESCE(SUM(fee),0) FROM payf WHERE bank AND ${P30I("paid_date")}),'Transfers of Rs 15 or less carry no fee.'),
  (4,'Instant settlement charge (FlexiPe, Rs 2 to 5)',(SELECT COUNT(DISTINCT property_id) FROM fl WHERE ${L30("created_at")}),(SELECT COUNT(*) FROM fl WHERE ${L30("created_at")}),(SELECT COALESCE(SUM(amount),0) FROM fl WHERE ${L30("created_at")}),(SELECT COALESCE(SUM(amount),0) FROM fl WHERE ${P30("created_at")}),'Owner pays, per paid due type.'),
  (5,'KYC Credits bought in the app',(SELECT COUNT(DISTINCT pg_id) FROM kp WHERE ${L30("created_at")}),(SELECT COUNT(*) FROM kp WHERE ${L30("created_at")}),(SELECT COALESCE(SUM(amount_paid),0) FROM kp WHERE ${L30("created_at")}),(SELECT COALESCE(SUM(amount_paid),0) FROM kp WHERE ${P30("created_at")}),'Packs paid in the app, counted by owner account (credits belong to the owner).'),
  (6,'Platform fee (tenant pays on online payments)',(SELECT COUNT(DISTINCT property_id) FROM pf WHERE ${L30("created_at")}),(SELECT COUNT(*) FROM pf WHERE ${L30("created_at")}),(SELECT COALESCE(SUM(total_amount-owner_fee_share),0) FROM pf WHERE ${L30("created_at")}),(SELECT COALESCE(SUM(total_amount-owner_fee_share),0) FROM pf WHERE ${P30("created_at")}),'Every property gives the whole fee to the owner today, so RentOk keeps 0. Tenants paid Rs ' || (SELECT COALESCE(SUM(total_amount),0) FROM pf WHERE ${L30("created_at")}) || ' in 30 days.'),
  (7,'UPI processing charge (0.4% above Rs 2,000)',NULL::bigint,NULL::bigint,NULL::numeric,NULL::numeric,'Starts 1 Jan 2027, and passes the gateway cost on: RentOk keeps nothing.')) v(o,w,p,n,r,rp,note) ORDER BY v.o` },
  use: { name: "Add-ons · Use of each add-on", display: "table", vs: {},
    sql: `WITH ${BASE},
 kr AS (SELECT pg_id, created_at FROM kyc_requests WHERE user_type=1 AND kyc_type=1 AND created_at >= now() - interval '60 days' AND pg_id IN (SELECT pg_id FROM acct)),
 sa AS (SELECT s.property_id, s.agreement_sign_date d FROM stamp_agreements s JOIN base b ON b.property_id=s.property_id WHERE s.agreement_file_url IS NOT NULL AND s.agreement_sign_date >= now() - interval '60 days'),
 es AS (SELECT b.property_id, r.completed_at d FROM agreement_esign_request r JOIN tenant t ON t.id=r.tenant_uuid JOIN base b ON b.property_id=t.property_id WHERE r.status='signed' AND r.completed_at >= now() - interval '60 days'),
 mp AS (SELECT b.property_id, MIN(s.created_at) d FROM tenant_agreement_state s JOIN tenant t ON t.id=s.tenant_uuid JOIN base b ON b.property_id=t.property_id
   WHERE s.party_type IN ('co_tenant','parent_signatory','witness_first_party','witness_second_party') GROUP BY s.tenant_uuid, COALESCE(s.agreement_round,0), b.property_id HAVING MIN(s.created_at) >= now() - interval '60 days'),
 one AS (SELECT phone_number_id FROM waba_phone_map GROUP BY 1 HAVING COUNT(DISTINCT pg_id)=1),
 ph AS (SELECT DISTINCT w.phone_number_id, w.pg_id FROM waba_phone_map w WHERE w.pg_id IN (SELECT pg_id FROM acct) AND w.phone_number_id IN (SELECT phone_number_id FROM one)),
 wm AS (SELECT m.phone_number_id, m.sent_at d FROM meta_message_billing m WHERE m.phone_number_id IN (SELECT phone_number_id FROM ph) AND m.sent_at IS NOT NULL AND m.sent_at >= now() - interval '60 days'),
 bc AS (SELECT DISTINCT complaint_id FROM complaint_bot_messages WHERE complaint_id IS NOT NULL AND created_at >= now() - interval '75 days'),
 cb AS (SELECT b.property_id, b.pg_id, c.created_at d FROM complaints c JOIN bc ON bc.complaint_id=c.complaint_id JOIN base b ON b.property_id=c.property_id WHERE c.created_at >= now() - interval '60 days')
 SELECT v.w AS "Add-on", CASE WHEN v.a LIKE 'properties: %' THEN substring(v.a from 13)::int END AS "Properties using it (30 days)", CASE WHEN v.a LIKE 'owner accounts: %' THEN substring(v.a from 17)::int END AS "Owner accounts using it (30 days)",
  CASE WHEN v.a LIKE 'not measurable%' THEN v.a ELSE NULL END AS "Not measurable", v.u AS "What one use is", v.n AS "Uses (30 days)", v.np AS "Uses (30 days before)", v.money AS "Where its money is"
 FROM (VALUES
  (1,'KYC','a KYC request started for a tenant (any ID type)','owner accounts: ' || (SELECT COUNT(DISTINCT pg_id) FROM kr WHERE ${L30("created_at")}),(SELECT COUNT(*) FROM kr WHERE ${L30("created_at")}),(SELECT COUNT(*) FROM kr WHERE ${P30("created_at")}),'KYC Credits: Sales Hub bills and the app. The KYC page counts verified tenants.'),
  (2,'E-stamping','a stamp paper used for an agreement','properties: ' || (SELECT COUNT(DISTINCT property_id) FROM sa WHERE ${L30("d")}),(SELECT COUNT(*) FROM sa WHERE ${L30("d")}),(SELECT COUNT(*) FROM sa WHERE ${P30("d")}),'KYC packs with stamp papers (Sales Hub). Owners also pay for stamps outside the app.'),
  (3,'Police verification','a police document on the tenant','not measurable yet: no date is saved',NULL::bigint,NULL::bigint,'KYC packs with police verification (Sales Hub); the Rs 199 police plan shares the KYC Credit pool.'),
  (4,'Aadhaar e-sign','one person signing with Aadhaar (an agreement can need several)','properties: ' || (SELECT COUNT(DISTINCT property_id) FROM es WHERE ${L30("d")}),(SELECT COUNT(*) FROM es WHERE ${L30("d")}),(SELECT COUNT(*) FROM es WHERE ${P30("d")}),'Uses KYC Credits; no price of its own.'),
  (5,'Multi-party agreement','an agreement round that added a co-tenant, parent or witness','properties: ' || (SELECT COUNT(DISTINCT property_id) FROM mp WHERE ${L30("d")}),(SELECT COUNT(*) FROM mp WHERE ${L30("d")}),(SELECT COUNT(*) FROM mp WHERE ${P30("d")}),'No price; each party who e-signs uses a KYC Credit.'),
  (6,'WhatsApp white label','a message sent from the owner''s own number (numbers shared by several owners left out)','owner accounts: ' || (SELECT COUNT(DISTINCT ph.pg_id) FROM ph WHERE ph.phone_number_id IN (SELECT phone_number_id FROM wm WHERE ${L30("d")})),(SELECT COUNT(*) FROM wm WHERE ${L30("d")}),(SELECT COUNT(*) FROM wm WHERE ${P30("d")}),'WhatsApp white label bills (Sales Hub). Messages counted from 7 Oct 2026, when the record starts.'),
  (7,'Genie complaint bot','a complaint the bot took part in (raised it, or sent an update on it)','owner accounts: ' || (SELECT COUNT(DISTINCT pg_id) FROM cb WHERE ${L30("d")}),(SELECT COUNT(*) FROM cb WHERE ${L30("d")}),(SELECT COUNT(*) FROM cb WHERE ${P30("d")}),'Not billed: no price or bill is recorded.'),
  (8,'White-label tenant app','an owner with the app live','not measurable yet: no record says which owner''s app is live',NULL::bigint,NULL::bigint,'White-label app bills (Sales Hub).'),
  (9,'Website for the owner','an owner with a live site','not measurable yet: no record says which owner has a site',NULL::bigint,NULL::bigint,'Website bills (Sales Hub).'),
  (10,'Legal services','a lease agreement drafted','not measurable yet: only the bill is recorded',NULL::bigint,NULL::bigint,'Legal services bills (Sales Hub).')) v(o,w,u,a,n,np,money) ORDER BY v.o` },
  per_tenant: { name: "Add-ons · For each new tenant: what was done", display: "table", vs: {},
    sql: `WITH ${BASE}, ${MI}
 SELECT v.w AS "For tenants who moved in (30 days)", v.n AS "Tenants", ${pct("v.n", "(SELECT COUNT(*) FROM mi)")} AS "% of new tenants"
 FROM (VALUES (1,'Moved in',(SELECT COUNT(*) FROM mi)), (2,'KYC verified',(SELECT COUNT(*) FROM kv)), (3,'Police document on their profile',(SELECT COUNT(*) FROM mi WHERE pv)),
  (4,'Agreement on a stamp paper',(SELECT COUNT(*) FROM st)), (5,'Agreement signed with Aadhaar e-sign',(SELECT COUNT(*) FROM es))) v(o,w,n) ORDER BY v.o` },
  month: { name: "Add-ons · Month by month: add-on money from Sales Hub bills", display: "bar", vs: { "graph.dimensions": ["Month"], "graph.metrics": ["KYC Credits", "KYC packs with stamps or police", "WhatsApp white label", "White-label app", "White-label setup", "Website", "Legal"], "stackable.stack_type": "stacked", "graph.x_axis.title_text": "Month paid (IST, this month so far)", "graph.y_axis.title_text": "Rs collected" },
    sql: `WITH ${SH}, m AS (SELECT generate_series(date '2026-01-01', date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 month') mm),
 g AS (SELECT date_trunc('month', paid_date) mm, grp, SUM(paid_amount) rs FROM sh GROUP BY 1,2)
 SELECT to_char(m.mm,'Mon YYYY') || CASE WHEN m.mm=date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata') THEN ' (so far)' ELSE '' END AS "Month",
  COALESCE(SUM(g.rs) FILTER (WHERE g.grp LIKE '1%'),0) AS "KYC Credits", COALESCE(SUM(g.rs) FILTER (WHERE g.grp LIKE '2%'),0) AS "KYC packs with stamps or police",
  COALESCE(SUM(g.rs) FILTER (WHERE g.grp LIKE '3%'),0) AS "WhatsApp white label", COALESCE(SUM(g.rs) FILTER (WHERE g.grp LIKE '4%'),0) AS "White-label app",
  COALESCE(SUM(g.rs) FILTER (WHERE g.grp LIKE '7%'),0) AS "White-label setup", COALESCE(SUM(g.rs) FILTER (WHERE g.grp LIKE '5%'),0) AS "Website", COALESCE(SUM(g.rs) FILTER (WHERE g.grp LIKE '6%'),0) AS "Legal",
  COALESCE(SUM(g.rs) FILTER (WHERE g.grp < '8'),0) AS "All add-ons", COALESCE(SUM(g.rs) FILTER (WHERE g.grp LIKE '8%'),0) AS "Other bills, not counted"
 FROM m LEFT JOIN g ON g.mm=m.mm GROUP BY m.mm ORDER BY m.mm` },
  act: { name: "Add-ons · Who to act on: owners with new tenants not KYC verified", display: "table", vs: {},
    sql: `WITH ${BASE}, ${MI}, ${OWN}, ${PM}, ${SH},
 bought AS (SELECT payer_acct pg_id, string_agg(DISTINCT substring(grp from 3), ', ') what FROM sh WHERE grp<'8' AND paid_date >= ${NOWI} - interval '90 days' GROUP BY 1),
 l AS (SELECT mi.pg_id, COUNT(*) n, COUNT(*) FILTER (WHERE kv.tenant_uuid IS NULL) nk, COUNT(*) FILTER (WHERE NOT mi.pv) np, COUNT(*) FILTER (WHERE st.tid IS NULL) ns, COUNT(DISTINCT mi.property_id) props,
   string_agg(DISTINCT mi.pg_name, ', ') names
   FROM mi LEFT JOIN kv ON kv.tenant_uuid=mi.id LEFT JOIN st ON st.tid=mi.id::text GROUP BY 1)
 SELECT COALESCE(own.nm, l.pg_id) || CASE WHEN own.nm IN (SELECT nm FROM own GROUP BY 1 HAVING COUNT(*)>1) THEN ' (' || split_part(l.names, ', ', 1) || ')' ELSE '' END AS "Owner", COALESCE(pm.nm,'not assigned') AS "Portfolio manager", l.props AS "Properties with move-ins", l.n AS "Tenants moved in (30 days)",
  l.nk AS "Not KYC verified", ${RS}*l.nk AS "Estimated value of KYC not done, Rs (at Rs ${RS} a credit)", l.np AS "No police document", l.ns AS "No stamp paper agreement",
  COALESCE(b.what,'none') AS "Add-ons paid in 90 days", LEFT(l.names, 110) AS "Properties"
 FROM l LEFT JOIN own ON own.pg_id=l.pg_id LEFT JOIN pm ON pm.pg_id=l.pg_id LEFT JOIN bought b ON b.pg_id=l.pg_id
 WHERE TRUE ${OWNF} ORDER BY l.nk DESC, l.n DESC LIMIT 50` },
};
const sqlOf = (k) => NEW[k]?.sql;
const NOTE = {
  ex_sh: "Sales Hub bills for add-ons (not plans) paid in the last 30 days, against the 30 days before. Every owner billed, whether or not their property is active.",
  ex_fees: "Autopay and e-NACH fees, bank transfer fees, instant settlement charges and KYC Credits bought in the app, at active properties.",
  ex_accts: "Owner accounts with an active property that paid an add-on bill in Sales Hub or bought KYC Credits in the app.",
  money: "Add-ons first (rows 1 to 7, the money counted as add-ons), then other bills and plans for scale only. Sales Hub bills on the RentOk plans account, grouped by their due type, which the sales team types by hand. Paid date (India time) decides the window; a bill paid in parts counts once. Bills under unsorted names (AMC, Others) are shown but not counted as add-ons. A bill settled from an advance paid earlier counts when it is settled. Test portfolios are left out. Plans are shown last, only for scale.",
  fees: "Charges RentOk takes inside the product, at active properties. Each charge is counted in properties, except KYC Credits, which belong to the owner account. Tenant-paid autopay and bank fees come from the payment itself, not the deductions record, which misses about 2,300 fees from mid October to mid November. Owner-paid autopay fees are not in the payment, so they come from the deductions record. Times charged counts only charges above Rs 0.",
  use: "One row per add-on: who uses it and how often, against the 30 days before. Who uses it is counted in properties or owner accounts, whichever the add-on belongs to; What one use is says what the Uses columns count, so uses compare only within a row. Multi-party agreement rounds are dated by their first extra party. WhatsApp counts messages that were sent, not failed ones.",
  per_tenant: "Tenants who joined an active property in the last 30 days (staying or moved out) and what each add-on did for them. KYC, stamp paper and e-sign count whenever they were done, before or after the move-in. A police document has no date, so it counts whenever it was added.",
  month: "Add-on money from Sales Hub bills, by the month paid (IST). The current month is not finished, marked so far. White-label setup is billed for the app and WhatsApp together. Other bills (AMC, Others) are in the table, not in the total. The line is the total; the table under it splits it by add-on.",
  act: "One row per owner account with move-ins in the last 30 days, most tenants not KYC verified first. Each is a tenant to verify: check first whether the owner has credits left. The Rs column is an estimate at the average Rs 49 actually paid a credit, not money recorded or lost. Credits left are on the KYC page. The add-ons column lists what they paid for in Sales Hub in 90 days.",
};
const TITLE = {
  ex_sh: "Add-on bills collected in Sales Hub (30 days, Rs)", ex_fees: "Fees RentOk keeps inside the product (30 days, Rs)", ex_accts: "Owner accounts that paid for an add-on (30 days)",
  money: "Sales Hub bills: add-ons (rows 1 to 7), then other bills and plans for scale", fees: "Fees RentOk keeps inside the product", use: "Who uses each add-on, and how often (30 days)", per_tenant: "For each tenant who moved in (30 days): KYC, police, stamp, sign, done at any time",
  month: "Month by month: add-on money", act: "Owners with the most new tenants not KYC verified: verify them, check their credits",
};
const H = (t) => ({ text: `## ${t}`, w: 24, h: 1 }), T = (text, h, w = 24) => ({ text, w, h }), K = (card, w, h) => ({ card, w, h });
const layout = [
  T(`# Add-ons: which paid add-ons do owners use, and what do they bring in?

**What counts:** properties active today (Rs 100 or more collected in the last 90 days). Money is in rupees, from two places: bills the RentOk team raises in Sales Hub, and fees RentOk keeps inside the product. Nothing on this page is estimated except the one column the act list says is.

**KYC has its own page:** [Feature: KYC](https://metabase.rentok.com/dashboard/266) has the levels, the credits and the KYC act lists. This page puts every add-on side by side.`, 4),
  H("At a glance"), K("ex_sh", 8, 3), K("ex_fees", 8, 3), K("ex_accts", 8, 3),
  H("1. Where does the add-on money come from?"), K("money", 24, 7), K("fees", 24, 6),
  H("2. Is it growing?"), K("month", 24, 7),
  H("3. Who uses each add-on?"), K("use", 24, 6),
  H("4. For each new tenant, what was done?"), K("per_tenant", 24, 5),
  H("5. Who should we act on?"), T("One list, one row per owner account with move-ins in the last 30 days, ranked by tenants not KYC verified. **Portfolio manager** comes from Sales Hub. Type part of an owner or property name in **Owner or property** to narrow it.", 2), K("act", 24, 10),
  H("6. What this page cannot show yet"),
  T(`- **Police verification by date:** only a document link is saved on the tenant, with no date. Its money is inside the KYC packs with police verification.
- **Stamp papers and police verification money on their own:** they are sold inside KYC packs in Sales Hub, so the page shows the packs, not each part.
- **Genie complaint bot:** no price and no bill is recorded, so its money is not measurable yet. Use counts complaints the bot took part in; how many it raised itself needs a stricter rule.
- **White-label app, website and legal services in use:** only the bill is recorded, not whether the app or site is live or the agreement drafted.
- **Cash against bills settled from an advance:** a bill settled from an advance paid earlier counts in the month it is settled.
- **Websites for owners:** no column says which owner has a paid site; only bills show it.
- **Prepaid meter partner cut:** not in the code or the data.
- **Marketing services:** no due type and nothing in the code.
- **Sales Hub bills:** the due type is typed by hand. A sale can sit under a different name, or under Others, and an owner who pays can be outside the active list.
- **KYC Credits added by hand:** recorded at Rs 0; their cash is in the Sales Hub KYC bills.`, 6),
  H("Words on this page"),
  T(`- **Add-on:** something an owner pays for beyond the plan: KYC Credits, stamp papers, police verification, WhatsApp white label, a white-label app or website, legal services.
- **Sales Hub bill:** an invoice the RentOk team raises for an owner on the RentOk plans account.
- **Fees RentOk keeps:** charges taken during a payment, such as the Rs 15 autopay fee.`, 3),
];
module.exports = {
  dashboardId: Number(JSON.parse(fs.readFileSync(path.join(__dirname, "built.json"))).did), tabName: "Add-ons", NEW, NOTE, TITLE, layout, sqlOf, noteSuffix: "",
  PAGE_CHART: { month: ["All add-ons"] }, // the page draws lines, not stacks: one line for the total, the groups in the table under it
  PARAMS: { owner: "owner_param" },
  EXTRA_PARAMS: [{ id: "owner_param", name: "Owner or property", slug: "owner", type: "category", sectionId: "string" }],
  checks: async ({ mb, g, eq }) => {
    const money = g("money") || [], fees = g("fees") || [], sum = (rows, i, f = () => true) => rows.filter(f).reduce((a, r) => a + Number(r[i] || 0), 0);
    eq(Number(g("ex_sh")?.at(-1)[1]), sum(money, 2, (r) => r[0] < "8"), "headline Sales Hub = add-on rows of the money table");
    eq(Number(g("ex_fees")?.at(-1)[1]), sum(fees, 4, (r) => r[0] && !r[0].startsWith("Platform")), "headline fees = fee rows (platform fee keeps 0)");
    const m = g("month") || [], last = m.at(-1);
    eq(m.every((r) => Math.abs(Number(r[8]) - [1, 2, 3, 4, 5, 6, 7].reduce((a, i) => a + Number(r[i]), 0)) < 1), true, "month: All add-ons = sum of the groups, every month");
    const pt = g("per_tenant") || []; eq(pt.slice(1).every((r) => Number(r[1]) <= Number(pt[0]?.[1])), true, "per tenant: no row above tenants moved in");
    // independent: Sales Hub add-on money straight from invoices, by due type list, not through the grouping CASE
    const ind = await mb.run(`SELECT COALESCE(SUM(i.paid_amount),0) FROM invoices i JOIN property p ON p.id=i.property_fk_id WHERE p.pg_id='${PLANS}' AND p.pg_number NOT IN (1,6,7,8,9) AND i.is_active=1 AND i.paid_amount>0
      AND ${L30I("i.paid_date")} AND ${ADDON("i.due_type")}`);
    eq(Number(ind.rows?.[0][0]), Number(g("ex_sh")?.at(-1)[1]), "Sales Hub add-on money = independent sum over the written add-on list");
    const months = new Date().getMonth() + 1 + (new Date().getFullYear() - 2026) * 12;
    eq(m.length, months, `month: one row per month since Jan 2026 (${m.length})`);
    const mi = await mb.run(`SELECT COUNT(*) FROM tenant t WHERE t.status IN (0,1) AND t.date_of_joining::date > (now() AT TIME ZONE 'Asia/Kolkata')::date - 30 AND t.date_of_joining::date <= (now() AT TIME ZONE 'Asia/Kolkata')::date AND t.property_id IN (SELECT x.property_id FROM ${B} x)`);
    eq(Math.abs(Number(mi.rows?.[0][0]) - Number(pt[0]?.[1])) <= 3, true, `tenants moved in ${pt[0]?.[1]} = independent count ${mi.rows?.[0][0]} (within 3)`);
    const a = g("act") || []; eq(a.every((r, i) => i === 0 || Number(a[i - 1][4]) >= Number(r[4])), true, "act list ranked by tenants not verified");
    eq(a.every((r) => Number(r[5]) === RS * Number(r[4])), true, "act list money = Rs 49 x not verified");
    const os = await mb.run(sqlOf("act"), [{ type: "category", target: ["variable", ["template-tag", "owner"]], value: (String(a[0]?.[0] || "").match(/[A-Za-z]{4,}/) || ["zzzz"])[0] }]);
    eq(!!os.rows?.length && os.rows.some((r) => r[0] === a[0]?.[0]), true, `owner search finds ${a[0]?.[0]} (${os.rows?.length} rows)`);
  },
};

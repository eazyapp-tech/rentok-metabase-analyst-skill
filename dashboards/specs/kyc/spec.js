// One-page spec for "Feature: KYC (active properties)". build.js turns it into cards and layout; verify.js runs every card and S.checks.
// Headline chosen by Sanchay, 8 Dec 2026: active properties that verified a tenant in the last 30 days.
// Goal, his words 8 Dec 2026: "all the property and all the tenants should be KYC-verified as much as possible. That is our biggest source of revenue".
// Verified = a kyc_history row with verification_status 1, the same rule as the manager app's Tenant Verification block (src/v1/analytics/tenant/tenantService.ts).
const FIL = `[[AND CASE {{saleshub}} WHEN 'Any Sales Hub account' THEN x.saleshub_live_owner WHEN 'Paid plan running today' THEN x.saleshub_paid_owner WHEN 'Not in Sales Hub' THEN NOT x.saleshub_live_owner ELSE TRUE END]]`;
const BASE = `base AS MATERIALIZED (SELECT x.property_id, x.pg_id, x.pg_name, x.saleshub_paid_owner FROM {{#1480-active-rentok-properties-base}} x WHERE TRUE ${FIL})`;
const NOW = `(now() AT TIME ZONE 'Asia/Kolkata')`, M0 = `date_trunc('month', ${NOW})`;
const IST = (c) => `(${c} AT TIME ZONE 'Asia/Kolkata')::date`;
// created_at, submitted_at and the like are stored as UTC clock time with no zone (checked 9 Dec 2026 against now()); invoices.paid_date is stored as India clock time
const ISTU = (c) => `((${c} AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')::date`;
const PLANS = "Rt7Oa2L3A4PiHb0NvSh2rQvods93"; // the RentOk plans account: Sales Hub bills are invoices on its properties
// KYC bills in Sales Hub: due types with KYC in the name (KYC Credits, with stamps, with police verification); test portfolios 1, 6, 7, 8, 9 left out
const SHK = `shk AS (SELECT COUNT(*) FILTER (WHERE i.paid_date>=now()-interval '30 days') n30, COALESCE(SUM(i.paid_amount) FILTER (WHERE i.paid_date>=now()-interval '30 days'),0) rs30,
   COUNT(*) FILTER (WHERE i.paid_date>=now()-interval '30 days' AND i.due_type='KYC Credits') n30c, COALESCE(SUM(i.paid_amount) FILTER (WHERE i.paid_date>=now()-interval '30 days' AND i.due_type='KYC Credits'),0) rs30c
   FROM invoices i JOIN property p ON p.id=i.property_fk_id WHERE p.pg_id='${PLANS}' AND p.pg_number NOT IN (1,6,7,8,9) AND i.is_active=1 AND i.due_type ILIKE '%KYC%' AND i.paid_date>=now()-interval '30 days')`;
const RS = 49; // average Rs actually paid per KYC credit (Sanchay, 8 Dec 2026). In-app list price is Rs 99 (getPendingCredits, credit_charge).
const EKYC = `lower(k.verification_document) IN ('aadhaar_otp','aadhaar_otp_digi','aadhaar_esign','pan_otp')`;
// every tenant row of an active property, any status today, and their KYC checks: a check stays a check if the tenant later leaves or is deleted. kyc_history has no tenant_uuid index: join from the materialized set.
const TB = `tb AS MATERIALIZED (SELECT t.id, t.property_id, t.status, t.date_of_joining::date doj, COALESCE(t.is_aadhar_verified,false) flag FROM tenant t JOIN base b ON b.property_id=t.property_id),
 kh AS MATERIALIZED (SELECT k.tenant_uuid, tb.property_id, k.created_at, k.verification_status vs, (${EKYC}) ekyc, lower(k.verification_document) doc FROM kyc_history k JOIN tb ON tb.id=k.tenant_uuid),
 vt AS MATERIALIZED (SELECT tenant_uuid, BOOL_OR(ekyc) ekyc FROM kh WHERE vs=1 GROUP BY 1)`;
// credits per owner account: given (bought, free with a new property, added by the RentOk team) minus used (one per Aadhaar check)
const CR = `acct AS MATERIALIZED (SELECT DISTINCT pg_id FROM base),
 cg AS (SELECT pg_id, SUM(credits_allotted) given FROM kyc_payments WHERE pg_id IN (SELECT pg_id FROM acct) GROUP BY 1),
 cu AS (SELECT pg_id, COUNT(*) used, COUNT(*) FILTER (WHERE created_at>=now()-interval '30 days') used30 FROM kyc_requests WHERE user_type=1 AND kyc_type=1 AND pg_id IN (SELECT pg_id FROM acct) GROUP BY 1),
 cr AS MATERIALIZED (SELECT a.pg_id, COALESCE(cg.given,0)-COALESCE(cu.used,0) left_, COALESCE(cu.used30,0) used30 FROM acct a LEFT JOIN cg USING(pg_id) LEFT JOIN cu USING(pg_id))`;
const FACTS = `${BASE}, ${TB}, ${CR},
 ten AS (SELECT tb.property_id, COUNT(*) FILTER (WHERE tb.status=1) act, COUNT(*) FILTER (WHERE tb.status=1 AND vt.tenant_uuid IS NOT NULL) act_ver,
   COUNT(*) FILTER (WHERE tb.status IN (0,1) AND tb.doj > (now() AT TIME ZONE 'Asia/Kolkata')::date-30 AND tb.doj <= (now() AT TIME ZONE 'Asia/Kolkata')::date) mi30,
   COUNT(*) FILTER (WHERE tb.status IN (0,1) AND tb.doj > (now() AT TIME ZONE 'Asia/Kolkata')::date-30 AND tb.doj <= (now() AT TIME ZONE 'Asia/Kolkata')::date AND vt.tenant_uuid IS NOT NULL) mi30_ver,
   COUNT(*) FILTER (WHERE tb.status IN (0,1) AND tb.doj > (now() AT TIME ZONE 'Asia/Kolkata')::date-90 AND tb.doj <= (now() AT TIME ZONE 'Asia/Kolkata')::date) mi90,
   COUNT(*) FILTER (WHERE tb.status=1 AND tb.flag AND vt.tenant_uuid IS NULL) old_flag
   FROM tb LEFT JOIN vt ON vt.tenant_uuid=tb.id GROUP BY 1),
 agg AS (SELECT property_id, COUNT(*) FILTER (WHERE vs=1 AND created_at>=now()-interval '30 days') ok30, COUNT(*) FILTER (WHERE created_at>=now()-interval '30 days') try30,
   COUNT(DISTINCT tenant_uuid) FILTER (WHERE vs=1 AND created_at>=now()-interval '30 days') ten30, MAX(created_at) FILTER (WHERE vs=1) last_ver,
   COUNT(DISTINCT date_trunc('month', (created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')) FILTER (WHERE vs=1 AND (created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata' >= ${M0} - interval '3 months') m4
   FROM kh GROUP BY 1),
 f AS (SELECT b.property_id, b.pg_id, b.pg_name, b.saleshub_paid_owner paid, (p.do_tenant_kyc AND COALESCE(p.tenant_kyc_setting,0)<>0) sw_on,
   CASE COALESCE(p.tenant_kyc_setting,0) WHEN 1 THEN 'All tenants' WHEN 2 THEN 'Short stay only' WHEN 3 THEN 'Long stay only' ELSE 'Off' END setting,
   COALESCE(t.act,0) act, COALESCE(t.act_ver,0) act_ver, COALESCE(t.act,0)-COALESCE(t.act_ver,0) act_unver, COALESCE(t.mi30,0) mi30, COALESCE(t.mi30_ver,0) mi30_ver,
   COALESCE(t.mi30,0)-COALESCE(t.mi30_ver,0) mi30_unver, COALESCE(t.mi90,0) mi90, COALESCE(t.old_flag,0) old_flag, COALESCE(a.ok30,0) ok30, COALESCE(a.try30,0) try30, COALESCE(a.ten30,0) ten30,
   a.last_ver, COALESCE(a.m4,0) m4, cr.left_ credits_left, (cr.left_<=0) no_credits,
   CASE WHEN a.last_ver>=now()-interval '30 days' AND a.m4>=3 THEN '1 Verifying in 3 of the last 4 months'
        WHEN a.last_ver>=now()-interval '30 days' AND a.m4>=2 THEN '2 Verifying in 2 of the last 4 months'
        WHEN a.last_ver>=now()-interval '30 days' THEN '3 Verifying in the last 30 days only'
        WHEN a.last_ver>=now()-interval '60 days' THEN '4 Stopped verifying 31 to 60 days ago'
        WHEN a.last_ver IS NOT NULL THEN '5 Stopped verifying over 60 days ago'
        WHEN p.do_tenant_kyc AND COALESCE(p.tenant_kyc_setting,0)<>0 THEN '6 On, never verified'
        ELSE '7 Switched off, never verified' END lvl
  FROM base b JOIN property p ON p.id=b.property_id LEFT JOIN ten t ON t.property_id=b.property_id LEFT JOIN agg a ON a.property_id=b.property_id LEFT JOIN cr ON cr.pg_id=b.pg_id)`;
const OWN = `own AS (SELECT o.pg_id, COALESCE(NULLIF(TRIM(o.company_name),''), NULLIF(TRIM(o.owner_name),''), o.pg_name, o.pg_id) nm FROM property o WHERE o.pg_number=1)`;
const PM = `pm AS MATERIALIZED (SELECT lp.pg_id, string_agg(DISTINCT hp.pg_name, ', ') FILTER (WHERE hp.pg_name !~* '^([0-9]{4} users|users older|test account)') nm
   FROM tenant t JOIN property hp ON hp.id=t.property_id JOIN property lp ON lp.id::text=t.firebase_id
   WHERE hp.pg_id='Rt7Oa2L3A4PiHb0NvSh2rQvods93' AND t.status IN (1,2) AND LENGTH(t.firebase_id)=36 AND lp.pg_id IN (SELECT pg_id FROM base) GROUP BY 1)`;
const OWNF = (o, p) => `[[AND (COALESCE(own.nm, ${o}) ILIKE '%' || {{owner}} || '%' OR ${p} ILIKE '%' || {{owner}} || '%')]]`;
const NEXT = `CASE WHEN f.no_credits AND f.mi30_unver>0 THEN 'Out of credits: top up'
   WHEN f.lvl='1 Verifying in 3 of the last 4 months' AND f.mi30_unver=0 THEN 'Keep going' WHEN f.lvl IN ('1 Verifying in 3 of the last 4 months','2 Verifying in 2 of the last 4 months','3 Verifying in the last 30 days only') THEN 'Verify the new tenants left'
   WHEN f.lvl IN ('4 Stopped verifying 31 to 60 days ago','5 Stopped verifying over 60 days ago') THEN 'Call and restart' WHEN f.lvl='6 On, never verified' THEN 'Show how tenants verify'
   ELSE 'Ask why KYC is off' END`;
const LVDEF = `(VALUES ('1 Verifying in 3 of the last 4 months','Tenants verified in 3 of the last 4 months, one of them in the last 30 days'),('2 Verifying in 2 of the last 4 months','Verified in the last 30 days and in 2 of the last 4 months'),
  ('3 Verifying in the last 30 days only','Verified in the last 30 days only'),('4 Stopped verifying 31 to 60 days ago','Last tenant verified 31 to 60 days ago'),('5 Stopped verifying over 60 days ago','Verified before, nobody in 60 days'),
  ('6 On, never verified','KYC switched on, no tenant ever verified'),('7 Switched off, never verified','KYC switched off, no tenant ever verified')) lv(lvl, means)`;
const CL = (c) => `GREATEST(${c},0)`; // below zero = more checks on record than credits on record; shown as 0, none left
const pct = (n, d) => `ROUND(100.0*${n}/NULLIF(${d},0),1)`;
const sfx = (c, s) => ({ column_settings: { [JSON.stringify(["name", c])]: { suffix: s } } });
const ax = (x, y) => ({ "graph.x_axis.title_text": x, "graph.y_axis.title_text": y, "graph.show_values": true });

// as of now and 30 days ago, for "change vs last month"
const ASOF = `${BASE},
 r AS MATERIALIZED (SELECT t.property_id, k.created_at, date_trunc('month', (k.created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata') mm FROM kyc_history k JOIN tenant t ON t.id=k.tenant_uuid JOIN base b ON b.property_id=t.property_id
   WHERE k.verification_status=1 AND k.created_at >= now() - interval '200 days'),
 t(k, tt) AS (VALUES (0, now()), (1, now() - interval '30 days')),
 p AS (SELECT t.k, r.property_id, MAX(r.created_at) la, COUNT(DISTINCT r.mm) FILTER (WHERE r.mm >= date_trunc('month', t.tt AT TIME ZONE 'Asia/Kolkata') - interval '3 months') m4 FROM t JOIN r ON r.created_at <= t.tt GROUP BY 1,2)`;
const big = (cond) => `WITH ${ASOF} SELECT ${IST("t.tt")} AS "Date", COUNT(p.property_id) FILTER (WHERE ${cond}) AS "Properties" FROM t LEFT JOIN p ON p.k=t.k GROUP BY t.tt ORDER BY t.tt`;

// owner-grouped lists, ranked by unverified tenants (the most revenue first)
const ACT = (where, order = "SUM(l.act_unver) DESC") => `WITH ${FACTS}, ${OWN}, ${PM},
 l AS (SELECT f.* FROM f WHERE ${where.replace(/\bl\./g, 'f.')}),
 dup AS (SELECT nm FROM own GROUP BY 1 HAVING COUNT(*)>1)
 SELECT MAX(COALESCE(own.nm, l.pg_id)) || CASE WHEN MAX(own.nm) IN (SELECT nm FROM dup) THEN ' (' || (array_agg(l.pg_name ORDER BY l.act DESC))[1] || ')' ELSE '' END AS "Owner", COALESCE(MAX(pm.nm), 'not assigned') AS "Portfolio manager", COUNT(*) AS "Properties",
  SUM(l.act) AS "Active tenants", SUM(l.act_unver) AS "Not verified", ${pct("SUM(l.act_ver)", "SUM(l.act)")} AS "% verified", SUM(l.mi30) AS "Moved in (30 days)", SUM(l.mi30_unver) AS "Moved in, not verified",
  ${RS} * SUM(l.mi30_unver) AS "Rs not earned (new tenants not verified x Rs ${RS})", ${CL("MIN(l.credits_left)")} AS "KYC Credits left", ${ISTU("MAX(l.last_ver)")} AS "Last tenant verified",
  LEFT(string_agg(l.pg_name || ' (' || l.act_unver || ')', ', ' ORDER BY l.act_unver DESC), 70) AS "Biggest properties (not verified)"
 FROM l LEFT JOIN own ON own.pg_id=l.pg_id LEFT JOIN pm ON pm.pg_id=l.pg_id WHERE TRUE ${OWNF("l.pg_id", "l.pg_name")} GROUP BY l.pg_id ORDER BY ${order} LIMIT 15`;

const NEW = {
  ex_props: { name: "KYC · Properties that verified a tenant, last 30 days", display: "smartscalar", vs: {}, sql: big("p.la > t.tt - interval '30 days'") },
  ex_power: { name: "KYC · Properties verifying tenants in 3 of the last 4 months", display: "smartscalar", vs: {}, sql: big("p.la > t.tt - interval '30 days' AND p.m4 >= 3") },
  ex_ten: { name: "KYC · Tenants staying today who are verified", display: "scalar", vs: {}, sql: `WITH ${FACTS} SELECT SUM(act_ver) AS "Active tenants verified" FROM f` },
  ex_props_pct: { name: "KYC · share of properties verifying", display: "scalar", vs: sfx("of active properties", "% of active properties"),
    sql: `WITH ${FACTS} SELECT ${pct("COUNT(*) FILTER (WHERE lvl IN ('1 Verifying in 3 of the last 4 months','2 Verifying in 2 of the last 4 months','3 Verifying in the last 30 days only'))", "COUNT(*)")} AS "of active properties" FROM f` },
  ex_power_pct: { name: "KYC · share 3 of 4 months", display: "scalar", vs: sfx("of active properties", "% of active properties"),
    sql: `WITH ${FACTS} SELECT ${pct("COUNT(*) FILTER (WHERE lvl='1 Verifying in 3 of the last 4 months')", "COUNT(*)")} AS "of active properties" FROM f` },
  ex_ten_pct: { name: "KYC · share of active tenants verified", display: "scalar", vs: sfx("of active tenants", "% of active tenants"),
    sql: `WITH ${FACTS} SELECT ${pct("SUM(act_ver)", "SUM(act)")} AS "of active tenants" FROM f` },
  ex_mi: { name: "KYC · New tenants verified, last 30 days", display: "table", vs: {},
    sql: `WITH ${FACTS} SELECT SUM(mi30) AS "Moved in (30 days)", SUM(mi30_ver) AS "Verified", ${pct("SUM(mi30_ver)", "SUM(mi30)")} AS "% verified", SUM(mi30_unver) AS "Not verified", ${RS}*SUM(mi30_unver) AS "Rs not earned (Not verified x Rs 49 a credit)" FROM f` },
  ex_lever: { name: "KYC · What this means, and the biggest lever", display: "table", vs: {},
    sql: `WITH ${FACTS} SELECT to_char(COALESCE(SUM(mi30),0),'FM99,99,999') || ' tenants moved in at active properties in the last 30 days and ' || to_char(COALESCE(SUM(mi30_unver),0),'FM99,99,999') || ' of them are not verified, Rs '
      || to_char(${RS}*COALESCE(SUM(mi30_unver),0),'FM99,99,99,999') || ' at the average Rs ${RS} a credit. ' || to_char(COALESCE(SUM(mi30_unver) FILTER (WHERE no_credits),0),'FM99,99,999') || ' of those are at owners with no KYC Credits left, and '
      || to_char(COALESCE(SUM(mi30_unver) FILTER (WHERE lvl='6 On, never verified'),0),'FM99,99,999') || ' at properties that have never verified anyone. Biggest lever: top up the owners who ran out (the first list under Who should we act on), then show the never-verified properties how tenants verify (the second list).' AS "What this means, and the biggest lever" FROM f` },
  chain: { name: "KYC · The steps, each counted on its own", display: "table", vs: {},
    sql: `WITH ${FACTS}, t AS (SELECT COUNT(*) np FROM f),
 st(ord, step, what, cond) AS (VALUES
  (1,'1 Switched on','The property''s KYC setting is on (all tenants, long stay or short stay)','on'),
  (2,'2 A tenant moved in','At least one tenant joined in the last 30 days','mi'),
  (3,'3 Tried a check','At least one KYC check started in the last 30 days, passed or failed','try'),
  (4,'4 Verified a tenant (headline)','At least one tenant verified in the last 30 days','ver'),
  (5,'5 Verified a new tenant','At least one tenant who joined in the last 30 days is verified','miver'),
  (6,'6 In 3 of the last 4 months','Tenants verified in 3 of the last 4 months, one of them the last 30 days','power'),
  (7,'7 Every new tenant verified','Tenants moved in during the last 30 days, and all of them are verified','all'))
 SELECT st.step AS "Step", st.what AS "What is counted", COUNT(f.property_id) AS "Properties", ROUND(100.0*COUNT(f.property_id)/MAX(t.np),1) AS "% of active properties", COUNT(DISTINCT f.pg_id) AS "Owner accounts", MAX(t.np) AS "Out of active properties"
 FROM st CROSS JOIN t LEFT JOIN f ON (st.cond='on' AND f.sw_on) OR (st.cond='mi' AND f.mi30>0) OR (st.cond='try' AND f.try30>0) OR (st.cond='ver' AND f.ok30>0)
   OR (st.cond='miver' AND f.mi30_ver>0) OR (st.cond='power' AND f.lvl='1 Verifying in 3 of the last 4 months') OR (st.cond='all' AND f.mi30>0 AND f.mi30_unver=0)
 GROUP BY st.ord, st.step, st.what ORDER BY st.ord` },
  rev_now: { name: "KYC · Revenue: credits, money received, money left", display: "table", vs: {},
    sql: `WITH ${FACTS}, ${SHK},
 pay AS (SELECT SUM(credits_allotted) FILTER (WHERE amount_paid>0) bought, SUM(amount_paid) FILTER (WHERE amount_paid>0) rs, SUM(credits_allotted) FILTER (WHERE COALESCE(amount_paid,0)=0 AND payment_gateway='new_property') free_new,
   SUM(credits_allotted) FILTER (WHERE COALESCE(amount_paid,0)=0 AND payment_gateway<>'new_property') team,
   SUM(credits_allotted) FILTER (WHERE amount_paid>0 AND created_at>=now()-interval '30 days') bought30, SUM(credits_allotted) FILTER (WHERE COALESCE(amount_paid,0)=0 AND payment_gateway<>'new_property' AND created_at>=now()-interval '30 days') team30, SUM(amount_paid) FILTER (WHERE amount_paid>0 AND created_at>=now()-interval '30 days') rs30
   FROM kyc_payments WHERE pg_id IN (SELECT pg_id FROM acct)),
 u AS (SELECT SUM(used30) used30, COUNT(*) FILTER (WHERE left_<=0) zero, COUNT(*) accts FROM cr),
 z AS (SELECT COUNT(DISTINCT pg_id) FILTER (WHERE no_credits AND mi30>0) zero_mi, SUM(mi30_unver) FILTER (WHERE no_credits) blocked, SUM(mi30_unver) unver FROM f)
 SELECT v.w AS "What (last 30 days)", v.rs AS "Rs", v.k AS "Rs is", to_char(v.n,'FM999,999,990') || ' ' || v.u AS "Based on" FROM (VALUES
  (1,'Cash received: KYC packs the RentOk team sold (Sales Hub bills; packs can include stamp papers and police verification)',(SELECT rs30 FROM shk),'cash received',(SELECT n30 FROM shk),'bills'),
  (2,'Of them, packs of KYC Credits only',(SELECT rs30c FROM shk),'cash received',(SELECT n30c FROM shk),'bills'),
  (3,'Cash received: KYC Credits owners bought in the app',(SELECT COALESCE(rs30,0) FROM pay),'cash received',(SELECT COALESCE(bought30,0) FROM pay),'credits'),
  (4,'Value of the checks run (KYC Credits used, at the average Rs ${RS} each)',${RS}*(SELECT used30 FROM u),'estimate, not cash',(SELECT used30 FROM u),'credits used'),
  (5,'Money not earned: new tenants not verified (at the average Rs ${RS} each)',${RS}*(SELECT unver FROM z),'estimate, not cash',(SELECT unver FROM z),'tenants'),
  (6,'Of them, at owners with no KYC Credits left (blocked)',${RS}*(SELECT blocked FROM z),'estimate, not cash',(SELECT blocked FROM z),'tenants')) v(o,w,rs,k,n,u) ORDER BY v.o` },
  rev_month: { name: "KYC · Month by month: credits used and credits given", display: "combo", vs: { "graph.dimensions": ["Month"], "graph.metrics": ["Credits used", "Bought in the app", "Free with a new property", "Added by the RentOk team"], ...ax("Month (IST, this month so far)", "KYC Credits"), "graph.y_axis.auto_split": false },
    sql: `WITH ${BASE}, acct AS MATERIALIZED (SELECT DISTINCT pg_id FROM base),
 m AS (SELECT generate_series(date '2026-01-01', ${M0}::date, interval '1 month') mm),
 u AS (SELECT date_trunc('month', (created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata') mm, COUNT(*) n FROM kyc_requests WHERE user_type=1 AND kyc_type=1 AND pg_id IN (SELECT pg_id FROM acct) AND created_at>='2025-12-31' GROUP BY 1),
 g AS (SELECT date_trunc('month', (created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata') mm, SUM(credits_allotted) FILTER (WHERE amount_paid>0) b, SUM(amount_paid) FILTER (WHERE amount_paid>0) rs,
   SUM(credits_allotted) FILTER (WHERE COALESCE(amount_paid,0)=0 AND payment_gateway='new_property') fr, SUM(credits_allotted) FILTER (WHERE COALESCE(amount_paid,0)=0 AND payment_gateway<>'new_property') tm
   FROM kyc_payments WHERE pg_id IN (SELECT pg_id FROM acct) AND created_at>='2025-12-31' GROUP BY 1),
 shm AS (SELECT date_trunc('month', i.paid_date) mm, SUM(i.paid_amount) rs FROM invoices i JOIN property p ON p.id=i.property_fk_id
   WHERE p.pg_id='${PLANS}' AND p.pg_number NOT IN (1,6,7,8,9) AND i.is_active=1 AND i.due_type ILIKE '%KYC%' AND i.paid_date>='2025-12-31' GROUP BY 1)
 SELECT to_char(m.mm,'Mon YYYY') || CASE WHEN m.mm=${M0} THEN ' (so far)' ELSE '' END AS "Month", COALESCE(u.n,0) AS "Credits used", COALESCE(g.b,0) AS "Bought in the app", COALESCE(g.fr,0) AS "Free with a new property", COALESCE(g.tm,0) AS "Added by the RentOk team",
  COALESCE(g.rs,0) AS "Rs received in the app", ${RS}*COALESCE(g.tm,0) AS "Rs from team-added credits (average Rs ${RS})", COALESCE(g.rs,0)+${RS}*COALESCE(g.tm,0) AS "Rs total (in the app + team-added at Rs ${RS})", ${RS}*COALESCE(u.n,0) AS "Rs value of credits used (average Rs ${RS})", COALESCE(shm.rs,0) AS "Rs collected in Sales Hub, KYC bills"
 FROM m LEFT JOIN u ON u.mm=m.mm LEFT JOIN g ON g.mm=m.mm LEFT JOIN shm ON shm.mm=m.mm ORDER BY m.mm` },
  weekly: { name: "KYC · Week by week: properties verifying, tenants verified", display: "line", vs: { "graph.dimensions": ["Week starting"], "graph.metrics": ["Properties that verified a tenant"], ...ax("Week starting (IST)", "Properties"), "graph.show_values": true },
    sql: `WITH ${BASE}, ${TB}, w AS (SELECT generate_series(date_trunc('week', ${NOW}) - interval '11 weeks', date_trunc('week', ${NOW}), interval '1 week') ws)
 SELECT to_char(w.ws,'DD Mon') || CASE WHEN w.ws=date_trunc('week', ${NOW}) THEN ' (so far)' ELSE '' END AS "Week starting", COUNT(DISTINCT kh.property_id) AS "Properties that verified a tenant", COUNT(DISTINCT kh.tenant_uuid) AS "Tenants verified"
 FROM w LEFT JOIN kh ON kh.vs=1 AND (kh.created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata' >= w.ws AND (kh.created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata' < w.ws + interval '1 week' GROUP BY w.ws ORDER BY w.ws` },
  movein_month: { name: "KYC · Month by month: tenants who moved in, and how many are verified", display: "combo", vs: { "graph.dimensions": ["Month joined"], "graph.metrics": ["Moved in", "Verified"], ...ax("Month joined (IST, this month so far)", "Tenants"), "graph.y_axis.auto_split": false },
    sql: `WITH ${BASE}, mi AS MATERIALIZED (SELECT t.id, date_trunc('month', t.date_of_joining::date) mm FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status IN (0,1) AND t.date_of_joining::date BETWEEN '2026-01-01' AND (now() AT TIME ZONE 'Asia/Kolkata')::date),
 v AS MATERIALIZED (SELECT DISTINCT k.tenant_uuid FROM kyc_history k JOIN mi ON mi.id=k.tenant_uuid WHERE k.verification_status=1)
 SELECT to_char(mi.mm,'Mon YYYY') || CASE WHEN mi.mm=date_trunc('month', ${NOW}) THEN ' (so far)' ELSE '' END AS "Month joined", COUNT(*) AS "Moved in", COUNT(v.tenant_uuid) AS "Verified", ${pct("COUNT(v.tenant_uuid)", "COUNT(*)")} AS "% verified"
 FROM mi LEFT JOIN v ON v.tenant_uuid=mi.id GROUP BY mi.mm ORDER BY mi.mm` },
  levels: { name: "KYC · Levels, properties", display: "table", vs: sfx("% of active properties", "%"),
    sql: `WITH ${FACTS} SELECT lv.lvl AS "Level", lv.means AS "What it means", COUNT(f.property_id) AS "Properties", ${pct("COUNT(f.property_id)", "SUM(COUNT(f.property_id)) OVER ()")} AS "% of active properties",
  COUNT(DISTINCT f.pg_id) AS "Owner accounts with a property at this level", COALESCE(SUM(f.act),0) AS "Active tenants", COALESCE(SUM(f.act_unver),0) AS "Not verified" FROM ${LVDEF} LEFT JOIN f ON f.lvl=lv.lvl GROUP BY 1,2 ORDER BY 1` },
  owner_levels: { name: "KYC · Levels, owner accounts", display: "table", vs: {},
    sql: `WITH ${FACTS}, o AS (SELECT pg_id, MIN(lvl) best FROM f GROUP BY 1) SELECT lv.lvl AS "Highest level among its properties", COUNT(o.pg_id) AS "Owner accounts", lv.means AS "What it means" FROM ${LVDEF} LEFT JOIN o ON o.best=lv.lvl GROUP BY 1, 3 ORDER BY 1` },
  keep: { name: "KYC · Do properties keep verifying? By month of the first one", display: "table", vs: {},
    sql: `WITH ${BASE}, ${TB}, pm_ AS (SELECT DISTINCT property_id, date_trunc('month', (created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata') mm FROM kh WHERE vs=1),
 fst AS (SELECT property_id, MIN(mm) f FROM pm_ GROUP BY 1)
 SELECT to_char(fst.f,'Mon YYYY') || CASE WHEN fst.f=${M0} THEN ' (so far)' ELSE '' END AS "Month of the property's first verified tenant", COUNT(*) AS "Properties that started that month",
  CASE WHEN fst.f + interval '1 month' < ${M0} THEN (COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM pm_ x WHERE x.property_id=fst.property_id AND x.mm=fst.f + interval '1 month')))::text ELSE 'not measurable yet' END AS "Of them, verified a tenant the month after",
  CASE WHEN fst.f + interval '1 month' < ${M0} THEN ${pct("COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM pm_ x WHERE x.property_id=fst.property_id AND x.mm=fst.f + interval '1 month'))", "COUNT(*)")}::text || '%' ELSE 'not measurable yet' END AS "% verified a tenant the month after",
  COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM pm_ x WHERE x.property_id=fst.property_id AND x.mm=${M0})) AS "Of them, also verified a tenant this month (so far)"
 FROM fst WHERE fst.f >= '2025-06-01' GROUP BY fst.f ORDER BY fst.f` },
  method: { name: "KYC · How tenants were verified, last 30 days", display: "table", vs: sfx("% passed", "%"),
    sql: `WITH ${BASE}, ${TB} SELECT CASE doc WHEN 'aadhaar_otp' THEN 'eKYC: Aadhaar OTP' WHEN 'aadhaar_otp_digi' THEN 'eKYC: Aadhaar through DigiLocker' WHEN 'aadhaar_esign' THEN 'eKYC: Aadhaar e-sign' WHEN 'pan_otp' THEN 'eKYC: PAN OTP'
   WHEN 'pan_ocr' THEN 'Photo check: PAN card photo' WHEN 'aadhaar_ocr' THEN 'Photo check: Aadhaar card photo' WHEN 'passport' THEN 'Photo check: passport' WHEN 'dl' THEN 'Photo check: driving licence'
   ELSE 'Other: ' || replace(doc,'_',' ') END AS "Check", COUNT(*) AS "Checks", COUNT(*) FILTER (WHERE vs=1) AS "Passed",
  ${pct("COUNT(*) FILTER (WHERE vs=1)", "COUNT(*)")} AS "% passed", COUNT(DISTINCT property_id) AS "Properties"
 FROM kh WHERE created_at>=now()-interval '30 days' GROUP BY 1 ORDER BY 2 DESC` },
  old_flag: { name: "KYC · Tenants staying today marked Aadhaar verified, no check on record", display: "scalar", vs: {}, sql: `WITH ${FACTS} SELECT SUM(old_flag) AS "Tenants" FROM f` },
  setting: { name: "KYC · The KYC setting, and use", display: "table", vs: {},
    sql: `WITH ${FACTS} SELECT setting AS "KYC setting", COUNT(*) FILTER (WHERE sw_on OR setting='Off') AS "Properties", COUNT(*) FILTER (WHERE NOT sw_on AND setting<>'Off') AS "Setting chosen but KYC switched off",
  COUNT(*) FILTER (WHERE ok30>0) AS "Properties that verified a tenant (30 days)" FROM f GROUP BY 1 ORDER BY 2 DESC` },
  act_credits: { name: "KYC · No credits left, tenants moving in", display: "table", vs: {}, sql: ACT("l.no_credits AND l.mi30>0", "SUM(l.mi30_unver) DESC") },
  act_never: { name: "KYC · On, never verified, tenants living there", display: "table", vs: {}, sql: ACT("l.lvl='6 On, never verified' AND l.act>0") },
  act_slip: { name: "KYC · Used to verify, stopped", display: "table", vs: {}, sql: ACT("l.lvl IN ('4 Stopped verifying 31 to 60 days ago','5 Stopped verifying over 60 days ago')") },
  act_low: { name: "KYC · Verifying, but most new tenants not verified", display: "table", vs: {}, sql: ACT("l.lvl IN ('1 Verifying in 3 of the last 4 months','2 Verifying in 2 of the last 4 months','3 Verifying in the last 30 days only') AND l.mi30>=4 AND l.mi30_ver*4 < l.mi30", "SUM(l.mi30_unver) DESC") },
  act_off: { name: "KYC · KYC switched off", display: "table", vs: {}, sql: ACT("NOT l.sw_on") },
  act_backlog: { name: "KYC · Verifying, but most tenants living there not verified", display: "table", vs: {}, sql: ACT("l.lvl IN ('1 Verifying in 3 of the last 4 months','2 Verifying in 2 of the last 4 months','3 Verifying in the last 30 days only') AND l.act>=10 AND l.act_ver*2 < l.act") },
  props: { name: "KYC · Every active property, its level and next action", display: "table", vs: {},
    sql: `WITH ${FACTS}, ${OWN}, ${PM}
 SELECT f.pg_name AS "Property", own.nm AS "Owner", pr.city AS "City", COALESCE(pm.nm,'not assigned') AS "Portfolio manager", f.lvl AS "Level", ${NEXT} AS "Next action", f.setting AS "KYC setting",
  f.act AS "Active tenants", f.act_ver AS "Verified", f.act_unver AS "Not verified", f.mi30 AS "Moved in (30 days)", f.mi30_unver AS "Moved in, not verified",
  ${CL("f.credits_left")} AS "KYC Credits left (owner account)", ${ISTU("f.last_ver")} AS "Last tenant verified"
 FROM f JOIN property pr ON pr.id=f.property_id LEFT JOIN own ON own.pg_id=f.pg_id LEFT JOIN pm ON pm.pg_id=f.pg_id
 WHERE TRUE [[AND f.lvl = {{level}}]] ${OWNF("f.pg_id", "f.pg_name")} ORDER BY f.lvl, f.act_unver DESC` },
  owners_lvl: { name: "KYC · Which owners, at what level", display: "table", vs: {},
    sql: `WITH ${FACTS}, ${OWN}, ${PM}
 SELECT MAX(COALESCE(own.nm, f.pg_id)) AS "Owner", COALESCE(MAX(pm.nm),'not assigned') AS "Portfolio manager", MIN(f.lvl) AS "Highest level among its properties", COUNT(*) AS "Active properties", COUNT(*) FILTER (WHERE f.lvl >= '4') AS "Properties not verifying now",
  SUM(f.act) AS "Active tenants", SUM(f.act_unver) AS "Not verified", SUM(f.mi30_unver) AS "Moved in, not verified (30 days)", ${RS}*SUM(f.mi30_unver) AS "Rs not earned (new tenants not verified x Rs ${RS})",
  ${CL("MIN(f.credits_left)")} AS "KYC Credits left", ${ISTU("MAX(f.last_ver)")} AS "Last tenant verified"
 FROM f LEFT JOIN own ON own.pg_id=f.pg_id LEFT JOIN pm ON pm.pg_id=f.pg_id
 WHERE TRUE ${OWNF("f.pg_id", "f.pg_name")} GROUP BY f.pg_id HAVING TRUE [[AND MIN(f.lvl) = {{level}}]] ORDER BY SUM(f.act_unver) DESC` },
};

const NOTE = {
  ex_props: "The headline: active properties where at least one tenant was verified in the last 30 days. Verified = a KYC check passed, the same rule as the manager app's Tenant Verification block. The change compares with the same count 30 days ago, among properties active today.",
  ex_power: "Tenants verified in 3 of the last 4 calendar months, one of them in the last 30 days. The change compares with the same rule 30 days ago, among properties active today.",
  ex_ten: "The second goal: every active tenant verified. Tenants staying today at active properties who have ever passed a KYC check.",
  ex_props_pct: "Out of all active properties.", ex_power_pct: "Out of all active properties.", ex_ten_pct: "Out of all tenants staying today at active properties.",
  ex_mi: "Tenants whose joining date is in the last 30 days (still staying or already left), and how many have passed a KYC check (before or after joining). Each unverified tenant is one Aadhaar check not sold, valued at the average Rs 49 a credit actually paid.",
  ex_lever: "Built from the same numbers as the rest of the page, so it updates with the data and the filter.",
  chain: "Each step is counted on its own, not as a funnel: a property can verify a tenant who joined earlier, or have KYC switched off and still verify from the manager app.",
  rev_now: "Everything in Rs, for the last 30 days only. Cash received is money that came in: KYC packs the RentOk team sold through Sales Hub (these packs can include stamp papers and police verification; the next row is KYC Credits alone), and KYC Credits owners bought in the app. Credits the RentOk team adds by hand are paid through those Sales Hub bills, so they are not valued again here. The last three rows are estimates at the average Rs 49 a credit actually paid, not cash: what the checks run are worth, and what new tenants not verified would have earned. Based on says what each row counts.",
  rev_month: "KYC Credits used (one per Aadhaar check) against credits given, by month (IST), for owner accounts with an active property. Rs received in the app is cash for credits bought in the app. Team-added credits are paid outside the app, valued at the average Rs 49 actually paid. The last column is recorded cash: Sales Hub bills whose due type names KYC, by the month they were paid (IST), including packs with stamps and police verification.",
  weekly: "Active properties where a tenant was verified each week (IST), weeks starting Monday. The last week is not finished, marked so far. The tenants verified each week are in the table under it.",
  weekly_tbl: "The same weeks in time order: properties, and tenants verified. One tenant or task counts once per week.",
  movein_month: "Tenants by the month they joined, and how many of them have passed a KYC check. Staying and moved-out tenants both count. Recent months can still rise as tenants verify late. This month is not finished, marked so far.",
  levels: "Every active property gets one level. On, never verified = KYC setting on, no tenant ever verified. Switched off, never verified = KYC setting off and nobody ever verified. A property that is off now but verified before keeps its use level; the switched-off list has them all. An owner with properties at several levels counts in each row, so the owner column does not add up to the owner table beside it.",
  owner_levels: "Each owner account counted once, at the highest level any of its properties reaches (level 1 is the highest). Each level's meaning is in the last column.",
  keep: "Properties grouped by the month their first tenant was verified. Verified a tenant the month after = at least one tenant verified in the next calendar month. A month that has not closed shows 'not measurable yet'.",
  method: "Every KYC check in the last 30 days at active properties. eKYC = Aadhaar OTP, Aadhaar through DigiLocker, Aadhaar e-sign or PAN OTP. Photo or by hand = a document photo check, or marked by the team. PAN card photo has a low pass rate because a photo check needs a readable picture.",
  setting: "The property's KYC setting. 'Setting chosen but KYC switched off' = a tenant group is chosen but KYC itself is off, so it does not run in the tenant app.",
  act_credits: "The owner account has no KYC Credits left, and tenants moved in during the last 30 days. Suggested action: top up, or sell a pack. Ranked by new tenants not verified. Rs not earned = new tenants not verified x Rs 49.",
  act_never: "KYC switched on in the property settings, tenants living there, nobody ever verified. Suggested action: show the owner how tenants verify. Ranked by tenants not verified.",
  act_slip: "Tenants were verified before, nobody in the last 31 days or more. Suggested action: call, check credits and the setting. Ranked by tenants not verified.",
  act_low: "Verified a tenant in the last 30 days, but fewer than a quarter of the 4 or more new tenants are verified. Suggested action: remind the manager to verify at move-in. Ranked by new tenants not verified.",
  act_off: "KYC setting off today, whether or not the property verified tenants before. Suggested action: ask why, show the safety case. Ranked by tenants not verified.",
  act_backlog: "Verified a tenant in the last 30 days, but fewer than half of its 10 or more tenants living there are verified. Suggested action: verify the tenants already living there. Ranked by tenants not verified.",
  old_flag: "Tenants staying today at active properties, marked Aadhaar verified on their profile (by the team or an old app version) with no KYC check on record. Older data. The page counts them as not verified.",
  props: "Every active property, with its level and next action. Sorted by level, then most tenants not verified. Pick a level in the Level filter to get a working list. KYC Credits left 0 = none left; the record sometimes shows more checks than credits, shown as 0. Metabase shows the first 2,000 rows here; download the card (the arrow at its top right) for all of them.",
  owners_lvl: "The same, one row per owner account, most tenants not verified first. Metabase shows the first 2,000 rows; download the card for all of them. The owner's level is the highest level any of its properties reaches (level 1 is the highest); Properties not verifying now counts the ones that stopped or never verified behind it. Rs not earned = new tenants not verified in 30 days x Rs 49. The Level filter picks owners by the highest level any of their properties reaches.",
};

const TITLE = {
  ex_props: "Properties that verified a tenant (30 days)", ex_power: "Properties verifying tenants in 3 of the last 4 months", ex_ten: "Tenants staying today who are verified (share of all of them is in the row below)",
  ex_props_pct: "of active properties", ex_power_pct: "of active properties", ex_ten_pct: "of active tenants", ex_mi: "New tenants (30 days): verified, and money left",
  ex_lever: "What this means, and the biggest lever", chain: "The steps, each counted on its own (not a funnel), with owner accounts",
  rev_now: "Revenue, last 30 days: cash received and what is not earned yet", rev_month: "Month by month: KYC Credits used, and given (free with a new property, or added by RentOk)",
  weekly: "Week by week: properties verifying a tenant", weekly_tbl: "Week by week: properties and tenants verified (all 12 weeks)", movein_month: "Month by month: tenants who moved in, and how many are verified",
  levels: "Levels, properties", owner_levels: "Levels, owner accounts", keep: "Do properties keep verifying? By month of the first one",
  method: "How tenants were verified (30 days)", setting: "The KYC setting, and use",
  act_credits: "No KYC Credits left, tenants moving in: top up", act_never: "KYC switched on, never verified: show how tenants verify",
  act_slip: "Used to verify, stopped: call and restart", act_low: "Most new tenants not verified: remind at move-in (most unverified first)", act_off: "KYC switched off: ask why", act_backlog: "Most tenants living there not verified: verify them", old_flag: "Tenants staying today, marked verified with no check on record",
  props: "Every active property, its level and next action", owners_lvl: "Which owners, at what level",
};

const H = (t) => ({ text: `## ${t}`, w: 24, h: 1 }), T = (text, h, w = 24) => ({ text, w, h }), K = (card, w, h) => ({ card, w, h });
const layout = [
  T(`# KYC: are tenants at every property verified?

**The goal:** "all the property and all the tenants should be KYC-verified as much as possible. That is our biggest source of revenue." So two goals: every active property verifies its tenants, and every active tenant is verified. Active = Rs 100 or more collected in the last 90 days.

**The headline:** active properties that verified a tenant in the last 30 days. New tenants not verified are where the money is.

**How to read this page:** each heading is a question, and the i beside a card says what it counts. Counts are for the last 30 days unless the card says otherwise.

**Filters:** Sales Hub changes every card. Level and Owner or property change only the lists of owners and properties.`, 5),
  H("At a glance"),
  K("ex_props", 8, 3), K("ex_power", 8, 3), K("ex_ten", 8, 3), K("ex_props_pct", 8, 1), K("ex_power_pct", 8, 1), K("ex_ten_pct", 8, 1),
  K("ex_mi", 24, 2), K("ex_lever", 24, 4),
  H("1. Where are we against the goal?"),
  K("chain", 24, 7),
  H("2. Revenue: what KYC earns, and what is left on the table"),
  K("rev_now", 24, 10), K("rev_month", 24, 7),
  H("3. Is it growing?"),
  K("weekly", 24, 7), K("weekly_tbl", 24, 9), K("movein_month", 24, 7),
  H("4. How many properties at each level?"),
  K("levels", 24, 6), K("owner_levels", 24, 6),
  H("5. Do properties keep verifying?"),
  K("keep", 24, 9),
  H("6. Who should we act on? (most tenants to verify first)"),
  T(`Six lists, one row per owner account, ranked by tenants not verified. Every tenant not verified is one KYC Credit RentOk can sell. Each list's title ends with the suggested action. **Portfolio manager** comes from Sales Hub; "not assigned" means Sales Hub names no portfolio manager for this owner. An owner can be in more than one list.`, 4),
  K("act_credits", 24, 10), K("act_never", 24, 10), K("act_slip", 24, 10), K("act_low", 24, 10), K("act_backlog", 24, 10), K("act_off", 24, 10),
  H("7. Which properties and owners, at what level"),
  K("props", 24, 10), K("owners_lvl", 24, 10),
  H("8. How tenants verify, and the KYC setting"),
  K("method", 24, 6), K("setting", 16, 5), K("old_flag", 8, 5),
  H("9. What this page cannot show yet, and what is not in it"),
  T(`- **Who ran the check, tenant or manager:** not recorded on the check.
- **Credits added by the RentOk team:** their cash is in the Sales Hub KYC bills (under Revenue), but a bill does not say how many credits it holds, so credits used are valued at the average price actually paid, Rs 49 a credit.
- **What the tenant app shows at 0 credits,** and whether a failed check uses a credit: not checked yet.
- **Older data:** some tenants are marked Aadhaar verified with no check on record. They are counted as not verified.
- **Not in this dashboard:** online stamping and police verification (sold in KYC packs; the [Add-ons dashboard](https://metabase.rentok.com/dashboard/267) has them), KYC for each party on an agreement, and staff KYC.`, 4),
  H("Words on this page"),
  T(`- **Active property:** Rs 100 or more collected in the last 90 days, from RentOk's list of active properties. Test, deleted and locked properties, the demo property and RentOk's own plans account are left out.
- **Verified:** the tenant passed a KYC check. **eKYC:** Aadhaar OTP (the code goes to the phone linked to the tenant's Aadhaar), Aadhaar through DigiLocker, Aadhaar e-sign or PAN OTP.
- **KYC Credits:** one Aadhaar check. Credits belong to the owner account. Every new property comes with 5 free. In-app list price Rs 99; the RentOk team sells them outside the app, at an average Rs 49. Money on this page uses the average Rs 49.
- **Moved in / new tenant:** a tenant whose joining date is in the last 30 days, still staying or already left. **Money left on the table:** new tenants not verified, at the average Rs 49 each. **Blocked:** of those, the ones at owners with no credits left.
- **Owner account:** one owner's RentOk sign-up, holding all their properties. An owner account takes the highest level any of its properties reaches (level 1 is the highest).
- **Levels:** each level's name says what it means. **Verifying in 3 of the last 4 months:** tenants verified in 3 of the last 4 calendar months, one of them in the last 30 days; one month can be missed. **Verifying in 2 of the last 4 months:** the last 30 days and one more of the last 4 months. **Verifying in the last 30 days only:** the last 30 days and no other month. **Stopped verifying 31 to 60 days ago** and **over 60 days ago:** when the last tenant was verified. **On, never verified:** KYC setting on, nobody ever verified. **Switched off, never verified:** KYC setting off and nobody ever verified.`, 7),
];

NEW.weekly_tbl = { name: NEW.weekly.name.replace(/·.*/, "· Week by week, the numbers"), display: "table", vs: {}, sql: NEW.weekly.sql };
const sqlOf = (k) => NEW[k]?.sql;
const LEVELS = ["1 Verifying in 3 of the last 4 months", "2 Verifying in 2 of the last 4 months", "3 Verifying in the last 30 days only", "4 Stopped verifying 31 to 60 days ago", "5 Stopped verifying over 60 days ago", "6 On, never verified", "7 Switched off, never verified"];
const SH = ["Any Sales Hub account", "Paid plan running today", "Not in Sales Hub"];
// one sentence per row: a Metabase table cell does not wrap, so a long sentence was cut off on the dashboard
NEW.ex_lever.sql = `SELECT s AS "What this means, and the biggest lever" FROM (${NEW.ex_lever.sql}) z, regexp_split_to_table(z."What this means, and the biggest lever", '(?<=\\.) ') s`;
module.exports = {
  dashboardId: Number(require("./built.json").did), tabName: "KYC", NEW, NOTE, TITLE, layout, sqlOf,
  PARAMS: { saleshub: "saleshub_param", level: "level_param", owner: "owner_param" },
  EXTRA_PARAMS: [
    { id: "saleshub_param", name: "Sales Hub", slug: "sales_hub", type: "category", sectionId: "string", values_source_type: "static-list", values_source_config: { values: SH } },
    { id: "level_param", name: "Level", slug: "level", type: "category", sectionId: "string", values_source_type: "static-list", values_source_config: { values: LEVELS } },
    { id: "owner_param", name: "Owner or property", slug: "owner", type: "category", sectionId: "string" }],
  checks: async ({ mb, g, eq }) => {
    const lv = (v) => g("levels", v) || [], n = (v, l) => Number(lv(v).find((r) => r[0] === l)?.[2] ?? 0);
    for (const v of ["all", ...SH]) {
      const hd = g("ex_props", v)?.at(-1)[1], power = g("ex_power", v)?.at(-1)[1], ch = g("chain", v);
      eq(hd, ch?.[3][2], `${v}: headline = chain step 4`); eq(power, ch?.[5][2], `${v}: 3 of 4 months = chain Power`);
      eq(power, n(v, "1 Verifying in 3 of the last 4 months"), `${v}: 3 of 4 months = levels Power`); eq(hd, n(v, "1 Verifying in 3 of the last 4 months") + n(v, "2 Verifying in 2 of the last 4 months") + n(v, "3 Verifying in the last 30 days only"), `${v}: headline = Power + Regular + Light`);
      const rv = g("rev_now", v), row = (w) => rv?.find((r) => r[0].startsWith(w)); eq(Number(row("Of them, at owners with no")?.[1] ?? 0) <= Number(row("Money not earned")?.[1] ?? 0), true, `${v}: blocked <= money not earned`);
      eq(Math.abs(Number(g("ex_mi", v)?.[0][3]) - Number(row("Money not earned")?.[1]) / RS) <= 2, true, `${v}: new tenants not verified agree, glance ${g("ex_mi", v)?.[0][3]} vs revenue ${Number(row("Money not earned")?.[1]) / RS} (within 2: fetched seconds apart)`);
      eq(!!g("ex_lever", v)?.[0]?.[0], true, `${v}: lever sentence not blank`);
      eq(Number(row("Of them, KYC Credits only")?.[2] ?? -1) <= Number(row("KYC bills collected")?.[2] ?? -2), true, `${v}: KYC Credits-only bills <= all KYC bills`);
    }
    for (const k of ["ex_props", "ex_power"]) eq(g(k, SH[0]).at(-1)[1] + g(k, SH[2]).at(-1)[1], g(k).at(-1)[1], `${k}: in + not in Sales Hub = all`);
    const P = (tag, value) => [{ type: "category", target: ["variable", ["template-tag", tag]], value }];
    // independent counts, straight from the tables and card 1480, both sides in one query (live rows move during a run)
    const ind = await mb.run(`SELECT (SELECT COUNT(*) FROM {{#1480-active-rentok-properties-base}} x), (SELECT SUM("Properties") FROM (${sqlOf("levels")}) a), (SELECT COUNT(*) FROM (${sqlOf("props")}) b),
      (SELECT COUNT(DISTINCT t.property_id) FROM kyc_history k JOIN tenant t ON t.id=k.tenant_uuid WHERE k.verification_status=1 AND k.created_at>now()-interval '30 days' AND t.property_id IN (SELECT x.property_id FROM {{#1480-active-rentok-properties-base}} x)),
      (SELECT COUNT(*) FROM kyc_requests WHERE user_type=1 AND kyc_type=1 AND created_at>now()-interval '30 days' AND pg_id IN (SELECT x.pg_id FROM {{#1480-active-rentok-properties-base}} x))`);
    const [b, ls, ps, iv, iu] = (ind.rows?.[0] || []).map(Number);
    eq(ls, b, "levels add up to card 1480 active properties"); eq(ps, b, "every active property is in the table");
    eq(Math.abs(g("ex_props").at(-1)[1] - iv) <= 3, true, `headline ${g("ex_props").at(-1)[1]} = independent count ${iv} (within 3)`);
    const usedRs = Number(g("rev_now").find((r) => r[0].startsWith("Value of the checks run"))?.[1]); eq(Math.abs(usedRs / RS - iu) <= 3, true, `credits used ${usedRs / RS} = independent count ${iu} (within 3)`);
    // no double count: credits the RentOk team adds are paid through Sales Hub bills, so the card never values them; cash rows are Sales Hub bills and in-app purchases only,
    // and no in-app purchase in the last 30 days matches a Sales Hub KYC bill paid the same IST day for the same amount
    eq(g("rev_now").filter((r) => r[2] === "cash received").map((r) => r[0].split(":")[0].split(",")[0]).join("|"), "Cash received|Of them|Cash received", "revenue: cash rows are Sales Hub bills, a part of them, and in-app purchases only");
    eq(g("rev_now").some((r) => /added by the RentOk team/i.test(r[0])), false, "revenue: credits added by the RentOk team are not valued (their cash is in the Sales Hub bills)");
    const dc = await mb.run(`SELECT COUNT(*) FROM kyc_payments k WHERE k.amount_paid>0 AND k.created_at>=now()-interval '30 days' AND EXISTS (SELECT 1 FROM invoices i JOIN property p ON p.id=i.property_fk_id WHERE p.pg_id='${PLANS}' AND i.is_active=1 AND i.due_type ILIKE '%KYC%' AND i.paid_amount=k.amount_paid AND i.paid_date::date=(k.created_at AT TIME ZONE 'Asia/Kolkata')::date)`);
    eq(Number(dc.rows?.[0][0]), 0, "revenue: no in-app KYC purchase matches a Sales Hub KYC bill (same day, same amount)");
    const pw = await mb.run(sqlOf("props"), P("level", "1 Verifying in 3 of the last 4 months")); eq(pw.rows?.length, g("ex_power").at(-1)[1], "Level filter Power lists the power properties");
    for (const L of LEVELS) { const q = await mb.run(`SELECT (SELECT COUNT(*) FROM (${sqlOf("props")}) a), (SELECT SUM("Properties") FROM (${sqlOf("levels")}) b WHERE "Level"='${L}')`, P("level", L)); eq(Number(q.rows?.[0][0]), Number(q.rows?.[0][1] ?? 0), `Level filter '${L}' lists exactly that level`); }
    const ow = await mb.run(sqlOf("owners_lvl"), P("level", "1 Verifying in 3 of the last 4 months")); eq(!!ow.rows && ow.rows.every((r) => r[2] === "1 Verifying in 3 of the last 4 months"), true, `Level filter on owners (${ow.rows?.length} rows)`);
    const first = g("owners_lvl")?.[0]?.[0] || "", word = (first.match(/[A-Za-z]{4,}/) || [""])[0];
    const os = await mb.run(sqlOf("owners_lvl"), P("owner", word)); eq(!!os.rows?.length && os.rows.some((r) => r[0] === first), true, `owner search '${word}' finds ${first} (${os.rows?.length} rows)`);
    for (const k of ["act_credits", "act_never", "act_slip", "act_low", "act_backlog", "act_off"]) { const r = await mb.run(sqlOf(k), P("owner", word)); eq(!!r.rows, true, `${k} with owner search runs (${r.rows?.length} rows)`); }
  },
};

require("../cut.js")(module.exports, {
  steps: [
    ["st_on", "1 Switched on", "Today: KYC switched on", "Active properties whose KYC setting is on today: all tenants, long stay only or short stay only."],
    ["st_new", "5 Verified a new tenant", "Last 30 days: verified a new tenant", "Active properties where at least one tenant who joined in the last 30 days is verified."],
  ],
  titles: { ex_props: "Last 30 days: verified a tenant", ex_power: "Last 4 months: verified in 3 of them", ex_ten: "Today: tenants staying who are verified", ex_ten_pct: "of tenants staying today" },
  words: (w) => w + "\n- **Long stay only / short stay only:** the property asks for KYC only from tenants on long stays, or only from tenants on short stays. **All tenants:** from everyone.",
  layout: ({ H, T, K, intro, cannot, words }) => [
    intro,
    H("At a glance: four steps, each with its own time window"),
    K("st_on", 6, 3), K("ex_props", 6, 3), K("st_new", 6, 3), K("ex_power", 6, 3),
    K("st_on_pct", 6, 1), K("ex_props_pct", 6, 1), K("st_new_pct", 6, 1), K("ex_power_pct", 6, 1),
    K("ex_ten", 8, 3), K("ex_lever", 16, 4), K("ex_ten_pct", 8, 1),
    K("ex_mi", 24, 2),
    H("1. Revenue, last 30 days, in Rs"), K("rev_now", 24, 6),
    H("2. Is it growing?"), K("weekly", 24, 7),
    H("3. Who should we act on? (most tenants to verify first)"),
    T("Four lists, one row per owner account, ranked by tenants not verified. Every tenant not verified is one KYC Credit RentOk can sell. Each title ends with the suggested action. **Portfolio manager** comes from Sales Hub; \"not assigned\" means Sales Hub names none. An owner can be in more than one list.", 2),
    K("act_credits", 24, 10), K("act_never", 24, 10), K("act_slip", 24, 10), K("act_low", 24, 10),
    H("4. Every active property, its level and next action"), K("props", 24, 10),
    H("5. What this page cannot show yet"), cannot,
    H("Words on this page"), words,
  ],
  checkOnly: ["chain", "levels", "owners_lvl"],
});

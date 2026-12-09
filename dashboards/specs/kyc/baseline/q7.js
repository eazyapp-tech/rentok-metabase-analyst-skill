const mb=require('../../../mb.js');
const B=`base AS MATERIALIZED (SELECT x.property_id, x.pg_id FROM {{#1480-active-rentok-properties-base}} x)`;
const A=`acct AS MATERIALIZED (SELECT DISTINCT pg_id FROM base)`;
const Q={
 used_month:`WITH ${B}, ${A} SELECT to_char(date_trunc('month', created_at AT TIME ZONE 'Asia/Kolkata'),'YYYY-MM') m, COUNT(*) used, COUNT(*) FILTER (WHERE pg_id IN (SELECT pg_id FROM acct)) used_active FROM kyc_requests WHERE created_at>='2026-01-01' GROUP BY 1 ORDER BY 1`,
 added_month:`WITH ${B}, ${A} SELECT to_char(date_trunc('month', created_at AT TIME ZONE 'Asia/Kolkata'),'YYYY-MM') m, SUM(credits_allotted) FILTER (WHERE amount_paid>0) bought, SUM(amount_paid) rs, SUM(credits_allotted) FILTER (WHERE COALESCE(amount_paid,0)=0 AND payment_gateway='new_property') free_new, SUM(credits_allotted) FILTER (WHERE COALESCE(amount_paid,0)=0 AND payment_gateway<>'new_property') free_other FROM kyc_payments WHERE created_at>='2026-01-01' AND pg_id IN (SELECT pg_id FROM acct) GROUP BY 1 ORDER BY 1`,
 split_ever:`WITH ${B}, ${A} SELECT SUM(credits_allotted) FILTER (WHERE amount_paid>0) bought, SUM(amount_paid) rs, SUM(credits_allotted) FILTER (WHERE COALESCE(amount_paid,0)=0 AND payment_gateway='new_property') free_new, SUM(credits_allotted) FILTER (WHERE COALESCE(amount_paid,0)=0 AND payment_gateway<>'new_property') free_other, (SELECT COUNT(*) FROM kyc_requests WHERE pg_id IN (SELECT pg_id FROM acct)) used FROM kyc_payments WHERE pg_id IN (SELECT pg_id FROM acct)`,
 newprop_per:`SELECT credits_allotted, COUNT(*) FROM kyc_payments WHERE payment_gateway='new_property' AND created_at>='2026-06-01' GROUP BY 1 ORDER BY 2 DESC LIMIT 5`,
 zero_movein:`WITH ${B}, ${A}, al AS (SELECT pg_id, SUM(credits_allotted) cr FROM kyc_payments WHERE pg_id IN (SELECT pg_id FROM acct) GROUP BY 1), us AS (SELECT pg_id, COUNT(*) u FROM kyc_requests WHERE pg_id IN (SELECT pg_id FROM acct) GROUP BY 1),
  z AS (SELECT a.pg_id FROM acct a LEFT JOIN al USING(pg_id) LEFT JOIN us USING(pg_id) WHERE COALESCE(al.cr,0)-COALESCE(us.u,0)<=0),
  mi AS MATERIALIZED (SELECT t.id, b.pg_id FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status=1 AND t.date_of_joining::date BETWEEN current_date-30 AND current_date),
  v AS (SELECT DISTINCT k.tenant_uuid FROM kyc_history k JOIN mi ON mi.id=k.tenant_uuid WHERE k.verification_status=1)
  SELECT COUNT(DISTINCT mi.pg_id) accts_zero_with_movein, COUNT(*) movein, COUNT(*) FILTER (WHERE v.tenant_uuid IS NULL) unverified FROM mi JOIN z ON z.pg_id=mi.pg_id LEFT JOIN v ON v.tenant_uuid=mi.id`,
 method:`WITH ${B}, tb AS MATERIALIZED (SELECT t.id FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status=1),
  lk AS (SELECT DISTINCT ON (k.tenant_uuid) k.tenant_uuid, CASE WHEN lower(k.verification_document) IN ('aadhaar_otp','aadhaar_otp_digi','aadhaar_esign','pan_otp') THEN 'ekyc' ELSE 'manual' END m FROM kyc_history k JOIN tb ON tb.id=k.tenant_uuid WHERE k.verification_status=1 ORDER BY k.tenant_uuid, k.created_at DESC)
  SELECT (SELECT COUNT(*) FROM tb) active, COUNT(*) FILTER (WHERE m='ekyc') ekyc, COUNT(*) FILTER (WHERE m='manual') manual FROM lk`,
};
(async()=>{await mb.login();for(const [k,s] of Object.entries(Q)){const r=await mb.run(s);console.log('##',k,JSON.stringify(r).slice(0,1400));}})();

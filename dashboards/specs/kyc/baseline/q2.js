const mb=require('../../../mb.js');
const B=`base AS MATERIALIZED (SELECT x.property_id, x.pg_id FROM {{#1480-active-rentok-properties-base}} x)`;
const T=`tb AS MATERIALIZED (SELECT t.id, t.property_id, t.status, t.date_of_joining::date doj, t.is_short_term st, t.is_aadhar_verified av FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status IN (0,1)),
 kh AS MATERIALIZED (SELECT k.tenant_uuid, k.created_at, k.verification_status vs, lower(k.verification_document) doc FROM kyc_history k JOIN tb ON tb.id=k.tenant_uuid)`;
const Q={
 h30:`WITH ${B}, ${T} SELECT COUNT(DISTINCT tb.property_id) FILTER (WHERE kh.vs=1 AND kh.created_at>=now()-interval '30 days') props_ver30,
   COUNT(DISTINCT tb.property_id) FILTER (WHERE kh.created_at>=now()-interval '30 days') props_try30,
   COUNT(DISTINCT kh.tenant_uuid) FILTER (WHERE kh.vs=1 AND kh.created_at>=now()-interval '30 days') ten_ver30,
   COUNT(*) FILTER (WHERE kh.created_at>=now()-interval '30 days') att30, COUNT(*) FILTER (WHERE kh.vs=1 AND kh.created_at>=now()-interval '30 days') ok30,
   COUNT(DISTINCT tb.property_id) FILTER (WHERE kh.vs=1) props_ever
   FROM kh JOIN tb ON tb.id=kh.tenant_uuid`,
 movein:`WITH ${B}, ${T}, v AS (SELECT DISTINCT tenant_uuid FROM kh WHERE vs=1)
   SELECT COUNT(*) movein30, COUNT(v.tenant_uuid) ver, COUNT(*) FILTER (WHERE tb.av) av_flag, COUNT(DISTINCT tb.property_id) props_with_movein,
    COUNT(*) FILTER (WHERE tb.st) st, COUNT(v.tenant_uuid) FILTER (WHERE tb.st) st_ver
   FROM tb LEFT JOIN v ON v.tenant_uuid=tb.id WHERE tb.status=1 AND tb.doj>=current_date-30 AND tb.doj<=current_date`,
 active:`WITH ${B}, ${T}, v AS (SELECT DISTINCT tenant_uuid FROM kh WHERE vs=1)
   SELECT COUNT(*) act, COUNT(v.tenant_uuid) ver, COUNT(*) FILTER (WHERE tb.av) av_flag, COUNT(*) FILTER (WHERE tb.av AND v.tenant_uuid IS NULL) flag_no_hist FROM tb LEFT JOIN v ON v.tenant_uuid=tb.id WHERE tb.status=1`,
 docs30:`WITH ${B}, ${T} SELECT doc, vs, COUNT(*) FROM kh WHERE created_at>=now()-interval '30 days' GROUP BY 1,2 ORDER BY 3 DESC`,
 months:`WITH ${B}, ${T}, pm AS (SELECT DISTINCT tb.property_id, date_trunc('month', kh.created_at AT TIME ZONE 'Asia/Kolkata') mm FROM kh JOIN tb ON tb.id=kh.tenant_uuid WHERE kh.vs=1),
   la AS (SELECT tb.property_id, MAX(kh.created_at) last FROM kh JOIN tb ON tb.id=kh.tenant_uuid WHERE kh.vs=1 GROUP BY 1),
   m4 AS (SELECT property_id, COUNT(*) n FROM pm WHERE mm>=date_trunc('month',now() AT TIME ZONE 'Asia/Kolkata')-interval '3 months' GROUP BY 1)
   SELECT CASE WHEN la.last>=now()-interval '30 days' AND m4.n>=3 THEN '1 Power' WHEN la.last>=now()-interval '30 days' AND m4.n>=2 THEN '2 Regular' WHEN la.last>=now()-interval '30 days' THEN '3 Light'
     WHEN la.last>=now()-interval '60 days' THEN '4 Slipping' WHEN la.last IS NOT NULL THEN '5 Dormant' ELSE 'never' END lvl, COUNT(*)
   FROM base b LEFT JOIN la ON la.property_id=b.property_id LEFT JOIN m4 ON m4.property_id=b.property_id GROUP BY 1 ORDER BY 1`,
 credits:`WITH ${B}, a AS (SELECT DISTINCT pg_id FROM base), al AS (SELECT pg_id, SUM(credits_allotted) cr FROM kyc_payments WHERE pg_id IN (SELECT pg_id FROM a) GROUP BY 1),
   us AS (SELECT pg_id, COUNT(*) u, COUNT(*) FILTER (WHERE created_at>=now()-interval '30 days') u30 FROM kyc_requests WHERE pg_id IN (SELECT pg_id FROM a) GROUP BY 1)
   SELECT COUNT(*) accts, COUNT(al.pg_id) with_credits_ever, COUNT(*) FILTER (WHERE COALESCE(al.cr,0)-COALESCE(us.u,0)<=0) zero_left,
    COUNT(*) FILTER (WHERE COALESCE(al.cr,0)-COALESCE(us.u,0)<=0 AND us.u30>0) zero_but_used30, COUNT(*) FILTER (WHERE COALESCE(al.cr,0)-COALESCE(us.u,0) BETWEEN 1 AND 10) low,
    COUNT(*) FILTER (WHERE us.u30>0) used30, COUNT(*) FILTER (WHERE COALESCE(al.cr,0)-COALESCE(us.u,0)<0) negative
   FROM a LEFT JOIN al USING(pg_id) LEFT JOIN us USING(pg_id)`,
 paid:`WITH ${B} SELECT COUNT(DISTINCT p.pg_id) payers_ever, COUNT(DISTINCT p.pg_id) FILTER (WHERE p.created_at>=now()-interval '90 days') payers90, SUM(p.amount_paid) FILTER (WHERE p.created_at>=now()-interval '90 days') amt90, SUM(p.credits_allotted) FILTER (WHERE p.created_at>=now()-interval '90 days') cr90
   FROM kyc_payments p WHERE p.amount_paid>0 AND p.pg_id IN (SELECT pg_id FROM base)`,
};
(async()=>{await mb.login();for(const [k,s] of Object.entries(Q)){try{const r=await mb.run(s);const d=r.json?.data;console.log('##',k, d? JSON.stringify([d.cols.map(c=>c.name),...d.rows]) : JSON.stringify(r.json?.error||r).slice(0,400));}catch(e){console.log('##',k,'ERR',e.message)}}})();

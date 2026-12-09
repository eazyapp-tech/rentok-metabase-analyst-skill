const mb=require('../../../mb.js');
const B=`base AS MATERIALIZED (SELECT x.property_id, x.pg_id FROM {{#1480-active-rentok-properties-base}} x)`;
const Q={
 overall:`SELECT COUNT(*) n, COUNT(DISTINCT pg_id) accts, MIN(created_at) first, MAX(created_at) last, COUNT(*) FILTER (WHERE created_at>=now()-interval '30 days') n30, COUNT(*) FILTER (WHERE linking_status) linked FROM kyc_requests`,
 bytype:`SELECT user_type, kyc_type, COUNT(*) n, COUNT(*) FILTER (WHERE created_at>=now()-interval '30 days') n30, COUNT(*) FILTER (WHERE user_uuid IS NOT NULL) has_uuid FROM kyc_requests GROUP BY 1,2 ORDER BY 3 DESC`,
 bymonth:`SELECT date_trunc('month',created_at)::date m, COUNT(*) n, COUNT(DISTINCT pg_id) accts FROM kyc_requests WHERE created_at>='2025-06-01' GROUP BY 1 ORDER BY 1`,
 match:`WITH ${B}, k AS (SELECT * FROM kyc_requests WHERE created_at>=now()-interval '30 days' AND user_type=1)
  SELECT COUNT(*) n, COUNT(t1.id) by_fb, COUNT(t2.id) by_uuid, COUNT(COALESCE(t2.id,t1.id)) any_t, COUNT(*) FILTER (WHERE EXISTS(SELECT 1 FROM base b JOIN property p ON p.id=b.property_id WHERE p.pg_id=k.pg_id)) acct_active
  FROM k LEFT JOIN LATERAL (SELECT id FROM tenant t WHERE t.firebase_id=k.user_id LIMIT 1) t1 ON true LEFT JOIN LATERAL (SELECT id FROM tenant t WHERE t.id::text=k.user_uuid::text LIMIT 1) t2 ON true`,
 pay:`SELECT source, payment_gateway, COUNT(*) n, SUM(credits_allotted) cr, SUM(amount_paid) amt, COUNT(*) FILTER (WHERE created_at>=now()-interval '90 days') n90, SUM(amount_paid) FILTER (WHERE created_at>=now()-interval '90 days') amt90 FROM kyc_payments GROUP BY 1,2 ORDER BY 3 DESC LIMIT 20`,
 settings:`WITH ${B} SELECT p.do_tenant_kyc, p.tenant_kyc_setting, COUNT(*) FROM base b JOIN property p ON p.id=b.property_id GROUP BY 1,2 ORDER BY 3 DESC`,
 pks:`WITH ${B} SELECT COUNT(*) n, COUNT(*) FILTER (WHERE s.property_uuid IN (SELECT property_id FROM base)) active, SUM(aadhaar_otp) aotp, SUM(aadhaar_ocr) aocr, SUM(pan) pan, SUM(passport) pp FROM property_kyc_setting s`,
 hist:`SELECT verification_document, verification_status, COUNT(*) n, COUNT(*) FILTER (WHERE created_at>=now()-interval '30 days') n30 FROM kyc_history GROUP BY 1,2 ORDER BY 3 DESC LIMIT 20`,
 tenantflags:`WITH ${B} SELECT COUNT(*) active_tenants, COUNT(*) FILTER (WHERE t.is_aadhar_verified) verified, COUNT(*) FILTER (WHERE t.aadhar_front IS NOT NULL) has_front, COUNT(*) FILTER (WHERE t.police_verification_url IS NOT NULL) police FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status=1`,
 bb:`SELECT COUNT(*) n, MAX(created_at) last FROM booking_bot_kyc`,
};
(async()=>{await mb.login();for(const [k,s] of Object.entries(Q)){try{const r=await mb.run(s);const d=r.json?.data;console.log('##',k, d? JSON.stringify([d.cols.map(c=>c.name),...d.rows]) : JSON.stringify(r.json?.error||r).slice(0,400));}catch(e){console.log('##',k,'ERR',e.message)}}})();

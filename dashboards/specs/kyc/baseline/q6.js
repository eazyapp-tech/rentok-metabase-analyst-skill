const mb=require('../../../mb.js');
const B=`base AS MATERIALIZED (SELECT x.property_id, x.pg_id FROM {{#1480-active-rentok-properties-base}} x)`;
const s=`WITH ${B}, kv AS MATERIALIZED (SELECT t.property_id, k.created_at FROM kyc_history k JOIN tenant t ON t.id=k.tenant_uuid JOIN base b ON b.property_id=t.property_id WHERE k.verification_status=1 AND t.status IN (0,1,2)),
 la AS (SELECT property_id, MAX(created_at) last, COUNT(*) FILTER (WHERE created_at>=now()-interval '30 days') n30, COUNT(DISTINCT date_trunc('month', created_at AT TIME ZONE 'Asia/Kolkata')) FILTER (WHERE created_at AT TIME ZONE 'Asia/Kolkata' >= date_trunc('month',now() AT TIME ZONE 'Asia/Kolkata')-interval '3 months') m4 FROM kv GROUP BY 1)
 SELECT CASE WHEN la.last>=now()-interval '30 days' AND la.m4>=3 THEN '1 Power' WHEN la.last>=now()-interval '30 days' AND la.m4>=2 THEN '2 Regular' WHEN la.last>=now()-interval '30 days' THEN '3 Light'
   WHEN la.last>=now()-interval '60 days' THEN '4 Slipping' WHEN la.last IS NOT NULL THEN '5 Dormant' WHEN p.do_tenant_kyc AND p.tenant_kyc_setting<>0 THEN '6 On, never verified' ELSE '7 Switched off' END lvl, COUNT(*) props, SUM(COALESCE(la.n30,0)) checks30
 FROM base b JOIN property p ON p.id=b.property_id LEFT JOIN la ON la.property_id=b.property_id GROUP BY ROLLUP(1) ORDER BY 1`;
(async()=>{await mb.login();console.log(JSON.stringify(await mb.run(s)));})();

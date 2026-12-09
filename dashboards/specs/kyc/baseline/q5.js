const mb=require('../../../mb.js');
const B=`base AS MATERIALIZED (SELECT x.property_id, x.pg_id FROM {{#1480-active-rentok-properties-base}} x)`;
const s=`WITH ${B}, ev AS MATERIALIZED (SELECT DISTINCT t.property_id FROM kyc_history k JOIN tenant t ON t.id=k.tenant_uuid JOIN base b ON b.property_id=t.property_id WHERE k.verification_status=1),
 mi AS (SELECT DISTINCT t.property_id FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status=1 AND t.date_of_joining::date BETWEEN current_date-90 AND current_date)
 SELECT (p.do_tenant_kyc AND p.tenant_kyc_setting<>0) sw_on, (ev.property_id IS NOT NULL) ever, COUNT(*) props, COUNT(mi.property_id) movein90 FROM base b JOIN property p ON p.id=b.property_id LEFT JOIN ev ON ev.property_id=b.property_id LEFT JOIN mi ON mi.property_id=b.property_id GROUP BY 1,2 ORDER BY 1,2`;
(async()=>{await mb.login();console.log(JSON.stringify(await mb.run(s)));})();

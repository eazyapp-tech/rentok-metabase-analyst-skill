const mb=require('../../../mb.js');
const B=`base AS MATERIALIZED (SELECT x.property_id, x.pg_id FROM {{#1480-active-rentok-properties-base}} x)`;
const Q={
 movein:`WITH ${B}, mi AS MATERIALIZED (SELECT t.id, t.property_id, t.is_short_term st FROM tenant t JOIN base b ON b.property_id=t.property_id WHERE t.status=1 AND t.date_of_joining::date BETWEEN current_date-30 AND current_date),
  v AS MATERIALIZED (SELECT DISTINCT k.tenant_uuid FROM kyc_history k JOIN mi ON mi.id=k.tenant_uuid WHERE k.verification_status=1)
  SELECT COUNT(*) movein30, COUNT(v.tenant_uuid) ver, COUNT(DISTINCT mi.property_id) props, COUNT(DISTINCT mi.property_id) FILTER (WHERE v.tenant_uuid IS NOT NULL) props_ver, COUNT(*) FILTER (WHERE st) st, COUNT(v.tenant_uuid) FILTER (WHERE st) st_ver FROM mi LEFT JOIN v ON v.tenant_uuid=mi.id`,
 paysample:`SELECT created_at::date, source, payment_gateway, credits_allotted, amount_paid FROM kyc_payments WHERE amount_paid>0 ORDER BY created_at DESC LIMIT 12`,
 setting_vs_use:`WITH ${B}, u AS (SELECT DISTINCT t.property_id FROM kyc_history k JOIN tenant t ON t.id=k.tenant_uuid JOIN base b ON b.property_id=t.property_id WHERE k.verification_status=1 AND k.created_at>=now()-interval '30 days')
  SELECT p.do_tenant_kyc, p.tenant_kyc_setting, COUNT(*) props, COUNT(u.property_id) used30 FROM base b JOIN property p ON p.id=b.property_id LEFT JOIN u ON u.property_id=b.property_id GROUP BY 1,2 ORDER BY 3 DESC`,
};
(async()=>{await mb.login();for(const [k,s] of Object.entries(Q)){const r=await mb.run(s);console.log('##',k,JSON.stringify(r).slice(0,1500));}})();

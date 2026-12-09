const mb=require("/Users/eazypg/projects/rentok-metabase-analyst-skill/dashboards/mb.js");
const B="{{#1480-active-rentok-properties-base}}";
const W=(col)=>`COUNT(*) FILTER (WHERE ${col} >= now()-interval '30 days') AS units_30d, COUNT(*) FILTER (WHERE ${col} >= now()-interval '60 days' AND ${col} < now()-interval '30 days') AS units_prev_30d, COUNT(DISTINCT x.property_id) FILTER (WHERE ${col} >= now()-interval '30 days') AS properties_30d`;
const qs={
meta_kyc_history_cols:`SELECT string_agg(column_name||':'||data_type, ', ' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='public' AND table_name='kyc_history'`,
party_types:`SELECT party_type, COUNT(*), MAX(created_at) FROM tenant_agreement_state GROUP BY 1 ORDER BY 2 DESC`,
pv_instaveritas:`SELECT ${W('u.created_at')} FROM instaveritas_usage u JOIN ${B} x ON x.property_id=u.property_uuid WHERE u.type='pcc_verifications'`,
pv_instaveritas_all:`SELECT ${W('u.created_at')} FROM instaveritas_usage u JOIN ${B} x ON x.property_id=u.property_uuid`,
pv_doc_stock:`SELECT COUNT(*) AS tenants_with_pv_doc, COUNT(DISTINCT x.property_id) AS properties FROM tenant t JOIN ${B} x ON x.property_id=t.property_id WHERE t.police_verification_url IS NOT NULL AND t.police_verification_url<>''`,
stamp_loaded:`SELECT ${W('s.created_at')} FROM stamp_agreements s JOIN ${B} x ON x.property_id=s.property_id`,
stamp_used:`SELECT ${W('s.agreement_sign_date')} FROM stamp_agreements s JOIN ${B} x ON x.property_id=s.property_id WHERE s.agreement_file_url IS NOT NULL`,
stamp_unused_stock:`SELECT COUNT(*) AS unused_stamps, COUNT(DISTINCT x.property_id) AS properties FROM stamp_agreements s JOIN ${B} x ON x.property_id=s.property_id WHERE s.agreement_file_url IS NULL`,
esign_new_signed:`SELECT ${W('r.completed_at')} FROM agreement_esign_request r JOIN tenant t ON t.id=r.tenant_uuid JOIN ${B} x ON x.property_id=t.property_id WHERE r.status='signed'`,
esign_new_credit:`SELECT ${W('c.consumed_at')} FROM agreement_esign_credit c JOIN tenant t ON t.id=c.tenant_uuid JOIN ${B} x ON x.property_id=t.property_id`,
esign_legacy_signed:`SELECT ${W('h.created_at')} FROM kyc_history h JOIN tenant t ON t.id=h.tenant_uuid JOIN ${B} x ON x.property_id=t.property_id WHERE h.verification_document='AADHAAR_ESIGN' AND h.verification_status=1`,
esign_legacy_status:`SELECT h.verification_status, COUNT(*) FILTER (WHERE h.created_at>=now()-interval '30 days') AS last30, COUNT(*) AS all_time FROM kyc_history h JOIN tenant t ON t.id=h.tenant_uuid JOIN ${B} x ON x.property_id=t.property_id WHERE h.verification_document='AADHAAR_ESIGN' GROUP BY 1`,
mp_accounts:`SELECT COUNT(*) AS accounts_enabled FROM account WHERE is_multi_party_enabled`,
mp_parties:`SELECT ${W('s.created_at')} FROM tenant_agreement_state s JOIN tenant t ON t.id=s.tenant_uuid JOIN ${B} x ON x.property_id=t.property_id WHERE s.party_type NOT IN ('primary_tenant','first_party')`,
mp_agreements:`SELECT COUNT(*) FILTER (WHERE f >= now()-interval '30 days') AS units_30d, COUNT(*) FILTER (WHERE f >= now()-interval '60 days' AND f < now()-interval '30 days') AS units_prev_30d, COUNT(DISTINCT property_id) FILTER (WHERE f >= now()-interval '30 days') AS properties_30d FROM (SELECT s.tenant_uuid, x.property_id, MIN(s.created_at) AS f FROM tenant_agreement_state s JOIN tenant t ON t.id=s.tenant_uuid JOIN ${B} x ON x.property_id=t.property_id WHERE s.party_type NOT IN ('primary_tenant','first_party') GROUP BY 1,2) a`,
};
(async()=>{await mb.login();const only=process.argv[2];
for(const [k,q] of Object.entries(qs)){ if(only&&!k.startsWith(only))continue; const r=await mb.run(q);console.log(k,JSON.stringify(r.error||{cols:r.cols,rows:r.rows}))}})();

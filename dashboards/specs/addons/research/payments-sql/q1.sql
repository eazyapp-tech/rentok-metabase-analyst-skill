SELECT code, name, pg_id IS NULL AS global, COUNT(*) n, string_agg(DISTINCT charge_type||':'||value::text, ',') vals, bool_or(is_active) any_active FROM ott_package_settings GROUP BY 1,2,3 ORDER BY 1 LIMIT 50
-- ##
SELECT column_name FROM information_schema.columns WHERE table_name='ott_package_settings' ORDER BY ordinal_position
-- ##
SELECT code, status, COUNT(*) n, MIN(created_at)::date f, MAX(created_at)::date l, SUM(total_amount) tot, SUM(owner_fee_share) ofs FROM ott_package_charges GROUP BY 1,2 ORDER BY 1,2
-- ##
SELECT coalesce(pg_id,'GLOBAL') scope, code, payment_way, charge_type, value, bearer, is_charged, is_active, charge_frequency, applies_above_amount FROM settlement_deduction_configs WHERE pg_id IS NULL ORDER BY code
-- ##
SELECT code, payment_way, bearer, is_charged, is_active, COUNT(*) n, string_agg(DISTINCT value::text, ',') vals FROM settlement_deduction_configs WHERE pg_id IS NOT NULL GROUP BY 1,2,3,4,5 ORDER BY n DESC

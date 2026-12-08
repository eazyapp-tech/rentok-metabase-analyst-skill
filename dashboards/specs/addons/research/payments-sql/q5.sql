SELECT category, type, COUNT(*) n, SUM(amount) amt, MIN(created_at)::date f, MAX(created_at)::date l FROM wallet WHERE created_at >= now()-interval '60 days' AND (category ILIKE '%charge%' OR remarks ILIKE '%settlement charges%') GROUP BY 1,2 ORDER BY n DESC LIMIT 20
-- ##
SELECT COUNT(*) n, SUM(rentok_charges) rc, MIN(created_at)::date f, MAX(created_at)::date l FROM settlement_scheduler WHERE rentok_charges > 0
-- ##
SELECT column_name, data_type FROM information_schema.columns WHERE table_name='due_type_bank_mapping' ORDER BY ordinal_position
-- ##
SELECT column_name, data_type FROM information_schema.columns WHERE table_name='invoices' AND column_name IN ('property','property_id','amount','status','due_type','paid_date','is_active','created_at','property_fk_id','updated_at')

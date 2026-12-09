SELECT column_name, data_type FROM information_schema.columns WHERE table_name='payments' ORDER BY ordinal_position
-- ##
SELECT p.payment_gateway, p.payment_mode, sd.bearer, COUNT(*) n, COUNT(DISTINCT sd.payment_uuid) pays, SUM(sd.total_amount) tot, MIN(sd.created_at)::date f FROM settlement_deductions sd JOIN payments p ON p.id = sd.payment_uuid WHERE sd.code='mandate_fee' AND sd.status=1 GROUP BY 1,2,3 ORDER BY n DESC

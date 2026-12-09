SELECT p.payment_gateway, sd.payment_instrument sdi, p.payment_instrument pi, (SELECT string_agg(k, ',') FROM jsonb_object_keys(CASE WHEN jsonb_typeof(p.gateway_payment_method)='object' THEN p.gateway_payment_method ELSE '{}'::jsonb END) k) keys, COUNT(*) n FROM settlement_deductions sd JOIN payments p ON p.id = sd.payment_uuid WHERE sd.code='mandate_fee' AND sd.status=1 GROUP BY 1,2,3,4 ORDER BY n DESC LIMIT 20
-- ##
SELECT p.payment_id, p.description, p.non_settlement_amount, p.non_settlement_amount_type, p.net_amount, sd.total_amount FROM settlement_deductions sd JOIN payments p ON p.id = sd.payment_uuid WHERE sd.code='mandate_fee' AND sd.status=1 AND p.payment_gateway IS NULL ORDER BY sd.created_at DESC LIMIT 8
-- ##
SELECT sd.total_amount, COUNT(*) FROM settlement_deductions sd WHERE sd.code='mandate_fee' AND sd.status=1 GROUP BY 1 ORDER BY 2 DESC LIMIT 10

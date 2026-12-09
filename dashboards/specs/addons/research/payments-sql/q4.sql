SELECT CASE WHEN p.payment_id LIKE 'subs_%' THEN 'subs' WHEN p.description ILIKE '%setting up AutoPay%' THEN 'setup' ELSE 'other' END kind, p.gateway_payment_method->>'payment_method_type' pmt, p.gateway_payment_method->>'payment_mode' pm, COUNT(*) n FROM settlement_deductions sd JOIN payments p ON p.id = sd.payment_uuid WHERE sd.code='mandate_fee' AND sd.status=1 AND coalesce(p.payment_gateway,'')<>'cashfree_vba' GROUP BY 1,2,3 ORDER BY n DESC LIMIT 20
-- ##
SELECT table_name FROM information_schema.tables WHERE table_name ILIKE '%autopay%' ORDER BY 1

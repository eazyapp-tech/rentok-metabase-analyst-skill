WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT CASE WHEN p.paid_date >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END win,
       (sd.id IS NOT NULL) in_ledger,
       CASE WHEN p.payment_gateway='cashfree_vba' THEN 'vba' WHEN p.payment_id LIKE 'subs_%' THEN 'subs' WHEN p.description ILIKE '%setting up AutoPay%' THEN 'setup' ELSE coalesce(p.payment_gateway,'null')||':'||p.payment_mode END kind,
       p.non_settlement_amount_type t,
       EXISTS (SELECT 1 FROM ott_package_charges o WHERE o.payment_uuid = p.id OR o.order_id = p.payment_id) has_ott,
       COUNT(*) n, SUM(p.non_settlement_amount) nsa, MIN(p.non_settlement_amount) mn, MAX(p.non_settlement_amount) mx
FROM payments p JOIN b ON b.property_id = p.property_fk_id
LEFT JOIN settlement_deductions sd ON sd.payment_uuid = p.id AND sd.code='mandate_fee' AND sd.status=1
WHERE p.paid_date >= now() - interval '60 days' AND p.non_settlement_amount > 0 AND p.is_active = 1
GROUP BY 1,2,3,4,5 ORDER BY 1,n DESC

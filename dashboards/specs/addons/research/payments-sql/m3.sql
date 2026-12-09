WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT (sd.id IS NOT NULL) in_ledger, p.status, (p.settlement_id IS NOT NULL) has_settlement, (p.wallet_entry IS NOT NULL) has_wallet, (p.payout_id IS NOT NULL) has_payout,
  EXISTS (SELECT 1 FROM settlement_scheduler ss WHERE ss.payment_id = p.id) has_sched,
  date_trunc('week', p.paid_date)::date wk, COUNT(*) n
FROM payments p JOIN b ON b.property_id = p.property_fk_id
LEFT JOIN settlement_deductions sd ON sd.payment_uuid = p.id AND sd.code='mandate_fee' AND sd.status=1
WHERE p.paid_date >= now() - interval '60 days' AND p.non_settlement_amount > 0 AND p.is_active = 1 AND p.description ILIKE '%setting up AutoPay%'
GROUP BY 1,2,3,4,5,6,7 ORDER BY 7,1

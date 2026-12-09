WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x),
r AS (
  SELECT sd.property_id, sd.total_amount, sd.rentok_share, sd.bearer,
    CASE WHEN p.payment_gateway = 'cashfree_vba' THEN 'bank_transfer_fee'
         WHEN p.payment_id LIKE 'subs_%' THEN 'autopay_recurring_debit'
         WHEN p.description ILIKE '%setting up AutoPay%' THEN 'autopay_setup_charge'
         ELSE 'other' END AS kind,
    CASE WHEN sd.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win
  FROM settlement_deductions sd
  JOIN payments p ON p.id = sd.payment_uuid
  JOIN b ON b.property_id = sd.property_id
  WHERE sd.code = 'mandate_fee' AND sd.status = 1
    AND sd.created_at >= now() - interval '60 days')
SELECT kind, win, COUNT(DISTINCT property_id) AS properties, COUNT(*) AS units,
       SUM(total_amount) AS fee_rupees, SUM(rentok_share) AS rentok_rupees,
       SUM(CASE WHEN bearer='owner' THEN total_amount ELSE 0 END) AS owner_borne_rupees
FROM r GROUP BY ROLLUP(kind, win) ORDER BY kind, win
-- ##
WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x),
r AS (
  SELECT sd.property_id, p.gateway_payment_method->>'payment_mode' AS pm,
    CASE WHEN sd.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win
  FROM settlement_deductions sd
  JOIN payments p ON p.id = sd.payment_uuid
  JOIN b ON b.property_id = sd.property_id
  WHERE sd.code = 'mandate_fee' AND sd.status = 1 AND p.payment_id LIKE 'subs_%'
    AND sd.created_at >= now() - interval '60 days')
SELECT pm, win, COUNT(DISTINCT property_id) properties, COUNT(*) units FROM r GROUP BY 1,2 ORDER BY 1,2
-- ##
WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT CASE WHEN p.paid_date >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END win,
       COUNT(*) pays_with_fee, COUNT(sd.id) in_ledger, SUM(p.non_settlement_amount) nsa_rupees
FROM payments p JOIN b ON b.property_id = p.property_fk_id
LEFT JOIN settlement_deductions sd ON sd.payment_uuid = p.id AND sd.code='mandate_fee' AND sd.status=1
WHERE p.paid_date >= now() - interval '60 days' AND p.non_settlement_amount > 0 AND p.is_active = 1
GROUP BY 1 ORDER BY 1

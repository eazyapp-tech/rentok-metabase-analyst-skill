WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x),
r AS (
  SELECT p.property_fk_id AS property_id, p.non_settlement_amount_type AS t,
    GREATEST(0, p.non_settlement_amount - COALESCE((SELECT SUM(o.total_amount) FROM ott_package_charges o
        WHERE (o.payment_uuid = p.id OR o.order_id = p.payment_id) AND o.status = 1), 0)) AS fee,
    CASE WHEN p.payment_gateway = 'cashfree_vba' THEN 'bank_transfer_fee'
         WHEN p.payment_id LIKE 'subs_%' THEN 'autopay_recurring_debit'
         WHEN p.description ILIKE '%setting up AutoPay%' THEN 'autopay_setup_charge'
         ELSE 'other:' || coalesce(p.payment_gateway, 'null') || ':' || p.payment_mode END AS kind,
    CASE WHEN p.paid_date >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win
  FROM payments p JOIN b ON b.property_id = p.property_fk_id
  WHERE p.status = 1 AND p.is_active = 1 AND p.non_settlement_amount > 0
    AND p.paid_date >= now() - interval '60 days')
SELECT kind, win, COUNT(DISTINCT property_id) AS properties, COUNT(*) AS units,
       SUM(fee) AS fee_rupees, SUM(CASE WHEN t = 2 THEN fee ELSE 0 END) AS owner_borne_rupees
FROM r GROUP BY ROLLUP(kind, win) ORDER BY kind, win
-- ##
WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT CASE WHEN p.paid_date >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win,
  COUNT(DISTINCT p.property_fk_id) properties, COUNT(*) units
FROM payments p JOIN b ON b.property_id = p.property_fk_id
WHERE p.status = 1 AND p.is_active = 1 AND p.non_settlement_amount > 0 AND p.payment_gateway IS DISTINCT FROM 'cashfree_vba'
  AND p.paid_date >= now() - interval '60 days' GROUP BY 1 ORDER BY 1

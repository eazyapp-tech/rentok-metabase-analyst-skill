WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x),
r AS (
  SELECT pr.id AS property_id, o.id, o.total_amount, o.owner_fee_share,
    CASE WHEN o.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win
  FROM ott_package_charges o
  JOIN property pr ON pr.pg_id = o.pg_id AND pr.pg_number = o.pg_number
  JOIN b ON b.property_id = pr.id
  WHERE o.code = 'platform_fee' AND o.status = 1 AND o.created_at >= now() - interval '60 days')
SELECT win, COUNT(DISTINCT property_id) properties, COUNT(DISTINCT id) units, COUNT(*) joined_rows,
  SUM(total_amount) fee_rupees, SUM(owner_fee_share) to_owner_rupees, SUM(total_amount - owner_fee_share) rentok_kept_rupees
FROM r GROUP BY 1 ORDER BY 1
-- ##
WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x),
r AS (
  SELECT pay.property_fk_id AS property_id, w.id, w.amount,
    CASE WHEN w.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win
  FROM wallet w
  JOIN payments pay ON pay.id::text = substring(w.remarks from '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})')
  JOIN b ON b.property_id = pay.property_fk_id
  WHERE w.category = 'Settlement charges' AND w.type = 2 AND w.remarks LIKE 'Bank Settlement charges - %'
    AND w.created_at >= now() - interval '60 days')
SELECT win, COUNT(DISTINCT property_id) properties, COUNT(*) units, SUM(amount) fee_rupees FROM r GROUP BY 1 ORDER BY 1
-- ##
SELECT CASE WHEN w.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win, COUNT(*) all_rows, SUM(amount) FROM wallet w WHERE w.category = 'Settlement charges' AND w.type = 2 AND w.remarks LIKE 'Bank Settlement charges - %' AND w.created_at >= now() - interval '60 days' GROUP BY 1
-- ##
WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT sd.code, CASE WHEN sd.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win,
  COUNT(DISTINCT sd.property_id) properties, COUNT(*) units, SUM(sd.total_amount) fee_rupees, SUM(sd.rentok_share) rentok
FROM settlement_deductions sd JOIN b ON b.property_id = sd.property_id
WHERE sd.status = 1 AND sd.code IN ('upi_mdr','property_settlement_charge','platform_fee_rentok_share') AND sd.created_at >= now() - interval '60 days'
GROUP BY 1,2 ORDER BY 1,2

SELECT column_name FROM information_schema.columns WHERE table_name='settlements' ORDER BY ordinal_position
-- ##
WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x),
r AS (
  SELECT p.property_fk_id property_id, p.id, i.amount,
    CASE WHEN p.paid_date >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win
  FROM invoices i JOIN payments_invoices pi2 ON pi2.invoice = i.id
  JOIN payments p ON p.id = pi2.payment
  JOIN b ON b.property_id = p.property_fk_id
  WHERE i.due_type = 'Electricity Recharge' AND i.is_active = 1 AND p.status = 1 AND p.is_active = 1
    AND p.paid_date >= now() - interval '60 days')
SELECT win, COUNT(DISTINCT property_id) properties, COUNT(DISTINCT id) payments, SUM(amount) invoice_rupees FROM r GROUP BY 1 ORDER BY 1
-- ##
WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT CASE WHEN m.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win, COUNT(DISTINCT m.property_id) properties, COUNT(*) units, SUM(NULLIF(m.amount,'')::numeric) rupees
FROM manager_meter_recharge m JOIN b ON b.property_id = m.property_id WHERE m.created_at >= now() - interval '60 days' GROUP BY 1 ORDER BY 1
-- ##
WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT a.status, a.payment_completed, CASE WHEN a.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win,
  COUNT(DISTINCT a.property_id) properties, COUNT(*) units, SUM(a.total_amount) rupees
FROM addon_service_booking a JOIN b ON b.property_id = a.property_id WHERE a.created_at >= now() - interval '60 days' GROUP BY 1,2,3 ORDER BY 3,1
-- ##
SELECT COUNT(*) all_time, MIN(created_at)::date f, MAX(created_at)::date l FROM addon_service_booking

WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT CASE WHEN s.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win, COUNT(DISTINCT s.property_fk_id) properties, COUNT(*) units, SUM(s.settlement_charges::numeric) rupees
FROM settlements s JOIN b ON b.property_id = s.property_fk_id WHERE s.created_at >= now() - interval '60 days' AND s.settlement_charges::numeric > 0 GROUP BY 1 ORDER BY 1
-- ##
WITH a AS (SELECT DISTINCT x.pg_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT CASE WHEN k.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win, COUNT(DISTINCT k.pg_id) accounts, COUNT(*) units, SUM(k.credits_allotted) credits, SUM(k.amount_paid) rupees, SUM(CASE WHEN k.amount_paid>0 THEN 1 ELSE 0 END) paid_units
FROM kyc_payments k JOIN a ON a.pg_id = k.pg_id WHERE k.created_at >= now() - interval '60 days' GROUP BY 1 ORDER BY 1
-- ##
WITH a AS (SELECT DISTINCT x.pg_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT CASE WHEN w.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win, w.payment_mode, COUNT(DISTINCT w.pg_id) accounts, COUNT(*) units, SUM(w.amount) rupees
FROM whatsapp_recharges w JOIN a ON a.pg_id = w.pg_id WHERE w.created_at >= now() - interval '60 days' GROUP BY 1,2 ORDER BY 1
-- ##
WITH a AS (SELECT DISTINCT x.pg_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT CASE WHEN e.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win, COUNT(DISTINCT e.pg_id) accounts, COUNT(*) units
FROM agreement_esign_credit e JOIN a ON a.pg_id = e.pg_id WHERE e.created_at >= now() - interval '60 days' GROUP BY 1 ORDER BY 1
-- ##
WITH b AS (SELECT DISTINCT x.property_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT CASE WHEN p.paid_date >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win, COUNT(DISTINCT p.property_fk_id) properties, COUNT(*) units, SUM(p.gateway_charges) rupees
FROM payments p JOIN b ON b.property_id = p.property_fk_id WHERE p.status = 1 AND p.is_active = 1 AND p.gateway_charges > 0 AND p.paid_date >= now() - interval '60 days' GROUP BY 1 ORDER BY 1

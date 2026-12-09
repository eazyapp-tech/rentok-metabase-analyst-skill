WITH a AS (SELECT DISTINCT x.pg_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT CASE WHEN k.created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win, k.source, k.payment_gateway, (k.amount_paid > 0) paid, COUNT(DISTINCT k.pg_id) accounts, COUNT(*) units, SUM(k.credits_allotted) credits, SUM(k.amount_paid) rupees
FROM kyc_payments k JOIN a ON a.pg_id = k.pg_id WHERE k.created_at >= now() - interval '60 days' GROUP BY 1,2,3,4 ORDER BY 1, units DESC
-- ##
SELECT column_name FROM information_schema.columns WHERE table_name='agreement_esign_credit' ORDER BY ordinal_position
-- ##
SELECT COUNT(*), MAX(created_at)::date FROM whatsapp_recharges
-- ##
SELECT COUNT(*), MAX(created_at)::date FROM frontier_recharge_history

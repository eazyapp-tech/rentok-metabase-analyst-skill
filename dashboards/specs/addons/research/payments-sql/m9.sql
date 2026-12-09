SELECT credits_allotted, amount_paid, created_at::date FROM kyc_payments WHERE amount_paid > 0 AND created_at >= now() - interval '60 days' ORDER BY created_at DESC LIMIT 20
-- ##
WITH a AS (SELECT DISTINCT x.pg_id FROM {{#1480-active-rentok-properties-base}} x)
SELECT CASE WHEN e.consumed_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win, COUNT(DISTINCT e.pg_id) accounts, COUNT(*) units
FROM agreement_esign_credit e JOIN a ON a.pg_id = e.pg_id WHERE e.consumed_at >= now() - interval '60 days' GROUP BY 1 ORDER BY 1
-- ##
SELECT CASE WHEN created_at >= now() - interval '30 days' THEN 'a_last30' ELSE 'b_prev30' END AS win, origin, COUNT(*) n, SUM(NULLIF(amount,'')::numeric) amt FROM frontier_recharge_history WHERE created_at >= now() - interval '60 days' GROUP BY 1,2 ORDER BY 1, n DESC LIMIT 10

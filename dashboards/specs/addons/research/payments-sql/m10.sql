SELECT owner_share_percent, selection_mode, charge_frequency, is_active, COUNT(*) n, MIN(value) mn, MAX(value) mx FROM ott_package_settings GROUP BY 1,2,3,4 ORDER BY n DESC
-- ##
SELECT code, COUNT(*) n FROM settlement_deductions WHERE created_at >= now() - interval '60 days' GROUP BY 1

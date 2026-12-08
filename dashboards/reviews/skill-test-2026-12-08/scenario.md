# Scenario: e-NACH rent collection adoption

RentOk lets a tenant sign an e-NACH bank mandate so rent is pulled from their bank each month. You must write the SQL plan (in words plus a sketch query) for the dashboard card "Is e-NACH collecting the rent?" for each of the last 3 months. Schema (PostgreSQL):

- enach_mandate(id, tenant_id, status text  -- 'active','paused','cancelled','pending'; max_amount numeric -- the most the bank allows per pull; created_at timestamptz UTC; activated_at timestamptz UTC NULL -- set only when the bank webhook arrives, which is sometimes lost)
- enach_mandate_event(mandate_id, status text, received_at timestamptz UTC)
- enach_pull_job(id, mandate_id, run_date date -- India date the job ran, usually the last day of the month before; period char(7) 'YYYY-MM' the month of rent it is for; status smallint -- 0 pending, 1 sent, 2 done, 3 skipped (no unpaid bill, mandate not active, or tenant paid already); amount numeric -- copied from max_amount; pull_txn_id NULL)
- enach_pull_txn(id, mandate_id, job_id, status text 'success'|'failed', bank_amount numeric -- what the bank confirmed, attempt_no int, created_at timestamptz UTC). A job can have several txns (retries). Rent above Rs 50,000 is pulled in two txns on the same job.
- invoices(payer tenant firebase id, due_type 'Rent', due_date date, amount, paid_amount, is_active smallint, property_fk_id)

Write: (1) what one row of the card is and what each column counts, (2) how you decide each outcome, (3) the money column, (4) every pitfall you see. Under 400 words. Do not ask questions; decide.

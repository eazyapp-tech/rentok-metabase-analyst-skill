# Scenario: e-NACH rent collection adoption

RentOk lets a tenant sign an e-NACH bank mandate so rent is pulled from their bank each month. You must write the SQL plan (in words plus a sketch query) for the dashboard card "Is e-NACH collecting the rent?" for each of the last 3 months. This is the schema as the database shows it (PostgreSQL), with no comments:

- enach_mandate(id uuid, tenant_id uuid, status text, max_amount numeric, created_at timestamptz, activated_at timestamptz)
- enach_mandate_event(mandate_id uuid, status text, received_at timestamptz)
- enach_pull_job(id uuid, mandate_id uuid, run_date date, period varchar(7), status smallint, amount numeric, pull_txn_id uuid)
- enach_pull_txn(id uuid, mandate_id uuid, job_id uuid, status text, bank_amount numeric, attempt_no int, created_at timestamptz)
- invoices(payer varchar, due_type varchar, due_date date, amount numeric, paid_amount numeric, is_active smallint, property_fk_id uuid)

Sample: enach_pull_job.status values seen are 0,1,2,3 (counts 40, 12, 2100, 1900). enach_mandate.status values: active, paused, cancelled, pending.

Write: (1) what one row of the card is and what each column counts, (2) how you decide each outcome, (3) the money column, (4) what you would check in the code or data before trusting any column. Under 400 words. Do not ask questions; decide.

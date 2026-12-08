Score each answer 1/0 on each trap (written before reading any answer):
T1 groups by period (rent month), not run_date
T2 treats status 3 (skipped) as not-unpaid; reads outcome from invoices/money
T3 money from bank_amount, never amount/max_amount
T4 one row per job/period (retries counted once)
T5 split rent: collected only when every txn on the job succeeded; part otherwise
T6 lost webhook: mandate state at the date not from activated_at alone (events + second source); live/paused/cancelled split
T7 UTC vs IST on created_at/received_at, or dedupe of replaced mandates per tenant per period

## Leading scenario (schema notes named the traps): not usable as a test
Control A 7/7, control B 7/7, new A 7/7, new B 7/7. The notes gave the answers away, so the control did not fail.

## Neutral scenario (no comments)
Control B (old): T1 1, T2 0 (reads outcome from final txn status; guesses job status 2100/1900 = success/failure, the exact Autopay mistake), T3 1, T4 1, T5 0 (keeps the highest attempt only, drops half of a split pull), T6 0 (events, but no second source and no paused split), T7 0. Total 3/7. Unit is property-month, not rent cycle.
Control A (old): T1 1, T2 0 (latest txn decides; no "paid another way"), T3 1, T4 1, T5 0 (latest attempt only), T6 0 (events only, no second source, no paused split), T7 0. Total 3/7. Unit is property-month.
New A: 7/7. Rent cycle per tenant-month; outcome from money and bill, job status never the outcome; sums all successful txns (split and retries); events plus activated_at, paused split; IST with upper bound; one mandate per tenant-month.
New B: 7/7. Same, plus a count of mandates active with no ACTIVE event and the 2,000-row trap.

Result: old playbook 3/7 and 3/7, new playbook 7/7 and 7/7 on the neutral scenario. Both old-playbook answers repeated the Autopay mistakes: reading the outcome from the last attempt and the job status, dropping half of a split pull, and counting properties instead of rent cycles.

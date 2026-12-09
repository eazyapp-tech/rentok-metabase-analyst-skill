## Rating: 2/10

Do not put dashboard 266 in front of the CEO or portfolio managers. It runs, but several core numbers do not mean what their labels claim. `ALL OK` provides false confidence.

### Critical findings

1. **Historical property adoption changes when a tenant’s current status changes.**

   KYC history is first restricted to tenants whose status is currently 0, 1, or 2. The headline, levels, trends, and retention are then calculated from that reduced history. If a tenant is later deleted or moved to another status, the property’s past verification disappears. [spec.js:12](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:12), [spec.js:26](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:26), [spec.js:146](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:146)

   Property adoption must come from the verification event regardless of the tenant’s status today. Current tenant coverage is a separate calculation.

2. **The levels do not measure the owner’s actual goal.**

   A property becomes Power after verifying someone in three months. It does not need a high share of active tenants verified. [spec.js:35](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:35)

   The output contains a Power property with only 42 of 244 active tenants verified. It has 202 unverified tenants, yet it receives a success label. [kyc-results.txt:85](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/kyc-results.txt:85)

   There is also no action list for the total backlog of active unverified tenants. The “low coverage” list only considers recent move-ins. [spec.js:163](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:163)

3. **The ₹16.28 lakh “money left on the table” is invented revenue.**

   The dashboard multiplies every unverified recent tenant by ₹99. [spec.js:83](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:83), [spec.js:117](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:117)

   An unverified tenant is not an unsold credit. Owners may already hold free, bundled, or manually added credits. The page admits that the commercial meaning of 190,179 manually added credits is unknown. [feature-card.md:82](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/feature-card.md:82), [feature-card.md:89](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/feature-card.md:89)

   Only 2,751 credits have recorded lifetime cash. The ₹16.28 lakh figure is neither revenue nor a defensible forecast. [kyc-results.txt:37](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/kyc-results.txt:37)

4. **“Credits used” is not restricted to Aadhaar tenant checks.**

   The query counts every `kyc_requests` row. [spec.js:18](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:18)

   The source table distinguishes tenant versus staff and Aadhaar versus PAN or voter ID, but the dashboard filters neither field. [kyc_requests.ts:16](/Users/eazypg/rentok-backend/src/entities/kyc_requests.ts:16), [kyc_requests.ts:23](/Users/eazypg/rentok-backend/src/entities/kyc_requests.ts:23)

   This directly contradicts both “one per Aadhaar check” and the statement that staff KYC is outside this dashboard. [spec.js:112](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:112), [feature-card.md:91](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/feature-card.md:91)

5. **The fixed ₹99 valuation contradicts the dashboard’s own data.**

   The code hardcodes ₹99. [spec.js:9](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:9)

   The card says some packs cost ₹199 per credit. [feature-card.md:11](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/feature-card.md:11)

   The captured cash data averages roughly ₹132 per purchased credit, ₹12,108 for 92 credits and ₹365,349 for 2,751 credits. [kyc-results.txt:37](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/kyc-results.txt:37)

### High-severity findings

6. **“Switched off” excludes properties that are actually switched off.**

   Properties with past use are assigned Power through Dormant before the code checks their current setting. Level 7 therefore means “off and no included verification history,” not “KYC switched off.” [spec.js:35](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:35), [spec.js:41](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:41)

   The results show 7,181 of 7,853 switched on, meaning 672 are off. The card reports only 494. The action list misses 178 switched-off properties. [kyc-results.txt:33](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/kyc-results.txt:33), [feature-card.md:55](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/feature-card.md:55)

7. **“Move-in” has three incompatible meanings.**

   The card defines it by joining date. [feature-card.md:108](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/feature-card.md:108)

   The current numbers require the tenant to still have status 1, so people who joined and left during the period disappear. [spec.js:22](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:22)

   The historical chart includes statuses 0 and 1. [spec.js:136](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:136)

   The current window also uses inclusive `BETWEEN current_date-30 AND current_date`, which covers 31 dates, while verification uses the last 720 hours.

8. **The action lists are not ranked by revenue.**

   Three lists default to sorting by all active unverified tenants, not recent opportunity, recorded purchases, or expected revenue. [spec.js:64](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:64), [spec.js:161](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:161)

   The page nevertheless says “the most revenue comes first.” [spec.js:243](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:243)

   The captured stopped-use list ranks an owner with ₹0 recent opportunity above one with ₹1,881. [kyc-results.txt:76](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/kyc-results.txt:76)

9. **Rows called owners are grouped by matching display text.**

   Company name, owner name, or property name is used as the grouping identity. [spec.js:43](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:43), [spec.js:173](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:173)

   Unrelated accounts named “Owner,” “Management,” or “Admin” can be merged. The output already has an “Owner” row combining 119 properties and five portfolio managers. [kyc-results.txt:89](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/kyc-results.txt:89)

   Its balance, level, portfolio manager, and ranking are meaningless.

10. **The 1,079 older verified tenants are not counted separately.**

   The card promises they are “left out, counted apart.” [feature-card.md:102](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/feature-card.md:102)

   No card counts them. They are placed in the unverified population because verification requires a successful history row. [spec.js:14](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:14), [spec.js:21](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:21)

   This inflates the backlog and every rupee estimate derived from it.

### The verification is not a release gate

11. **`ALL OK` never checks dashboard 266.**

   `verify.js` imports local `spec.js` and runs its SQL directly. It never fetches dashboard 266, its saved cards, notes, layout, or filter mappings. [verify.js:4](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/verify.js:4), [verify.js:10](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/verify.js:10)

   `build.js`, `mb.js`, and `built.json` are missing from the supplied evidence. The live dashboard cannot be compared with the specification.

12. **The “independent” checks repeat the same assumptions.**

   The headline check repeats the same tenant-status filter. The credits check recounts the same `kyc_requests` rows. [spec.js:288](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:288), [spec.js:289](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:289)

   This violates the playbook’s rule that comparing two cards built on the same assumption proves nothing. [PLAYBOOK.md:159](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/PLAYBOOK.md:159)

13. **Several checks literally prove nothing.**

   - The “biggest lever” passes if the sentence is nonblank. [spec.js:282](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:282)
   - Action-list searches pass when they return zero rows because an empty array is truthy. [spec.js:298](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:298), [kyc-results.txt:141](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/kyc-results.txt:141)
   - Only the Power level filter is tested. The other six are not. [spec.js:294](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:294)
   - The playbook requires action-list coverage and non-overlap. The dashboard says owners may overlap and tests neither. [PLAYBOOK.md:156](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/PLAYBOOK.md:156), [spec.js:243](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:243)
   - The owner table returned exactly the API cap of 2,000 rows, but its note does not warn that hundreds of owners are missing. [kyc-results.txt:89](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/kyc-results.txt:89), [spec.js:204](/private/tmp/claude-501/s/772196150998/scratchpad/codex-kyc/spec.js:204)

**Recommendation:** withdraw the dashboard. Rebuild it with two separate foundations: permanent KYC events for property adoption, and current status-1 tenants for today’s verification coverage. Show recorded cash separately from credit consumption and estimated opportunity. Then verify the actual saved dashboard, not only local SQL.


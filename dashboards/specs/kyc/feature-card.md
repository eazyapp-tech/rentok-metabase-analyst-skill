# KYC dashboard: the feature card (draft for Sanchay's nod)

8 Dec 2026. Read only. Base: card 1480, 7,855 active properties. Released code (`origin/master`) and production data. Queries: `baseline/q*.js` (run with `node baseline/q6.js` from this folder).

## What the feature is

- A tenant proves who they are with an Aadhaar OTP (the code goes to the phone linked to their Aadhaar). PAN, driving licence, voter ID and passport photo checks also exist but are rare (under 5% of checks).
- The tenant does it in the tenant app, or the manager does it from the manager app.
- Each Aadhaar check uses one **KYC credit** (the app says "KYC Credits"). Credits belong to the owner account, not one property. Every new property comes with free credits. Owners buy more at Rs 99 a credit (some packs Rs 199 a credit).
- The property's KYC setting (its label on screen not checked yet) is on for all tenants, long-stay only, short-stay only, or off. Long-stay only is the usual setting (6,091 properties).
- The manager app's analytics already has a "Tenant Verification" block. I use its rule, so the numbers match the app: a tenant is verified when a KYC check succeeded.

## The card

| Line | KYC |
|---|---|
| Who counts | Active property |
| Who can use it | A property with KYC setting on and a tenant moving in |
| The switch | KYC setting on (7,361 of 7,855) |
| First use | First tenant verified at the property |
| The habit | Tenants verified in 3 of the last 4 months, one of them the last 30 days |
| Chance to use it | A move-in. KYC happens once per tenant, so the fair measure is the share of new tenants verified |
| The stop | No tenant verified for 31 days. No reason recorded. Running out of credits is one likely cause |
| Rows the product makes by itself | None. Every check is started by a person |
| Proof | Strong: an Aadhaar OTP check needs the tenant's own phone |
| Variants | Aadhaar OTP, Aadhaar through DigiLocker, photo checks of PAN, licence, voter ID, passport |
| Money | Credit sales, and keeping owners (verified tenants are a safety promise) |
| Harms | Owners running out of credits; failed checks |
| Target | Your call (my suggestion below) |

## The numbers today (last 30 days)

| What | Number | Share |
|---|---|---|
| **Headline: properties that verified at least one tenant** | **1,424** | 18% of active properties |
| Habit: Power | 801 | 10% |
| Tenant KYC checks that succeeded | 6,673 | about 82% of attempts succeed |
| Tenants who moved in | 21,124 at 3,763 properties | |
| Of them, verified | 4,667 | **22%** |
| Properties that verified a new tenant | 1,217 | 32% of properties with a move-in |

## Levels (every property gets one; they add up to 7,855)

| Level | Rule | Properties |
|---|---|---|
| 1 Power | Verified tenants in 3 of the last 4 months, one in the last 30 days | 801 |
| 2 Regular | Last 30 days, and 2 of the last 4 months | 334 |
| 3 Light | Last 30 days only | 289 |
| 4 Slipping | Last verified 31 to 60 days ago | 518 |
| 5 Dormant | Verified before, nothing in 60 days | 2,378 |
| 6 On, never verified | KYC setting on, no tenant ever verified | 3,041 |
| 7 Switched off | KYC setting off | 494 |

## The steps (each counted on its own, not a funnel)

1. KYC setting on: 7,361 properties.
2. A tenant moved in (30 days): 3,763.
3. Verified at least one tenant (30 days): 1,424.
4. Verified a tenant who moved in (30 days): 1,217.
5. Habit, Power: 801.

## Who to act on (top 15 owners each, with portfolio manager)

1. **On, never verified, and tenants moving in.** 3,041 properties; 1,924 of them had move-ins in the last 90 days. Action: show the owner how tenants verify, check credits.
2. **Credits run out.** 820 of 2,443 active owner accounts have 0 credits or fewer left (129 below zero). Action: top up or sell a pack.
3. **Used to verify, stopped** (Slipping and Dormant, 2,896). Action: call, check credits and the setting.
4. **Tenants moving in, under a quarter verified.** Action: remind the manager to verify at move-in.
5. **Switched off** (494). Action: ask why, show the safety case.

## Money (read only)

- 64 active owner accounts have ever paid for credits. 12 paid in the last 90 days: Rs 42,452 for 348 credits.

## What this page cannot show yet

- Who ran the check, tenant or manager: not recorded on the check.
- What the tenant app shows when credits are at 0: not checked yet in the app code.
- Whether a failed check uses a credit: not checked yet.
- 1,079 tenants are marked Aadhaar verified with no check on record (older data). Left out, counted apart.

## Words

- **Verified:** a KYC check for the tenant succeeded.
- **KYC Credits:** one Aadhaar check, owned by the owner account.
- **Move-in:** a tenant whose joining date is in the last 30 days.
EOF

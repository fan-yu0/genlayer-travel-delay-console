# Parametric Flight Delay Policy — `policy-v2`

**Insured itinerary:** Flight `AB123`, scheduled for 2026-12-20.

**Claim deadline:** 2026-12-31 UTC.

## Covered events

This policy covers a traveller when public flight-status evidence proves at
least one of the following:

- the flight was cancelled;
- the arrival delay was at least six hours;
- the traveller missed a covered onward connection.

The disruption must also have a covered reason and must not match a policy
exclusion. The evidence must match the insured flight code and scheduled date.

## Payout bands

| Proven event | Payout share |
| --- | ---: |
| Delay from 6 to less than 8 hours | 50% |
| Delay from 8 to less than 12 hours | 75% |
| Delay of 12 hours or more | 100% |
| Flight cancelled | 100% |

Covered reasons include airline crew scheduling, mechanical disruption, and
airport closure. Weather is excluded unless the policy explicitly states
otherwise.

The maximum payout is `1,000,000` base units. Contract code applies the
deadline and payout schedule after GenLayer validators agree on the coverage
mask and severity band.

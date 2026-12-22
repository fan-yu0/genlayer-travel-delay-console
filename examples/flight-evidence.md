# Flight Status Evidence — `AB123`

**Source:** Public airport status archive

**Flight:** `AB123`

**Scheduled departure date:** 2026-12-20

**Status:** Departed on schedule and arrived 13 hours late.

**Recorded cause:** Airline crew scheduling disruption after an earlier
aircraft rotation. No weather condition was reported for the departure or
arrival airport.

The record identifies the flight code and scheduled date, documents an arrival
delay of more than twelve hours, and identifies a covered disruption reason
that is not listed as excluded by the policy.

Expected validator result:

- `present_mask = 31`
- `severity = 3` (`delay_12h_plus`)
- `decision = APPROVED`
- `payout_bps = 10000`

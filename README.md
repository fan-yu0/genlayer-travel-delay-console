# Travel Delay Claim Console

A complete GenLayer application for parametric flight-delay coverage.

**Live app:** https://fan-yu0.github.io/genlayer-travel-delay-console/

The console registers an insured flight, public policy terms, required
coverage criteria, a claim deadline, and a maximum payout. A claimant files
public flight-status evidence. Anyone can run adjudication: GenLayer
validators independently fetch the policy and evidence, agree on a constrained
coverage mask and delay/cancellation severity band, and deterministic contract
code calculates the payout.

## Contract

- StudioNet contract:
  [`0xE2D82c8Ed6ff9c8765f278F5f0F1e2Bb9050c19E`](https://explorer-studio.genlayer.com/address/0xE2D82c8Ed6ff9c8765f278F5f0F1e2Bb9050c19E)
- Contract source:
  [`contracts/travel_delay_claim_adjudicator.py`](./contracts/travel_delay_claim_adjudicator.py)
- Direct-mode tests: [`tests/direct`](./tests/direct)
- Sample policy: [`examples/policy.md`](./examples/policy.md)
- Sample flight evidence:
  [`examples/flight-evidence.md`](./examples/flight-evidence.md)

Deployment transactions, sample hashes, and live reads are recorded in
[`evidence/live.json`](./evidence/live.json).

## Coverage policy

| Bit | Criterion |
| --- | --- |
| 1 | Flight cancelled |
| 2 | Arrival delay of at least 6 hours |
| 4 | Missed covered connection |
| 8 | Covered disruption reason and no exclusion |
| 16 | Evidence matches the insured flight code and scheduled date |

Severity bands are normalized to `none`, `delay_6_to_8h`, `delay_8_to_12h`,
`delay_12h_plus`, and `cancelled`.

Decision order:

1. Policy or evidence is unreadable, contradictory, or off-topic ->
   `REVIEW_REQUIRED`.
2. Claim was filed after the policy deadline -> `DENIED`.
3. Every required coverage bit is present and a covered severity is proven ->
   `APPROVED`.
4. Any required bit or covered severity is missing -> `DENIED`.

Approved payout bands:

| Severity | Payout |
| --- | ---: |
| Delay 6 to less than 8 hours | 50% |
| Delay 8 to less than 12 hours | 75% |
| Delay 12 hours or more | 100% |
| Flight cancelled | 100% |

`payout_amount(claim_id)` applies the stored basis points to the policy's
`max_payout`. `is_claim_approved(claim_id)` is a live release gate that returns
false after the parent policy or claim is withdrawn.

## Why this needs GenLayer

Flight disruption evidence is unstructured and external: an airline notice,
airport status page, or public incident log. A single backend or oracle decides
whether the evidence proves cancellation, delay duration, connection loss, and
a covered cause. GenLayer validators independently fetch the same public
sources and must agree on the stable coverage fields before any deterministic
payout code runs.

The claimant's narrative is never trusted, and the payout is not an LLM
output. Validators only agree on the coverage mask, severity band, and
consistency label. Contract code applies the deadline and payout schedule.

## Trusted filing date

`file_claim` accepts `filed_on` only when it matches the transaction's trusted
UTC date. A caller cannot backdate a post-deadline claim by supplying an
earlier date. The UI pre-fills the current UTC date and labels the field
accordingly.

## Fail-closed evidence handling

If either the policy or flight evidence cannot be read, the leader must return
the exact payload with `present = 0`, `severity = 0`,
`consistency = "insufficient"`, and reason
`policy or flight evidence could not be read`. Validators reject a malformed
or altered fail-closed payload.

## Contract interface

| Function | Type | Notes |
| --- | --- | --- |
| `register_policy` | write | Registers flight, terms, mask, deadline, and payout cap |
| `file_claim` | write | Permissionless claim filing with trusted filing date |
| `assess_claim` | write | Permissionless validator-backed adjudication |
| `withdraw_policy` | write | Policy holder only; invalidates payout gate |
| `withdraw_claim` | write | Claimant only; invalidates payout gate |
| `get_policy` | view | Policy terms and required bits |
| `get_claim` | view | Decision, masks, severity, payout rate, and reasoning |
| `payout_amount` | view | Deterministic payout in policy base units |
| `is_claim_approved` | view | Live release signal |
| `list_by_policy` | view | Claim IDs for a policy |
| `policy_meta` | view | Frozen bits, severity bands, and decisions |

## Frontend

The React console provides:

- public read-only inspection of the live sample without a wallet;
- EIP-1193 wallet connection and gasless StudioNet switching;
- fee estimation, wallet signing, finalization, execution checks, and fresh
  reads;
- policy registration, claim filing, adjudication, and role-scoped withdrawal;
- clear display of coverage masks, severity band, consistency, reasoning,
  payout amount, and release gate;
- responsive layouts and Explorer/source links.

## Development

```sh
npm ci
npm run check
npm run dev
```

GitHub Pages deployment:

```sh
npm run deploy
```

Optional environment overrides are documented in `.env.example`.

## Live deployment

| Field | Value |
| --- | --- |
| Network | GenLayer StudioNet |
| Contract | `0xE2D82c8Ed6ff9c8765f278F5f0F1e2Bb9050c19E` |
| Deploy transaction | `0x8e570275989a87a976712e160f5b2e4b16e75de1a5d8cefa4a0113881f5ff53d` |
| Sample policy | `policy-v2` |
| Sample claim | `claim-v2` |
| Register policy tx | `0x1f2b74aa585f4c3140831a325939f50b77805cb49dc487a0bd5b6500e68098d4` |
| File claim tx | `0xadaacd8368bbd2c2f9e7dc693a0f228e471fc1dc4fec17ba81b912114586ff1a` |
| Assess claim tx | `0x9321f17c012bc7e1bd142b7e0827513a8ae1f5c10c90a2b82e4b3f9d47c8defd` |
| Live result | `APPROVED`, `present_mask = 26`, `missing_mask = 0`, severity `delay_12h_plus`, `payout_bps = 10000`, `payout_amount = 1000000`, `is_claim_approved = true` |

## Contract tests

```sh
python -m pytest tests/direct -q
genvm-lint check contracts/travel_delay_claim_adjudicator.py
```

The 29 direct-mode tests cover full cancellation, all three delay bands,
extra criteria, missing flight proof, missing severity, late and backdated
claims, unreadable policy/evidence, conflicting evidence, duplicate and invalid
inputs, role-scoped withdrawals, withdrawal invalidation, repeat assessment,
fail-closed validation, listing, payout arithmetic, and policy stability.

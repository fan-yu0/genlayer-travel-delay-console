# Portal submission draft

## Category

Builder -> Projects

## Contribution date

2026-12-22

## Title

Travel Delay Claim Console

## One-line summary

A live GenLayer console for parametric flight-delay coverage and deterministic payouts.

## Description

Travel Delay Claim Console is a complete GenLayer application for parametric flight-delay coverage. Policy holders register an insured flight, public policy terms, required coverage criteria, a claim deadline, and a maximum payout. Claimants file public flight-status evidence; the console handles wallet connection, StudioNet switching, fee estimation, transaction finalization, execution checks, and fresh reads. Anyone can run adjudication. Validators independently fetch the policy and evidence, extract a constrained coverage mask and delay/cancellation severity band, and reach consensus on those stable fields. Deterministic contract code then returns APPROVED, DENIED, or REVIEW_REQUIRED and applies the payout schedule. The filing date is bound to the trusted transaction date, preventing backdating. is_claim_approved() is a live release gate that closes after policy or claim withdrawal. The console shows the coverage mask, missing conditions, severity band, consistency, reasoning, payout amount, and withdrawal state. The repository includes the contract, 29 direct-mode tests, frontend tests, examples, and GitHub Pages deployment.

## Usage step 1

Open the live console and inspect the sample claim without connecting a wallet.

## Expected verification result

The live sample shows APPROVED, present_mask 26, missing_mask 0, severity 3 (delay_12h_plus), payout_bps 10000, payout_amount 1000000, and is_claim_approved = true. A new policy and claim can be registered and assessed on gasless StudioNet.

## Links

- Website: https://fan-yu0.github.io/genlayer-travel-delay-console/
- Repository: https://github.com/Fan-Yu0/genlayer-travel-delay-console
- Contract: https://explorer-studio.genlayer.com/address/0xE2D82c8Ed6ff9c8765f278F5f0F1e2Bb9050c19E
- Contract source: https://github.com/Fan-Yu0/genlayer-travel-delay-console/blob/main/contracts/travel_delay_claim_adjudicator.py
- Contract tests: https://github.com/Fan-Yu0/genlayer-travel-delay-console/tree/main/tests/direct
- Required evidence: https://github.com/Fan-Yu0/genlayer-travel-delay-console

## Submission status

- Contract tests: `python -m pytest tests/direct -q` -> 29 passed.
- `genvm-lint check contracts/travel_delay_claim_adjudicator.py` -> passed.
- `npm run check`: lint clean, 20 frontend tests passed, production build successful.
- StudioNet deploy transaction:
  `0x8e570275989a87a976712e160f5b2e4b16e75de1a5d8cefa4a0113881f5ff53d`.
- Live sample `policy-v2` / `claim-v2` finalized on 2026-12-22:
  `APPROVED`, `present_mask = 26`, `missing_mask = 0`, severity
  `delay_12h_plus`, `payout_bps = 10000`, `payout_amount = 1000000`, and
  `is_claim_approved = true`. Hashes and reads are in `evidence/live.json`.

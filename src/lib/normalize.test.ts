import { describe, expect, it } from 'vitest'
import {
  normalizeAmount,
  normalizeClaim,
  normalizePolicy,
} from './normalize'

const policy = {
  holder: '0x1234',
  policy_id: 'policy-v1',
  flight_code: 'AB123',
  scheduled_date: '2026-12-20',
  policy_url: 'https://example.com/policy.md',
  required_mask: 31,
  required: ['flight_cancelled', 'covered_reason', 'proof_matches_policy'],
  claim_deadline: '2026-12-31',
  max_payout: 1000000,
  state: 1,
  round: 2,
}

const claim = {
  claim_id: 'claim-v1',
  policy_id: 'policy-v1',
  claimant: '0xabcd',
  evidence_url: 'https://example.com/flight.md',
  filed_on: '2026-12-22',
  state: 1,
  decision: 1,
  present_mask: 31,
  present: ['delay_6h', 'covered_reason', 'proof_matches_policy'],
  missing_mask: 0,
  missing: [],
  severity: 3,
  severity_label: 'delay_12h_plus',
  payout_bps: 10000,
  consistency: 'consistent',
  reasoning: 'all required coverage criteria evidenced',
  round: 2,
}

describe('contract response normalization', () => {
  it('reads live snake_case policy and claim responses', () => {
    expect(normalizePolicy(policy)).toMatchObject({
      policyId: 'policy-v1',
      requiredMask: 31,
      maxPayout: 1000000,
    })
    expect(normalizeClaim(claim)).toMatchObject({
      claimId: 'claim-v1',
      presentMask: 31,
      severity: 3,
      payoutBps: 10000,
      consistency: 'consistent',
    })
  })

  it('reads Map responses and preserves criteria lists', () => {
    expect(
      normalizePolicy(
        new Map<string, unknown>([
          ['policy_id', 'policy-map'],
          ['required', ['delay_6h', 'covered_reason']],
          ['required_mask', 10],
        ]),
      ),
    ).toMatchObject({
      policyId: 'policy-map',
      required: ['delay_6h', 'covered_reason'],
    })
    expect(
      normalizeClaim(
        new Map<string, unknown>([
          ['claim_id', 'claim-map'],
          ['present', ['delay_6h']],
          ['missing', ['covered_reason']],
        ]),
      ),
    ).toMatchObject({
      claimId: 'claim-map',
      present: ['delay_6h'],
      missing: ['covered_reason'],
    })
  })

  it('rejects missing and malformed records', () => {
    expect(normalizePolicy({})).toBeNull()
    expect(normalizeClaim(null)).toBeNull()
    expect(normalizePolicy('not a record')).toBeNull()
  })

  it('preserves large payout values', () => {
    expect(normalizeAmount(900719925474099312345n)).toBe(
      '900719925474099312345',
    )
    expect(normalizeAmount('1000000')).toBe('1000000')
    expect(normalizeAmount(undefined)).toBe('0')
  })
})

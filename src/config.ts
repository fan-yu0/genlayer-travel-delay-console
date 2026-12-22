import type { ClaimForm, PolicyForm } from './types'

export const CONTRACT_ADDRESS =
  import.meta.env.VITE_CONTRACT_ADDRESS ||
  '0x0000000000000000000000000000000000000000'
export const GENLAYER_RPC_URL =
  import.meta.env.VITE_GENLAYER_RPC_URL || 'https://studio.genlayer.com/api'
export const EXPLORER_URL = 'https://explorer-studio.genlayer.com'
export const CONTRACT_URL = EXPLORER_URL + '/address/' + CONTRACT_ADDRESS
export const SOURCE_URL =
  'https://github.com/Fan-Yu0/genlayer-travel-delay-console'
export const CONTRACT_SOURCE_URL =
  SOURCE_URL + '/blob/main/contracts/travel_delay_claim_adjudicator.py'
export const SAMPLE_POLICY_ID = 'policy-v1'
export const SAMPLE_CLAIM_ID = 'claim-v1'
export const SAMPLE_POLICY_URL =
  'https://raw.githubusercontent.com/Fan-Yu0/genlayer-travel-delay-console/main/examples/policy.md'
export const SAMPLE_EVIDENCE_URL =
  'https://raw.githubusercontent.com/Fan-Yu0/genlayer-travel-delay-console/main/examples/flight-evidence.md'

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10)
}

export const NEW_POLICY: PolicyForm = {
  policyId: 'policy-2026-002',
  flightCode: 'AB123',
  scheduledDate: '2026-12-20',
  policyUrl: SAMPLE_POLICY_URL,
  requiredMask: '31',
  claimDeadline: '2026-12-31',
  maxPayout: '1000000',
}

export const NEW_CLAIM: ClaimForm = {
  claimId: 'claim-2026-002',
  policyId: NEW_POLICY.policyId,
  evidenceUrl: SAMPLE_EVIDENCE_URL,
  filedOn: todayUtc(),
}

export const SAMPLE_CLAIM: ClaimForm = {
  claimId: SAMPLE_CLAIM_ID,
  policyId: SAMPLE_POLICY_ID,
  evidenceUrl: SAMPLE_EVIDENCE_URL,
  filedOn: '2026-12-22',
}

export const CRITERIA = [
  {
    bit: 1,
    key: 'flight_cancelled',
    label: 'Flight cancelled',
    short: 'Cancelled',
  },
  {
    bit: 2,
    key: 'delay_6h',
    label: 'Delay of 6 hours or more',
    short: 'Delay 6h+',
  },
  {
    bit: 4,
    key: 'missed_connection',
    label: 'Missed covered connection',
    short: 'Connection',
  },
  {
    bit: 8,
    key: 'covered_reason',
    label: 'Covered disruption reason',
    short: 'Covered cause',
  },
  {
    bit: 16,
    key: 'proof_matches_policy',
    label: 'Evidence matches flight and date',
    short: 'Flight match',
  },
] as const

export const SEVERITY_META = {
  0: { label: 'No covered event', payout: '0%', tone: 'blocked' },
  1: { label: 'Delay 6–8 hours', payout: '50%', tone: 'review' },
  2: { label: 'Delay 8–12 hours', payout: '75%', tone: 'review' },
  3: { label: 'Delay 12+ hours', payout: '100%', tone: 'clear' },
  4: { label: 'Flight cancelled', payout: '100%', tone: 'clear' },
} as const

export const DECISION_META = {
  0: {
    label: 'Awaiting assessment',
    shortLabel: 'Draft',
    tone: 'neutral',
    description: 'The claim is registered and ready for validator review.',
  },
  1: {
    label: 'Claim approved',
    shortLabel: 'Approved',
    tone: 'clear',
    description: 'Every required coverage criterion is evidenced.',
  },
  2: {
    label: 'Claim denied',
    shortLabel: 'Denied',
    tone: 'blocked',
    description:
      'The claim was late, a required condition is missing, or no covered event was proven.',
  },
  3: {
    label: 'Human review required',
    shortLabel: 'Review',
    tone: 'review',
    description:
      'The policy or flight evidence is unreadable or contradictory, so no payout is priced.',
  },
} as const

export const WITHDRAWN_META = {
  label: 'Claim withdrawn',
  shortLabel: 'Withdrawn',
  tone: 'blocked',
  description: 'The claimant withdrew this claim.',
} as const

export function decisionMeta(decision: number, state: number) {
  if (state === 2) return WITHDRAWN_META
  return DECISION_META[decision as keyof typeof DECISION_META] || DECISION_META[0]
}

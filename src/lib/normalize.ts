import type { ClaimRecord, PolicyRecord } from '../types'

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value instanceof Map) return Object.fromEntries(value.entries())
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return null
}

function numberValue(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => String(item))
}

export function normalizePolicy(raw: unknown): PolicyRecord | null {
  const record = asRecord(raw)
  const policyId = String(record?.policy_id ?? record?.policyId ?? '')
  if (!record || !policyId) return null
  return {
    holder: String(record.holder ?? ''),
    policyId,
    flightCode: String(record.flight_code ?? record.flightCode ?? ''),
    scheduledDate: String(record.scheduled_date ?? record.scheduledDate ?? ''),
    policyUrl: String(record.policy_url ?? record.policyUrl ?? ''),
    requiredMask: numberValue(record.required_mask ?? record.requiredMask),
    required: stringList(record.required),
    claimDeadline: String(record.claim_deadline ?? record.claimDeadline ?? ''),
    maxPayout: numberValue(record.max_payout ?? record.maxPayout),
    state: numberValue(record.state),
    round: numberValue(record.round),
  }
}

export function normalizeClaim(raw: unknown): ClaimRecord | null {
  const record = asRecord(raw)
  const claimId = String(record?.claim_id ?? record?.claimId ?? '')
  if (!record || !claimId) return null
  return {
    claimId,
    policyId: String(record.policy_id ?? record.policyId ?? ''),
    claimant: String(record.claimant ?? ''),
    evidenceUrl: String(record.evidence_url ?? record.evidenceUrl ?? ''),
    filedOn: String(record.filed_on ?? record.filedOn ?? ''),
    state: numberValue(record.state),
    decision: numberValue(record.decision),
    presentMask: numberValue(record.present_mask ?? record.presentMask),
    present: stringList(record.present),
    missingMask: numberValue(record.missing_mask ?? record.missingMask),
    missing: stringList(record.missing),
    severity: numberValue(record.severity),
    severityLabel: String(record.severity_label ?? record.severityLabel ?? ''),
    payoutBps: numberValue(record.payout_bps ?? record.payoutBps),
    consistency: String(record.consistency ?? ''),
    reasoning: String(record.reasoning ?? ''),
    round: numberValue(record.round),
  }
}

export function normalizeAmount(raw: unknown): string {
  if (typeof raw === 'bigint') return raw.toString()
  const amount = String(raw ?? '0')
  return /^\d+$/.test(amount) ? amount : '0'
}

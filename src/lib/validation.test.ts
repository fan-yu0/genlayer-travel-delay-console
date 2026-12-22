import { describe, expect, it } from 'vitest'
import { NEW_CLAIM, NEW_POLICY } from '../config'
import {
  hasErrors,
  validateClaim,
  validateClaimId,
  validatePolicy,
} from './validation'

describe('travel delay claim form validation', () => {
  it('accepts contract-compatible policy inputs', () => {
    expect(validatePolicy(NEW_POLICY)).toEqual({})
  })

  it('enforces ID, flight, URL, mask, payout, and calendar constraints', () => {
    const errors = validatePolicy({
      policyId: 'x',
      flightCode: '',
      scheduledDate: '2026-02-30',
      policyUrl: 'http://example.com/policy',
      requiredMask: '0',
      claimDeadline: '2026-12-19',
      maxPayout: '0',
    })
    expect(Object.keys(errors)).toEqual([
      'policyId',
      'flightCode',
      'scheduledDate',
      'policyUrl',
      'requiredMask',
      'maxPayout',
    ])
    expect(errors.scheduledDate).toBe('Scheduled date is not a real date.')
  })

  it('requires the claim deadline to follow the flight date', () => {
    const errors = validatePolicy({
      ...NEW_POLICY,
      scheduledDate: '2026-12-20',
      claimDeadline: '2026-12-19',
    })
    expect(errors.claimDeadline).toBe(
      'Claim deadline must be on or after the flight date.',
    )
  })

  it('accepts a complete flight claim', () => {
    expect(hasErrors(validateClaim(NEW_CLAIM))).toBe(false)
  })

  it('rejects incomplete claims and non-calendar dates', () => {
    const errors = validateClaim({
      claimId: '',
      policyId: '',
      evidenceUrl: 'http://example.com/evidence',
      filedOn: '2026-13-01',
    })
    expect(errors).toMatchObject({
      claimId: 'Claim ID must be 3-64 characters.',
      policyId: 'Policy ID must be 3-64 characters.',
      evidenceUrl: 'Use a public HTTPS flight evidence URL.',
      filedOn: 'Filed date is not a real date.',
    })
  })

  it('validates the public read ID separately', () => {
    expect(validateClaimId('claim-v1')).toBeUndefined()
    expect(validateClaimId('x')).toBeDefined()
  })
})

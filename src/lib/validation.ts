import type { ClaimForm, PolicyForm } from '../types'

export type PolicyErrors = Partial<Record<keyof PolicyForm, string>>
export type ClaimErrors = Partial<Record<keyof ClaimForm, string>>

function idError(value: string, label: string): string | undefined {
  const id = value.trim()
  if (id.length < 3 || id.length > 64) return `${label} must be 3-64 characters.`
  return undefined
}

function dateError(value: string, label: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return `${label} must be YYYY-MM-DD.`
  }
  const [year, month, day] = value.trim().split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return `${label} is not a real date.`
  }
  return undefined
}

function integerError(
  value: string,
  label: string,
  minimum: number,
  maximum: number,
): string | undefined {
  if (!/^\d+$/.test(value.trim())) return `${label} must be a whole number.`
  const number = Number(value)
  if (number < minimum || number > maximum) {
    return `${label} must be ${minimum}-${maximum}.`
  }
  return undefined
}

export function validatePolicy(form: PolicyForm): PolicyErrors {
  const errors: PolicyErrors = {}
  const policyId = idError(form.policyId, 'Policy ID')
  if (policyId) errors.policyId = policyId
  if (form.flightCode.trim().length < 2 || form.flightCode.trim().length > 16) {
    errors.flightCode = 'Flight code must be 2-16 characters.'
  }
  const scheduled = dateError(form.scheduledDate, 'Scheduled date')
  if (scheduled) errors.scheduledDate = scheduled
  const deadline = dateError(form.claimDeadline, 'Claim deadline')
  if (deadline) errors.claimDeadline = deadline
  if (!scheduled && !deadline && form.claimDeadline < form.scheduledDate) {
    errors.claimDeadline = 'Claim deadline must be on or after the flight date.'
  }
  if (!form.policyUrl.trim().startsWith('https://')) {
    errors.policyUrl = 'Use a public HTTPS policy URL.'
  } else if (form.policyUrl.trim().length > 400) {
    errors.policyUrl = 'Policy URL must be 400 characters or fewer.'
  }
  const mask = integerError(form.requiredMask, 'Required coverage mask', 1, 31)
  if (mask) errors.requiredMask = mask
  if (!/^\d+$/.test(form.maxPayout.trim()) || Number(form.maxPayout) <= 0) {
    errors.maxPayout = 'Maximum payout must be a positive whole number.'
  }
  return errors
}

export function validateClaim(form: ClaimForm): ClaimErrors {
  const errors: ClaimErrors = {}
  const claimId = idError(form.claimId, 'Claim ID')
  if (claimId) errors.claimId = claimId
  const policyId = idError(form.policyId, 'Policy ID')
  if (policyId) errors.policyId = policyId
  if (!form.evidenceUrl.trim().startsWith('https://')) {
    errors.evidenceUrl = 'Use a public HTTPS flight evidence URL.'
  } else if (form.evidenceUrl.trim().length > 400) {
    errors.evidenceUrl = 'Evidence URL must be 400 characters or fewer.'
  }
  const filed = dateError(form.filedOn, 'Filed date')
  if (filed) errors.filedOn = filed
  return errors
}

export function validateClaimId(value: string): string | undefined {
  return idError(value, 'Claim ID')
}

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0
}

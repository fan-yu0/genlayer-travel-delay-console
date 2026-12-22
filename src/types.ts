export interface PolicyForm {
  policyId: string
  flightCode: string
  scheduledDate: string
  policyUrl: string
  requiredMask: string
  claimDeadline: string
  maxPayout: string
}

export interface ClaimForm {
  claimId: string
  policyId: string
  evidenceUrl: string
  filedOn: string
}

export interface PolicyRecord {
  holder: string
  policyId: string
  flightCode: string
  scheduledDate: string
  policyUrl: string
  requiredMask: number
  required: string[]
  claimDeadline: string
  maxPayout: number
  state: number
  round: number
}

export interface ClaimRecord {
  claimId: string
  policyId: string
  claimant: string
  evidenceUrl: string
  filedOn: string
  state: number
  decision: number
  presentMask: number
  present: string[]
  missingMask: number
  missing: string[]
  severity: number
  severityLabel: string
  payoutBps: number
  consistency: string
  reasoning: string
  round: number
}

export type WriteAction = 'register' | 'file' | 'assess' | 'withdraw'
export type TransactionPhase =
  | 'idle'
  | 'preparing'
  | 'signing'
  | 'submitted'
  | 'finalized'
  | 'error'

export interface TransactionState {
  phase: TransactionPhase
  action?: WriteAction
  hash?: string
  message?: string
}

export interface Notice {
  tone: 'success' | 'error' | 'info'
  message: string
}

import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  CircleAlert,
  CircleSlash,
  FileSearch,
  LoaderCircle,
  RotateCcw,
  ShieldQuestion,
  XCircle,
} from 'lucide-react'
import {
  CONTRACT_SOURCE_URL,
  CRITERIA,
  SEVERITY_META,
  decisionMeta,
} from '../config'
import type { ClaimRecord, PolicyRecord } from '../types'

interface ClaimResultProps {
  claim: ClaimRecord | null
  policy: PolicyRecord | null
  payout: string
  approved: boolean
  reading: boolean
  busy: boolean
  canWithdrawPolicy: boolean
  canWithdrawClaim: boolean
  onWithdrawPolicy: () => void
  onWithdrawClaim: () => void
}

function formatMicros(value: string): string {
  const digits = value.padStart(7, '0')
  return `${digits.slice(0, -6) || '0'}.${digits.slice(-6)}`
}

function criteriaState(
  key: string,
  claim: ClaimRecord,
  policy: PolicyRecord | null,
) {
  const present = claim.present.includes(key)
  const required = policy?.required.includes(key) ?? claim.missing.includes(key)
  if (present && required) return { label: 'Proven', tone: 'ok' }
  if (present) return { label: 'Extra', tone: 'ok' }
  if (required) return { label: 'Missing', tone: 'warn' }
  return { label: 'Not required', tone: 'muted' }
}

export function ClaimResult({
  claim,
  policy,
  payout,
  approved,
  reading,
  busy,
  canWithdrawPolicy,
  canWithdrawClaim,
  onWithdrawPolicy,
  onWithdrawClaim,
}: ClaimResultProps) {
  if (reading) {
    return (
      <section className="result-panel loading-state">
        <LoaderCircle className="spin" size={23} /> Reading the live claim and
        policy...
      </section>
    )
  }
  if (!claim) {
    return (
      <section className="result-panel empty-state">
        <span className="empty-icon">
          <FileSearch size={24} />
        </span>
        <div>
          <h2>No on-chain claim loaded</h2>
          <p>
            Load the live sample or enter a claim ID. Public reads never require
            a wallet.
          </p>
        </div>
      </section>
    )
  }

  const policyWithdrawn = policy?.state === 2
  const claimWithdrawn = claim.state === 2
  const meta = decisionMeta(claim.decision, claim.state)
  const title = policyWithdrawn
    ? 'Policy withdrawn'
    : claimWithdrawn
      ? 'Claim withdrawn'
      : meta.label
  const Icon = policyWithdrawn || claimWithdrawn
    ? CircleSlash
    : claim.decision === 1
      ? CheckCircle2
      : claim.decision === 2
        ? XCircle
        : claim.decision === 3
          ? ShieldQuestion
          : CircleAlert
  const tone = policyWithdrawn || claimWithdrawn ? 'blocked' : meta.tone
  const severity = SEVERITY_META[claim.severity as keyof typeof SEVERITY_META] || SEVERITY_META[0]

  return (
    <section className={`result-panel decision-${tone}`}>
      <div className="decision-hero">
        <span className="decision-icon">
          <Icon size={27} />
        </span>
        <div className="decision-copy">
          <p className="eyebrow">Validator-backed travel coverage verdict</p>
          <h2>{title}</h2>
          <p>
            {claim.reasoning ||
              (policyWithdrawn
                ? 'The policy holder withdrew the parent policy, so the payout gate is closed.'
                : meta.description)}
          </p>
        </div>
        <div className="decision-release">
          <span>Payout gate</span>
          <strong>{approved ? 'Open' : 'Closed'}</strong>
          <code>{claim.claimId}</code>
        </div>
      </div>

      <div className="metric-strip">
        <div>
          <span>Flight</span>
          <strong className="metric-small">{policy?.flightCode || 'unavailable'}</strong>
          <small>{policy?.scheduledDate || claim.policyId}</small>
        </div>
        <div>
          <span>Filed</span>
          <strong className="metric-small">{claim.filedOn}</strong>
          <small>trusted UTC date</small>
        </div>
        <div>
          <span>Present</span>
          <strong>{claim.presentMask}</strong>
          <small>{claim.present.length} conditions proven</small>
        </div>
        <div>
          <span>Severity</span>
          <strong className="metric-small">{severity.label}</strong>
          <small>{severity.payout} payout band</small>
        </div>
        <div>
          <span>Payout rate</span>
          <strong>{claim.payoutBps.toLocaleString()}</strong>
          <small>basis points</small>
        </div>
        <div>
          <span>Payout amount</span>
          <strong className="metric-small">{formatMicros(payout)}</strong>
          <small>{payout} base units</small>
        </div>
      </div>

      <div className="result-grid">
        <section className="result-section">
          <div className="section-title-row">
            <h3>Coverage conditions proven by validators</h3>
            <span>{policy?.claimDeadline ? `Deadline ${policy.claimDeadline}` : 'Policy unavailable'}</span>
          </div>
          <dl className="evidence-list">
            {CRITERIA.map((criterion) => {
              const state = criteriaState(criterion.key, claim, policy)
              return (
                <div key={criterion.key}>
                  <dt>
                    {criterion.label} <code>{criterion.bit}</code>
                  </dt>
                  <dd className={state.tone}>
                    {state.tone === 'ok' && <Check size={12} />}
                    {state.label}
                  </dd>
                </div>
              )
            })}
          </dl>
          <div className="finding-list" aria-label="Present criteria">
            {claim.present.length > 0 ? (
              claim.present.map((criterion) => (
                <code key={criterion}>{criterion}</code>
              ))
            ) : (
              <code>no coverage conditions present</code>
            )}
          </div>
          <p className="muted-copy">
            Required mask {policy?.requiredMask ?? 'unknown'}; missing mask{' '}
            {claim.missingMask}
            {claim.missing.length > 0
              ? ` (${claim.missing.join(', ')})`
              : ''}
            . Evidence consistency: {claim.consistency || 'unknown'}.
          </p>
          <div className="result-links">
            {policy?.policyUrl && (
              <a href={policy.policyUrl} target="_blank" rel="noreferrer">
                Policy terms <ArrowUpRight size={13} />
              </a>
            )}
            <a href={claim.evidenceUrl} target="_blank" rel="noreferrer">
              Flight evidence <ArrowUpRight size={13} />
            </a>
            <a href={CONTRACT_SOURCE_URL} target="_blank" rel="noreferrer">
              Contract source <ArrowUpRight size={13} />
            </a>
          </div>
        </section>

        <section className="result-section quote-section">
          <div className="section-title-row">
            <h3>On-chain payout</h3>
            <span>max payout x bps / 10000</span>
          </div>
          <div className="quote-result">
            <span>Contract-calculated payout</span>
            <strong>{formatMicros(payout)}</strong>
            <small>
              {payout} base units
              {policy ? ` of ${policy.maxPayout.toLocaleString()} maximum` : ''}
            </small>
          </div>
          <dl className="evidence-list payout-facts">
            <div>
              <dt>Consistency</dt>
              <dd
                className={
                  claim.consistency === 'consistent' ? 'ok' : 'warn'
                }
              >
                {claim.consistency || 'unknown'}
              </dd>
            </div>
            <div>
              <dt>Release check</dt>
              <dd className={approved ? 'ok' : 'warn'}>
                {approved
                  ? 'is_claim_approved = true'
                  : 'is_claim_approved = false'}
              </dd>
            </div>
            <div>
              <dt>Severity band</dt>
              <dd className={severity.tone === 'clear' ? 'ok' : 'warn'}>
                {severity.label}
              </dd>
            </div>
            <div>
              <dt>Policy holder</dt>
              <dd>{policy?.holder || 'unavailable'}</dd>
            </div>
          </dl>
          {canWithdrawClaim && !claimWithdrawn && (
            <button
              type="button"
              className="withdraw-button"
              disabled={busy}
              onClick={onWithdrawClaim}
            >
              <RotateCcw size={13} /> Withdraw claim as claimant
            </button>
          )}
          {canWithdrawPolicy && !policyWithdrawn && (
            <button
              type="button"
              className="withdraw-button"
              disabled={busy}
              onClick={onWithdrawPolicy}
            >
              <RotateCcw size={13} /> Withdraw policy as holder
            </button>
          )}
        </section>
      </div>
    </section>
  )
}

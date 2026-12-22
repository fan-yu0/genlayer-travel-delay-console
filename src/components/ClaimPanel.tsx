import { FileUp, Scale, Search } from 'lucide-react'
import type { ClaimErrors } from '../lib/validation'
import type { ClaimForm } from '../types'
import { Field } from './Field'

interface ClaimPanelProps {
  form: ClaimForm
  errors: ClaimErrors
  busy: boolean
  connected: boolean
  inspectId: string
  inspectError?: string
  onChange: (field: keyof ClaimForm, value: string) => void
  onInspectChange: (value: string) => void
  onRead: () => void
  onAssess: () => void
  onSubmit: () => void
  onSample: () => void
}

export function ClaimPanel({
  form,
  errors,
  busy,
  connected,
  inspectId,
  inspectError,
  onChange,
  onInspectChange,
  onRead,
  onAssess,
  onSubmit,
  onSample,
}: ClaimPanelProps) {
  return (
    <section className="tool-panel claim-panel">
      <div className="panel-heading">
        <span className="panel-icon secondary">
          <FileUp size={20} />
        </span>
        <div>
          <h2>File & assess a claim</h2>
          <p>Flight status in, deterministic payout out.</p>
        </div>
        <button type="button" className="text-button" onClick={onSample}>
          Live sample
        </button>
      </div>
      <div className="form-stack">
        <div className="form-grid">
          <Field label="Claim ID" error={errors.claimId}>
            <input
              value={form.claimId}
              onChange={(event) => onChange('claimId', event.target.value)}
            />
          </Field>
          <Field label="Policy ID" error={errors.policyId}>
            <input
              value={form.policyId}
              onChange={(event) => onChange('policyId', event.target.value)}
            />
          </Field>
        </div>
        <Field
          label="Public flight evidence URL"
          hint="HTTPS"
          error={errors.evidenceUrl}
        >
          <input
            type="url"
            value={form.evidenceUrl}
            onChange={(event) => onChange('evidenceUrl', event.target.value)}
          />
        </Field>
        <Field
          label="Filed on"
          hint="Must equal the trusted UTC date"
          error={errors.filedOn}
        >
          <input
            type="date"
            value={form.filedOn}
            onChange={(event) => onChange('filedOn', event.target.value)}
          />
        </Field>
      </div>
      <button
        type="button"
        className="primary-button full-width"
        disabled={busy || !connected}
        onClick={onSubmit}
      >
        {connected ? 'File claim on GenLayer' : 'Connect wallet to file'}
      </button>
      <div className="inspect-divider">
        <span>Inspect or adjudicate</span>
      </div>
      <Field label="Existing claim ID" error={inspectError}>
        <input
          value={inspectId}
          onChange={(event) => onInspectChange(event.target.value)}
        />
      </Field>
      <div className="screen-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={onRead}
        >
          <Search size={15} /> Read claim
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={busy || !connected}
          onClick={onAssess}
        >
          <Scale size={15} /> Run adjudication
        </button>
      </div>
    </section>
  )
}

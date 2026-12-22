import { PlaneTakeoff, RotateCcw } from 'lucide-react'
import { CRITERIA } from '../config'
import type { PolicyErrors } from '../lib/validation'
import type { PolicyForm } from '../types'
import { Field } from './Field'

interface PolicyPanelProps {
  form: PolicyForm
  errors: PolicyErrors
  busy: boolean
  connected: boolean
  onChange: (field: keyof PolicyForm, value: string) => void
  onReset: () => void
  onSubmit: () => void
}

function toggleBit(mask: string, bit: number): string {
  const current = Number(mask) || 0
  return String(current & bit ? current & ~bit : current | bit)
}

export function PolicyPanel({
  form,
  errors,
  busy,
  connected,
  onChange,
  onReset,
  onSubmit,
}: PolicyPanelProps) {
  const mask = Number(form.requiredMask) || 0
  return (
    <section className="tool-panel">
      <div className="panel-heading">
        <span className="panel-icon">
          <PlaneTakeoff size={20} />
        </span>
        <div>
          <h2>Register a policy</h2>
          <p>Anchor the flight, terms, criteria, and payout cap.</p>
        </div>
        <button type="button" className="text-button" onClick={onReset}>
          <RotateCcw size={13} /> Reset
        </button>
      </div>
      <div className="form-stack">
        <div className="form-grid">
          <Field label="Policy ID" error={errors.policyId}>
            <input
              value={form.policyId}
              onChange={(event) => onChange('policyId', event.target.value)}
              placeholder="policy-2026-002"
            />
          </Field>
          <Field label="Flight code" error={errors.flightCode}>
            <input
              value={form.flightCode}
              onChange={(event) => onChange('flightCode', event.target.value)}
              placeholder="AB123"
            />
          </Field>
        </div>
        <div className="form-grid">
          <Field label="Scheduled date" hint="UTC" error={errors.scheduledDate}>
            <input
              type="date"
              value={form.scheduledDate}
              onChange={(event) => onChange('scheduledDate', event.target.value)}
            />
          </Field>
          <Field label="Claim deadline" hint="UTC" error={errors.claimDeadline}>
            <input
              type="date"
              value={form.claimDeadline}
              onChange={(event) => onChange('claimDeadline', event.target.value)}
            />
          </Field>
        </div>
        <Field label="Public policy terms" hint="HTTPS" error={errors.policyUrl}>
          <input
            type="url"
            value={form.policyUrl}
            onChange={(event) => onChange('policyUrl', event.target.value)}
          />
        </Field>
        <div className="field">
          <div className="field-heading">
            <label>Required coverage criteria</label>
            <span>Mask {mask || 0}</span>
          </div>
          <div className="condition-grid criteria-grid">
            {CRITERIA.map((criterion) => (
              <label className="condition-item" key={criterion.key}>
                <input
                  type="checkbox"
                  checked={Boolean(mask & criterion.bit)}
                  onChange={() =>
                    onChange('requiredMask', toggleBit(form.requiredMask, criterion.bit))
                  }
                />
                <span>{criterion.short}</span>
              </label>
            ))}
          </div>
          {errors.requiredMask && (
            <p className="field-message">{errors.requiredMask}</p>
          )}
        </div>
        <Field
          label="Maximum payout"
          hint="Positive whole units"
          error={errors.maxPayout}
        >
          <input
            type="number"
            min="1"
            value={form.maxPayout}
            onChange={(event) => onChange('maxPayout', event.target.value)}
          />
        </Field>
      </div>
      <button
        type="button"
        className="primary-button full-width"
        disabled={busy || !connected}
        onClick={onSubmit}
      >
        {connected ? 'Register policy on GenLayer' : 'Connect wallet to register'}
      </button>
      <p className="panel-footnote">
        Payout is capped by contract code. Validators only agree on coverage
        criteria and the delay or cancellation severity.
      </p>
    </section>
  )
}

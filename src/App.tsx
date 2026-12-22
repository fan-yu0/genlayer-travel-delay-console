import {
  BookOpenCheck,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  GitBranch,
  Info,
  PlaneTakeoff,
  ShieldCheck,
  WalletCards,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { ClaimPanel } from './components/ClaimPanel'
import { ClaimResult } from './components/ClaimResult'
import { Header } from './components/Header'
import { PolicyPanel } from './components/PolicyPanel'
import { TransactionBanner } from './components/TransactionBanner'
import {
  CONTRACT_SOURCE_URL,
  CONTRACT_URL,
  NEW_CLAIM,
  NEW_POLICY,
  SAMPLE_CLAIM,
  SAMPLE_CLAIM_ID,
  SAMPLE_EVIDENCE_URL,
  SAMPLE_POLICY_URL,
  SOURCE_URL,
} from './config'
import { useWallet } from './hooks/useWallet'
import {
  assessClaim,
  fileClaim,
  readApproved,
  readClaim,
  readPayoutAmount,
  readPolicy,
  registerPolicy,
  withdrawClaim,
  withdrawPolicy,
} from './lib/contract'
import {
  hasErrors,
  validateClaim,
  validateClaimId,
  validatePolicy,
  type ClaimErrors,
  type PolicyErrors,
} from './lib/validation'
import type {
  ClaimForm,
  ClaimRecord,
  Notice,
  PolicyForm,
  PolicyRecord,
  TransactionState,
} from './types'
import './App.css'

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback
}

function App() {
  const wallet = useWallet()
  const [policyForm, setPolicyForm] = useState<PolicyForm>(NEW_POLICY)
  const [policyErrors, setPolicyErrors] = useState<PolicyErrors>({})
  const [claimForm, setClaimForm] = useState<ClaimForm>(NEW_CLAIM)
  const [claimErrors, setClaimErrors] = useState<ClaimErrors>({})
  const [inspectId, setInspectId] = useState(SAMPLE_CLAIM_ID)
  const [inspectError, setInspectError] = useState<string>()
  const [claim, setClaim] = useState<ClaimRecord | null>(null)
  const [policy, setPolicy] = useState<PolicyRecord | null>(null)
  const [payout, setPayout] = useState('0')
  const [approved, setApproved] = useState(false)
  const [reading, setReading] = useState(true)
  const [transaction, setTransaction] = useState<TransactionState>({
    phase: 'idle',
  })
  const [notice, setNotice] = useState<Notice | null>(null)
  const busy = ['preparing', 'signing', 'submitted'].includes(
    transaction.phase,
  )

  const loadRecord = useCallback(
    async (claimId: string, announce = true) => {
      const error = validateClaimId(claimId)
      if (error) {
        setInspectError(error)
        return
      }
      setInspectError(undefined)
      setReading(true)
      if (announce) setNotice(null)
      try {
        const nextClaim = await readClaim(claimId)
        setClaim(nextClaim)
        if (!nextClaim) {
          setPolicy(null)
          setPayout('0')
          setApproved(false)
          if (announce) {
            setNotice({
              tone: 'info',
              message: 'No claim with this ID was found.',
            })
          }
          return
        }
        const [nextPolicy, nextPayout, nextApproved] = await Promise.all([
          readPolicy(nextClaim.policyId),
          readPayoutAmount(claimId),
          readApproved(claimId),
        ])
        setPolicy(nextPolicy)
        setPayout(nextPayout)
        setApproved(nextApproved)
      } catch (cause) {
        setNotice({
          tone: 'error',
          message: errorMessage(cause, 'Could not read the contract.'),
        })
      } finally {
        setReading(false)
      }
    },
    [],
  )

  useEffect(() => {
    const timer = setTimeout(
      () => void loadRecord(SAMPLE_CLAIM_ID, false),
      0,
    )
    return () => clearTimeout(timer)
  }, [loadRecord])

  function updatePolicy(field: keyof PolicyForm, value: string) {
    setPolicyForm((current) => ({ ...current, [field]: value }))
    setPolicyErrors((current) => ({ ...current, [field]: undefined }))
  }
  function updateClaim(field: keyof ClaimForm, value: string) {
    setClaimForm((current) => ({ ...current, [field]: value }))
    setClaimErrors((current) => ({ ...current, [field]: undefined }))
  }
  function phaseHandler(action: TransactionState['action']) {
    return (
      phase: TransactionState['phase'],
      message: string,
      hash?: string,
    ) => {
      setTransaction({ phase, action, message, hash })
    }
  }
  function requireWallet(): boolean {
    if (wallet.address) return true
    setNotice({
      tone: 'error',
      message: 'Connect a wallet before submitting a transaction.',
    })
    return false
  }

  async function handleRegisterPolicy() {
    const errors = validatePolicy(policyForm)
    setPolicyErrors(errors)
    if (hasErrors(errors) || !requireWallet()) return
    setNotice(null)
    try {
      await registerPolicy(wallet.address!, policyForm, phaseHandler('register'))
      const policyId = policyForm.policyId.trim().toLowerCase()
      setClaimForm((current) => ({ ...current, policyId }))
      setNotice({
        tone: 'success',
        message: 'Policy registered. A claimant can now file flight evidence.',
      })
      setPolicy(await readPolicy(policyId))
    } catch (cause) {
      setTransaction({
        phase: 'error',
        action: 'register',
        message: errorMessage(cause, 'Policy registration failed.'),
      })
    }
  }

  async function handleFileClaim() {
    const errors = validateClaim(claimForm)
    setClaimErrors(errors)
    if (hasErrors(errors) || !requireWallet()) return
    setNotice(null)
    try {
      await fileClaim(wallet.address!, claimForm, phaseHandler('file'))
      const claimId = claimForm.claimId.trim().toLowerCase()
      setInspectId(claimId)
      setNotice({
        tone: 'success',
        message: 'Claim filed. Run adjudication when you are ready.',
      })
      await loadRecord(claimId, false)
    } catch (cause) {
      setTransaction({
        phase: 'error',
        action: 'file',
        message: errorMessage(cause, 'Claim filing failed.'),
      })
    }
  }
  async function handleAssess() {
    const error = validateClaimId(inspectId)
    setInspectError(error)
    if (error || !requireWallet()) return
    setNotice(null)
    try {
      await assessClaim(wallet.address!, inspectId, phaseHandler('assess'))
      setNotice({
        tone: 'success',
        message: 'Adjudication finalized with a fresh on-chain verdict.',
      })
      await loadRecord(inspectId, false)
    } catch (cause) {
      setTransaction({
        phase: 'error',
        action: 'assess',
        message: errorMessage(cause, 'Adjudication failed.'),
      })
    }
  }
  async function handleWithdrawPolicy() {
    if (!policy || !requireWallet()) return
    setNotice(null)
    try {
      await withdrawPolicy(wallet.address!, policy.policyId, phaseHandler('withdraw'))
      setNotice({
        tone: 'success',
        message: 'Policy withdrawn by the holder; the payout gate is closed.',
      })
      await loadRecord(claim?.claimId ?? inspectId, false)
    } catch (cause) {
      setTransaction({
        phase: 'error',
        action: 'withdraw',
        message: errorMessage(cause, 'Policy withdrawal failed.'),
      })
    }
  }
  async function handleWithdrawClaim() {
    if (!claim || !requireWallet()) return
    setNotice(null)
    try {
      await withdrawClaim(wallet.address!, claim.claimId, phaseHandler('withdraw'))
      setNotice({
        tone: 'success',
        message: 'Claim withdrawn by the claimant; the payout gate is closed.',
      })
      await loadRecord(claim.claimId, false)
    } catch (cause) {
      setTransaction({
        phase: 'error',
        action: 'withdraw',
        message: errorMessage(cause, 'Claim withdrawal failed.'),
      })
    }
  }

  const canWithdrawPolicy = Boolean(
    wallet.address &&
      policy &&
      wallet.address.toLowerCase() === policy.holder.toLowerCase() &&
      policy.state !== 2,
  )
  const canWithdrawClaim = Boolean(
    wallet.address &&
      claim &&
      wallet.address.toLowerCase() === claim.claimant.toLowerCase() &&
      claim.state !== 2,
  )

  return (
    <div className="app-shell">
      <Header
        address={wallet.address}
        connecting={wallet.connecting}
        hasProvider={wallet.hasProvider}
        onConnect={wallet.connect}
        onDisconnect={wallet.disconnect}
      />
      {notice && (
        <div className={`notice notice-${notice.tone}`} role="status">
          {notice.tone === 'success' ? (
            <CheckCircle2 size={17} />
          ) : (
            <Info size={17} />
          )}
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      )}
      <main className="main-content">
        <section className="page-heading">
          <div>
            <p className="eyebrow">Parametric travel coverage</p>
            <h1>Travel Delay Claim Console</h1>
            <p>
              Register an insured flight and public policy terms. Claimants
              submit flight-status evidence; GenLayer validators agree on
              coverage conditions and delay severity, then contract code
              calculates the payout.
            </p>
          </div>
          <div className="heading-meta">
            <span>
              <ShieldCheck size={16} /> Validator-read flight evidence
            </span>
            <span>
              <PlaneTakeoff size={16} /> Deterministic payout bands
            </span>
          </div>
        </section>
        <TransactionBanner state={transaction} />
        <div className="workbench-grid">
          <PolicyPanel
            form={policyForm}
            errors={policyErrors}
            busy={busy}
            connected={Boolean(wallet.address)}
            onChange={updatePolicy}
            onReset={() => {
              setPolicyForm(NEW_POLICY)
              setPolicyErrors({})
            }}
            onSubmit={() => void handleRegisterPolicy()}
          />
          <ClaimPanel
            form={claimForm}
            errors={claimErrors}
            busy={busy}
            connected={Boolean(wallet.address)}
            inspectId={inspectId}
            inspectError={inspectError}
            onChange={updateClaim}
            onInspectChange={(value) => {
              setInspectId(value)
              setInspectError(undefined)
            }}
            onRead={() => void loadRecord(inspectId)}
            onAssess={() => void handleAssess()}
            onSubmit={() => void handleFileClaim()}
            onSample={() => {
              setInspectId(SAMPLE_CLAIM_ID)
              setClaimForm(SAMPLE_CLAIM)
              void loadRecord(SAMPLE_CLAIM_ID)
            }}
          />
        </div>
        <ClaimResult
          claim={claim}
          policy={policy}
          payout={payout}
          approved={approved}
          reading={reading}
          busy={busy}
          canWithdrawPolicy={canWithdrawPolicy}
          canWithdrawClaim={canWithdrawClaim}
          onWithdrawPolicy={() => void handleWithdrawPolicy()}
          onWithdrawClaim={() => void handleWithdrawClaim()}
        />
        <section className="reference-band">
          <div className="reference-intro">
            <p className="eyebrow">Policy to payout gate</p>
            <h2>One evidence mask. Three clear outcomes.</h2>
            <p>
              Validators independently fetch the policy and flight evidence,
              then agree on a coverage mask, severity band, and consistency
              label. Contract code, not an LLM, applies the deadline and payout
              schedule.
            </p>
          </div>
          <div className="policy-list">
            <div>
              <span className="policy-dot clear" />
              <div>
                <strong>Approved</strong>
                <p>
                  Required coverage conditions are proven and a payout band is
                  calculated deterministically.
                </p>
              </div>
            </div>
            <div>
              <span className="policy-dot review" />
              <div>
                <strong>Review required</strong>
                <p>
                  Unreadable or contradictory evidence never triggers a payout.
                </p>
              </div>
            </div>
            <div>
              <span className="policy-dot blocked" />
              <div>
                <strong>Denied or withdrawn</strong>
                <p>
                  Late claims, missing conditions, and withdrawals close the
                  payout gate.
                </p>
              </div>
            </div>
          </div>
          <div className="reference-links">
            <a href={SOURCE_URL} target="_blank" rel="noreferrer">
              <GitBranch size={16} /> Console source
            </a>
            <a href={CONTRACT_SOURCE_URL} target="_blank" rel="noreferrer">
              <BookOpenCheck size={16} /> Contract & tests
            </a>
            <a href={CONTRACT_URL} target="_blank" rel="noreferrer">
              <ExternalLink size={16} /> Deployed contract
            </a>
          </div>
        </section>
        <section className="sample-note">
          <span className="sample-live" />
          Live sample policy:{' '}
          <a href={SAMPLE_POLICY_URL} target="_blank" rel="noreferrer">
            policy.md
          </a>
          <span aria-hidden="true">/</span>
          <a href={SAMPLE_EVIDENCE_URL} target="_blank" rel="noreferrer">
            flight-evidence.md
          </a>
        </section>
      </main>
      <footer className="app-footer">
        <span>
          <FileCheck2 size={13} /> Travel Delay Claim Console
        </span>
        <span>
          <WalletCards size={13} /> Public reads - wallet-signed writes -
          gasless StudioNet
        </span>
      </footer>
    </div>
  )
}

export default App

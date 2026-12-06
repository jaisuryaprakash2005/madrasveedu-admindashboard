import { useState, type FormEvent } from 'react'

const QUICK_REASONS = [
  'Photos are unclear or not of the actual property',
  'Price looks incorrect — please check and resubmit',
  'Duplicate listing',
  'Incomplete details — please add area, locality and description',
  'Contact number could not be verified',
]

export default function RejectDialog({
  title,
  onCancel,
  onConfirm,
}: {
  title: string
  onCancel: () => void
  onConfirm: (reason: string) => Promise<void>
}) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onConfirm(reason.trim())
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>Reject listing</h2>
        <p className="muted small">“{title}” — the owner will see this reason in My Listings and can edit and resubmit.</p>
        <div className="chip-row">
          {QUICK_REASONS.map((r) => (
            <button type="button" key={r} className={`chip ${reason === r ? 'active' : ''}`} onClick={() => setReason(r)}>{r}</button>
          ))}
        </div>
        <textarea autoFocus rows={4} required minLength={5} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for rejection" />
        {error && <div className="alert alert-error">{error}</div>}
        <div className="btn-row end">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button className="btn btn-danger" disabled={busy || reason.trim().length < 5}>{busy ? 'Rejecting…' : 'Reject listing'}</button>
        </div>
      </form>
    </div>
  )
}

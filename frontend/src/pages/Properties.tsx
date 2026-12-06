import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog'
import EditPropertyModal from '../components/EditPropertyModal'
import RejectDialog from '../components/RejectDialog'
import StatusBadge from '../components/StatusBadge'
import UndoToast from '../components/UndoToast'
import { api } from '../lib/api'
import { formatDate, formatPrice, headline, timeAgo } from '../lib/format'
import type { AdminProperty, CommunityPostItem, Paged } from '../lib/types'

/* ── Property TABS ─────────────────────────────────────── */
const PROP_TABS = [
  { key: 'pending',  label: 'Pending' },
  { key: 'approved', label: 'Live' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'all',      label: 'All' },
]

/* ── Page type toggle ──────────────────────────────────── */
type PageMode = 'properties' | 'community'

/* ── Confirm state ─────────────────────────────────────── */
interface ConfirmState {
  title: string
  message: string
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
}

/* ── Undo state ────────────────────────────────────────── */
interface UndoState {
  message: string
  onUndo: () => void
}

export default function Properties() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? 'pending'
  const source = params.get('source') ?? ''
  const q = params.get('q') ?? ''
  const page = Number(params.get('page') ?? 1)
  const mode = (params.get('mode') ?? 'properties') as PageMode

  /* Properties state */
  const [data, setData] = useState<Paged<AdminProperty> | null>(null)
  const [error, setError] = useState('')
  const [flash, setFlash] = useState('')
  const [rejecting, setRejecting] = useState<AdminProperty | null>(null)
  const [editingProp, setEditingProp] = useState<AdminProperty | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [reload, setReload] = useState(0)

  /* Community state */
  const [commData, setCommData] = useState<Paged<CommunityPostItem> | null>(null)
  const [commError, setCommError] = useState('')
  const [commFlash, setCommFlash] = useState('')
  const [commRejecting, setCommRejecting] = useState<CommunityPostItem | null>(null)
  const [commBusyId, setCommBusyId] = useState<number | null>(null)
  const [commReload, setCommReload] = useState(0)
  const [commRejectReason, setCommRejectReason] = useState('')

  /* Shared confirm + undo */
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [undo, setUndo] = useState<UndoState | null>(null)

  /* Load properties */
  useEffect(() => {
    if (mode !== 'properties') return
    setError('')
    const qs = new URLSearchParams({ status, page: String(page) })
    if (source) qs.set('source', source)
    if (q) qs.set('q', q)
    api<Paged<AdminProperty>>(`/properties?${qs}`).then(setData).catch((e: Error) => setError(e.message))
  }, [status, source, q, page, reload, mode])

  /* Load community posts */
  useEffect(() => {
    if (mode !== 'community') return
    setCommError('')
    const qs = new URLSearchParams({ status, page: String(page), limit: '20' })
    if (q) qs.set('q', q)
    api<Paged<CommunityPostItem>>(`/community?${qs}`)
      .then(setCommData)
      .catch((e: Error) => setCommError(e.message))
  }, [status, q, page, commReload, mode])

  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  /* ── Helper: show a Yes/No dialog ───────────────────────── */
  function askConfirm(state: ConfirmState) {
    setConfirm(state)
  }

  /* ── Helper: show undo toast ─────────────────────────────── */
  function showUndo(state: UndoState) {
    setUndo(state)
  }

  /* ═══ Property actions ═══════════════════════════════════ */

  function handleApprove(p: AdminProperty) {
    askConfirm({
      title: 'Approve property?',
      message: `"${p.title}" will go live on the website and app immediately.`,
      confirmLabel: 'Yes, Approve',
      onConfirm: () => {
        setConfirm(null)
        doApprove(p)
      },
    })
  }

  async function doApprove(p: AdminProperty) {
    setBusyId(p.id)
    try {
      const r = await api<{ message: string }>(`/properties/${p.id}/approve`, { method: 'PATCH' })
      setFlash(`✔ #${p.id} "${p.title}" — ${r.message}`)
      setReload((n) => n + 1)
      showUndo({
        message: `✔ "${p.title}" approved`,
        onUndo: () => doUndoProperty(p),
      })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusyId(null)
    }
  }

  async function doUndoProperty(p: AdminProperty) {
    setUndo(null)
    try {
      await api(`/properties/${p.id}/reset`, { method: 'PATCH' })
      setFlash(`↩ "${p.title}" reset to pending`)
      setReload((n) => n + 1)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  function handleReject(p: AdminProperty) {
    setRejecting(p)
  }

  async function reject(p: AdminProperty, reason: string) {
    await api(`/properties/${p.id}/reject`, { method: 'PATCH', body: { reason } })
    setRejecting(null)
    setFlash(`✖ #${p.id} "${p.title}" was rejected`)
    setReload((n) => n + 1)
    showUndo({
      message: `✖ "${p.title}" rejected`,
      onUndo: () => doUndoProperty(p),
    })
  }

  /* ═══ Community actions ══════════════════════════════════ */

  function handleCommunityApprove(c: CommunityPostItem) {
    askConfirm({
      title: 'Approve community post?',
      message: `"${c.title}" will be published on the Community page.`,
      confirmLabel: 'Yes, Approve',
      onConfirm: () => {
        setConfirm(null)
        doCommunityApprove(c)
      },
    })
  }

  async function doCommunityApprove(c: CommunityPostItem) {
    setCommBusyId(c.id)
    try {
      await api(`/community/${c.id}/approve`, { method: 'PATCH' })
      setCommFlash(`✔ Community post "${c.title}" approved`)
      setCommReload((n) => n + 1)
      showUndo({
        message: `✔ Community post "${c.title}" approved`,
        onUndo: () => doUndoCommunity(c.id, `"${c.title}" reset to pending`),
      })
    } catch (e) {
      setCommError((e as Error).message)
    } finally {
      setCommBusyId(null)
    }
  }

  async function doUndoCommunity(id: number, msg: string) {
    setUndo(null)
    try {
      await api(`/community/${id}/reset`, { method: 'PATCH' })
      setCommFlash(`↩ ${msg}`)
      setCommReload((n) => n + 1)
    } catch (e) {
      setCommError((e as Error).message)
    }
  }

  function handleCommunityRejectOpen(c: CommunityPostItem) {
    setCommRejecting(c)
    setCommRejectReason('')
  }

  async function communityReject() {
    if (!commRejecting || !commRejectReason.trim()) return
    const c = commRejecting
    setCommBusyId(c.id)
    try {
      await api(`/community/${c.id}/reject`, { method: 'PATCH', body: { reason: commRejectReason } })
      setCommFlash(`✖ Community post "${c.title}" was rejected`)
      setCommRejecting(null)
      setCommRejectReason('')
      setCommReload((n) => n + 1)
      showUndo({
        message: `✖ Community post "${c.title}" rejected`,
        onUndo: () => doUndoCommunity(c.id, `"${c.title}" reset to pending`),
      })
    } catch (e) {
      setCommError((e as Error).message)
    } finally {
      setCommBusyId(null)
    }
  }

  function handleCommunityDelete(c: CommunityPostItem) {
    askConfirm({
      title: 'Delete community post?',
      message: `"${c.title}" will be permanently removed. This cannot be undone.`,
      confirmLabel: 'Yes, Delete',
      danger: true,
      onConfirm: () => {
        setConfirm(null)
        doCommunityDelete(c)
      },
    })
  }

  async function doCommunityDelete(c: CommunityPostItem) {
    setCommBusyId(c.id)
    try {
      await api(`/community/${c.id}`, { method: 'DELETE' })
      setCommFlash(`🗑 Post "${c.title}" deleted`)
      setCommReload((n) => n + 1)
    } catch (e) {
      setCommError((e as Error).message)
    } finally {
      setCommBusyId(null)
    }
  }

  const statusColor: Record<string, string> = {
    pending:  '#f59e0b',
    approved: '#16a34a',
    rejected: '#dc2626',
  }

  return (
    <div className="page">
      {/* ── Page header ────────────────────────────────── */}
      <div className="page-head">
        <div>
          <h1>{mode === 'community' ? 'Community Approval Queue' : (status === 'pending' ? 'Approval Queue' : 'Properties')}</h1>
          <p className="muted">
            {mode === 'community'
              ? 'Community posts submitted by users. Approve to publish on the community page.'
              : status === 'pending'
              ? 'New and edited listings from the website and app. Approve to make them live instantly.'
              : 'Every property in the system.'}
          </p>
        </div>
      </div>

      {/* ── Mode toggle: Properties / Community ───────── */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        <button
          className={`btn btn-sm ${mode === 'properties' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => update({ mode: 'properties', status: 'pending' })}
        >
          🏠 Properties
        </button>
        <button
          className={`btn btn-sm ${mode === 'community' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => update({ mode: 'community', status: 'pending' })}
          style={mode === 'community' ? {} : { border: '1.5px solid var(--border)' }}
        >
          🤝 Community Posts
        </button>
      </div>

      {/* ── Status tabs ────────────────────────────────── */}
      <div className="tabs">
        {PROP_TABS.map((t) => (
          <button key={t.key} className={status === t.key ? 'active' : ''} onClick={() => update({ status: t.key })}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Toolbar ────────────────────────────────────── */}
      <div className="toolbar">
        <input
          className="toolbar-search"
          placeholder={mode === 'community' ? 'Search title or author' : 'Search title, locality, owner, email or #id'}
          defaultValue={q}
          key={q}
          onKeyDown={(e) => e.key === 'Enter' && update({ q: (e.target as HTMLInputElement).value.trim() })}
        />
        {mode === 'properties' && (
          <select value={source} onChange={(e) => update({ source: e.target.value })} aria-label="Source">
            <option value="">All sources</option>
            <option value="website">Website</option>
            <option value="app">App</option>
          </select>
        )}
      </div>

      {/* ══════════════════════════════════════════════════
          PROPERTIES MODE
          ══════════════════════════════════════════════════ */}
      {mode === 'properties' && (
        <>
          {flash && <div className="alert alert-success" onClick={() => setFlash('')}>{flash}</div>}
          {error && <div className="alert alert-error">{error}</div>}

          {!data ? (
            <div className="page-loading">Loading…</div>
          ) : data.items.length === 0 ? (
            <div className="empty-state">
              {status === 'pending' ? '🎉 The property approval queue is empty.' : 'No properties found.'}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>Price</th>
                    <th>Owner</th>
                    <th>Source</th>
                    <th>{status === 'pending' ? 'Submitted' : 'Updated'}</th>
                    {status === 'all' && <th>Status</th>}
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Link to={`/properties/${p.id}`} className="prop-cell">
                          <div className="thumb">{p.images[0] ? <img src={p.images[0]} alt="" /> : <span>🏠</span>}</div>
                          <div>
                            <strong>{p.title}</strong>
                            <small className="muted">#{p.id} · {headline(p)} · {p.locality}</small>
                          </div>
                        </Link>
                      </td>
                      <td className="nowrap">{formatPrice(p.price, p.listingType)}</td>
                      <td>
                        <div className="stack">
                          <span>{p.owner.name}</span>
                          <small className="muted">{p.owner.email}</small>
                        </div>
                      </td>
                      <td><span className={`source source-${p.source}`}>{p.source === 'app' ? 'App' : 'Website'}</span></td>
                      <td className="nowrap" title={formatDate(p.createdAt)}>{timeAgo(status === 'pending' ? p.createdAt : p.updatedAt)}</td>
                      {status === 'all' && (
                        <td>
                          <StatusBadge status={p.status} />
                          {p.isFeatured && <span className="feat">★</span>}
                        </td>
                      )}
                      <td className="right nowrap">
                        <div className="row-actions">
                          <Link to={`/properties/${p.id}`} className="btn btn-ghost btn-sm">Review</Link>
                          <button className="btn btn-ghost btn-sm" onClick={() => setEditingProp(p)}>✎ Edit</button>
                          {p.status !== 'approved' && (
                            <button className="btn btn-success btn-sm" disabled={busyId === p.id} onClick={() => handleApprove(p)}>Approve</button>
                          )}
                          {p.status !== 'rejected' && (
                            <button className="btn btn-outline-danger btn-sm" onClick={() => handleReject(p)}>Reject</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data && data.pages > 1 && (
            <div className="pagination">
              <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>← Prev</button>
              <span>Page {data.page} of {data.pages} · {data.total} total</span>
              <button className="btn btn-ghost btn-sm" disabled={page >= data.pages} onClick={() => update({ page: String(page + 1) })}>Next →</button>
            </div>
          )}

          {rejecting && <RejectDialog title={rejecting.title} onCancel={() => setRejecting(null)} onConfirm={(r) => reject(rejecting, r)} />}
          {editingProp && (
            <EditPropertyModal
              property={editingProp}
              onClose={() => setEditingProp(null)}
              onSaved={(_updated, message) => {
                setFlash(message)
                setEditingProp(null)
                setReload((n) => n + 1)
              }}
            />
          )}
        </>
      )}

      {/* ══════════════════════════════════════════════════
          COMMUNITY MODE
          ══════════════════════════════════════════════════ */}
      {mode === 'community' && (
        <>
          {commFlash && <div className="alert alert-success" onClick={() => setCommFlash('')}>{commFlash}</div>}
          {commError && <div className="alert alert-error">{commError}</div>}

          {!commData ? (
            <div className="page-loading">Loading…</div>
          ) : commData.items.length === 0 ? (
            <div className="empty-state">
              {status === 'pending' ? '🎉 No community posts waiting for review.' : 'No community posts found.'}
            </div>
          ) : (
            <div className="comm-admin-list">
              {commData.items.map((c) => (
                <div key={c.id} className="comm-admin-card">
                  {c.imageUrl && (
                    <div className="comm-admin-img-wrap">
                      <img src={c.imageUrl} alt={c.title} className="comm-admin-img" />
                    </div>
                  )}
                  <div className="comm-admin-body">
                    <div className="comm-admin-meta">
                      <span className="comm-admin-author">👤 {c.authorName}</span>
                      {c.authorEmail && <span className="comm-admin-email">&lt;{c.authorEmail}&gt;</span>}
                      <span className="comm-admin-date">📅 {new Date(c.createdAt).toLocaleDateString('en-IN')}</span>
                      <span style={{ color: statusColor[c.status] ?? '#888', fontWeight: 700, fontSize: '.78rem' }}>
                        ● {c.status.toUpperCase()}
                      </span>
                    </div>

                    <h3 className="comm-admin-title">{c.title}</h3>
                    <p className="comm-admin-desc">
                      {c.description.length > 220 ? c.description.slice(0, 220) + '…' : c.description}
                    </p>

                    {c.propertyTitle && (
                      <div className="comm-admin-linked">
                        🏠 Linked Property: <strong>{c.propertyTitle}</strong>
                        {c.propertyLocality && ` · ${c.propertyLocality}, ${c.propertyCity}`}
                      </div>
                    )}
                    {c.rejectionReason && (
                      <div className="comm-admin-rejection">❌ Rejection reason: {c.rejectionReason}</div>
                    )}

                    <div className="comm-admin-actions">
                      {c.status !== 'approved' && (
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => handleCommunityApprove(c)}
                          disabled={commBusyId === c.id}
                        >
                          ✓ Approve
                        </button>
                      )}
                      {c.status !== 'rejected' && (
                        <button
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => handleCommunityRejectOpen(c)}
                          disabled={commBusyId === c.id}
                        >
                          ✗ Reject
                        </button>
                      )}
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleCommunityDelete(c)}
                        disabled={commBusyId === c.id}
                      >
                        🗑 Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {commData && commData.pages > 1 && (
            <div className="pagination">
              <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>← Prev</button>
              <span>Page {commData.page} of {commData.pages} · {commData.total} total</span>
              <button className="btn btn-ghost btn-sm" disabled={page >= commData.pages} onClick={() => update({ page: String(page + 1) })}>Next →</button>
            </div>
          )}

          {/* Community Reject Modal */}
          {commRejecting && (
            <div className="modal-backdrop" onClick={() => setCommRejecting(null)}>
              <div className="modal" onClick={(e) => e.stopPropagation()}>
                <h2>Reject Community Post</h2>
                <p className="muted small">"{commRejecting.title}" — the user will see this reason in My Listings.</p>
                <textarea
                  autoFocus
                  rows={4}
                  required
                  minLength={5}
                  maxLength={500}
                  value={commRejectReason}
                  onChange={(e) => setCommRejectReason(e.target.value)}
                  placeholder="Reason for rejection (required)"
                  style={{ width: '100%', margin: '12px 0' }}
                />
                <div className="btn-row end">
                  <button className="btn btn-ghost" onClick={() => setCommRejecting(null)}>No, Cancel</button>
                  <button
                    className="btn btn-danger"
                    disabled={commBusyId === commRejecting.id || commRejectReason.trim().length < 5}
                    onClick={communityReject}
                  >
                    {commBusyId === commRejecting.id ? 'Rejecting…' : 'Yes, Reject'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Shared Confirm Dialog ──────────────────────── */}
      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          cancelLabel="No, Cancel"
          danger={confirm.danger}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}

      {/* ── Shared Undo Toast ──────────────────────────── */}
      {undo && (
        <UndoToast
          message={undo.message}
          onUndo={undo.onUndo}
          onDismiss={() => setUndo(null)}
        />
      )}
    </div>
  )
}

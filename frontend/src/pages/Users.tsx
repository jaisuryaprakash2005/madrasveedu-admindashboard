import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { formatDate } from '../lib/format'
import type { AdminUser, Paged } from '../lib/types'

export default function Users() {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<Paged<AdminUser> | null>(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const qs = new URLSearchParams({ page: String(page) })
    if (q) qs.set('q', q)
    api<Paged<AdminUser>>(`/users?${qs}`).then(setData).catch((e: Error) => setError(e.message))
  }, [q, page, reload])

  async function setStatus(u: AdminUser, status: 'active' | 'blocked') {
    if (status === 'blocked' && !confirm(`Block ${u.name}? They won't be able to log in or post properties.`)) return
    try {
      await api(`/users/${u.id}/status`, { method: 'PATCH', body: { status } })
      setReload((n) => n + 1)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Users</h1>
          <p className="muted">Everyone who signed up on the website or the app.</p>
        </div>
      </div>
      <div className="toolbar">
        <input
          className="toolbar-search"
          placeholder="Search name, email or phone"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setPage(1)
              setQ((e.target as HTMLInputElement).value.trim())
            }
          }}
        />
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      {!data ? (
        <div className="page-loading">Loading…</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>User</th>
                <th>Phone</th>
                <th>Listings</th>
                <th>Joined</th>
                <th>Status</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="user-cell">
                      <span className="avatar">{u.name.charAt(0)}</span>
                      <div className="stack">
                        <strong>{u.name} {u.role === 'admin' && <span className="role-tag">Admin</span>}</strong>
                        <small className="muted">{u.email}</small>
                      </div>
                    </div>
                  </td>
                  <td>{u.phone || '—'}</td>
                  <td>
                    <small>{u.totalListings} total · {u.liveListings ?? 0} live · {u.pendingListings ?? 0} pending</small>
                  </td>
                  <td>{formatDate(u.createdAt)}</td>
                  <td><span className={`status ${u.status === 'active' ? 'status-approved' : 'status-rejected'}`}>{u.status}</span></td>
                  <td className="right">
                    {u.role !== 'admin' &&
                      (u.status === 'active' ? (
                        <button className="btn btn-outline-danger btn-sm" onClick={() => setStatus(u, 'blocked')}>Block</button>
                      ) : (
                        <button className="btn btn-ghost btn-sm" onClick={() => setStatus(u, 'active')}>Unblock</button>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.pages > 1 && (
        <div className="pagination">
          <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
          <span>Page {data.page} of {data.pages}</span>
          <button className="btn btn-ghost btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      )}
    </div>
  )
}

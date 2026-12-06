import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDate } from '../lib/format'
import type { AdminAccount } from '../lib/types'

export default function Admins() {
  const { admin } = useAuth()
  const [items, setItems] = useState<AdminAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: 'admin' as 'admin' | 'super_admin' })
  const [saving, setSaving] = useState(false)

  const load = () => {
    setLoading(true)
    api<{ items: AdminAccount[] }>('/admins')
      .then((r) => setItems(r.items))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  if (admin?.role !== 'super_admin') {
    return (
      <div className="page">
        <div className="alert alert-error">Only Super Admin can access Admin Management.</div>
      </div>
    )
  }

  async function create(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await api('/admins', { method: 'POST', body: form })
      setForm({ name: '', email: '', phone: '', password: '', role: 'admin' })
      load()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function toggleRole(item: AdminAccount) {
    setError('')
    const nextRole = item.role === 'super_admin' ? 'admin' : 'super_admin'
    try {
      await api(`/admins/${item.id}/role`, { method: 'PATCH', body: { role: nextRole } })
      setItems((list) => list.map((x) => (x.id === item.id ? { ...x, role: nextRole } : x)))
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function toggleStatus(item: AdminAccount) {
    setError('')
    const nextStatus = item.status === 'active' ? 'blocked' : 'active'
    try {
      await api(`/admins/${item.id}/status`, { method: 'PATCH', body: { status: nextStatus } })
      setItems((list) => list.map((x) => (x.id === item.id ? { ...x, status: nextStatus } : x)))
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function remove(item: AdminAccount) {
    if (!confirm(`Remove admin "${item.name}"?`)) return
    setError('')
    try {
      await api(`/admins/${item.id}`, { method: 'DELETE' })
      setItems((list) => list.filter((x) => x.id !== item.id))
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Admin Management</h1>
          <p className="muted">
            Super Admin has all rights including publishing properties live. Regular Admins can manage everything except publishing properties live.
          </p>
        </div>
      </div>

      <form className="panel" onSubmit={create} style={{ marginBottom: 16 }}>
        <h2 style={{ marginBottom: 12 }}>Create Admin / Super Admin</h2>
        <div className="facts-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
          <label>
            <span className="muted small">Name *</span>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" />
          </label>
          <label>
            <span className="muted small">Email *</span>
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="admin@madrasveedu.com" />
          </label>
          <label>
            <span className="muted small">Phone</span>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="98400 12345" />
          </label>
          <label>
            <span className="muted small">Password *</span>
            <input required type="password" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Min 6 characters" />
          </label>
          <label>
            <span className="muted small">Role</span>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as 'admin' | 'super_admin' })}>
              <option value="admin">Admin (Review only — cannot publish live)</option>
              <option value="super_admin">Super Admin (All rights + Publish live)</option>
            </select>
          </label>
        </div>
        <div className="btn-row" style={{ marginTop: 12 }}>
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Creating…' : '+ Create Admin'}</button>
        </div>
      </form>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="page-loading">Loading admins…</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Admin</th>
                <th>Role</th>
                <th>Status</th>
                <th>Created</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const isSelf = item.id === admin?.id
                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                      <div className="muted small">{item.email}{item.phone ? ` · ${item.phone}` : ''}</div>
                    </td>
                    <td>
                      <span className={`role-tag ${item.role === 'super_admin' ? 'super' : ''}`}>
                        {item.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                      </span>
                    </td>
                    <td>
                      <span className={`status ${item.status === 'active' ? 'status-approved' : 'status-rejected'}`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="small muted">{formatDate(item.createdAt)}</td>
                    <td className="right">
                      {isSelf ? (
                        <span className="muted small">Current session</span>
                      ) : (
                        <div className="row-actions">
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggleRole(item)}>
                            {item.role === 'super_admin' ? 'Make Admin' : 'Make Super Admin'}
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggleStatus(item)}>
                            {item.status === 'active' ? 'Block' : 'Unblock'}
                          </button>
                          <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => remove(item)}>
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

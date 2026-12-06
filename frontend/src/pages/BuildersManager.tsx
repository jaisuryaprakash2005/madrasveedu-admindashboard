import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'

interface BuilderItem {
  id: number
  name: string
  logo: string
  operatingAreas: string
  totalProjects: number
  ongoingProjects: number
  link: string
  isActive: boolean
}

export default function BuildersManager() {
  const [items, setItems] = useState<BuilderItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    name: '',
    logo: '',
    operatingAreas: '',
    link: '',
  })
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [flash, setFlash] = useState('')

  async function uploadLogoFile(file: File): Promise<string> {
    const fd = new FormData()
    fd.append('logo', file)
    const r = await api<{ url: string }>('/builders/upload-logo', { method: 'POST', body: fd })
    return r.url
  }

  async function onPickNewLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setFlash('')
    setUploading(true)
    try {
      const url = await uploadLogoFile(file)
      setForm((f) => ({ ...f, logo: url }))
      setFlash('Logo uploaded to Cloudinary! Click "+ Add Builder" to save.')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setUploading(false)
    }
  }

  async function onReplaceRowLogo(item: BuilderItem, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setFlash('')
    try {
      const url = await uploadLogoFile(file)
      await api(`/builders/${item.id}`, { method: 'PATCH', body: { logo: url } })
      setItems((list) => list.map((x) => (x.id === item.id ? { ...x, logo: url } : x)))
      setFlash(`Updated ${item.name} logo in Cloudinary!`)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const load = () => {
    setLoading(true)
    api<{ items: BuilderItem[] }>('/builders')
      .then((r) => setItems(r.items))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  async function add(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await api('/builders', {
        method: 'POST',
        body: form,
      })
      setForm({ name: '', logo: '', operatingAreas: '', link: '' })
      load()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function toggle(item: BuilderItem) {
    await api(`/builders/${item.id}/status`, { method: 'PATCH', body: { isActive: !item.isActive } })
    setItems((list) => list.map((x) => (x.id === item.id ? { ...x, isActive: !x.isActive } : x)))
  }

  async function remove(item: BuilderItem) {
    if (!confirm(`Delete builder "${item.name}"?`)) return
    await api(`/builders/${item.id}`, { method: 'DELETE' })
    setItems((list) => list.filter((x) => x.id !== item.id))
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Builders &amp; Developers</h1>
          <p className="muted">Builders added here appear in the Top Builders horizontal section on the public website. Project counts are calculated automatically from live properties matching the Builder Name.</p>
        </div>
      </div>

      <form className="panel" onSubmit={add} style={{ marginBottom: 16 }}>
        <h2 style={{ marginBottom: 12 }}>Add Top Builder</h2>
        <div className="facts-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
          <label>
            <span className="muted small">Builder Name *</span>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Casagrand" />
          </label>
          <div>
            <span className="muted small">Logo Image URL or Upload</span>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input value={form.logo} onChange={(e) => setForm({ ...form, logo: e.target.value })} placeholder="https://... or upload" style={{ flex: 1 }} />
              <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                {uploading ? 'Uploading…' : 'Upload'}
                <input type="file" accept="image/*" hidden onChange={onPickNewLogo} />
              </label>
            </div>
            {form.logo && !form.logo.includes('/imgres') && (
              <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                <img src={form.logo} alt="Preview" style={{ width: 32, height: 32, objectFit: 'contain', borderRadius: 6, border: '1px solid var(--border)', background: '#fff' }} />
                <span className="muted small">Preview ready</span>
              </div>
            )}
            {form.logo.includes('google.') && form.logo.includes('/imgres') && (
              <span className="muted small" style={{ color: '#b45309' }}>Google search link detected — upload an image or paste a direct image URL.</span>
            )}
          </div>
          <label>
            <span className="muted small">Operating Areas</span>
            <input value={form.operatingAreas} onChange={(e) => setForm({ ...form, operatingAreas: e.target.value })} placeholder="OMR, Adyar, Velachery" />
          </label>
          <label>
            <span className="muted small">Search / Link Path</span>
            <input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="/properties?q=Casagrand" />
          </label>
        </div>
        <div className="btn-row" style={{ marginTop: 12 }}>
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Adding…' : '+ Add Builder'}</button>
        </div>
      </form>

      {flash && <div className="alert alert-success">{flash}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="page-loading">Loading builders…</div>
      ) : items.length === 0 ? (
        <div className="empty-state">No builders added yet. Add your first builder above to show it on the website.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Builder</th>
                <th>Areas</th>
                <th>Projects</th>
                <th>Status</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((b) => (
                <tr key={b.id}>
                  <td>
                    <div className="user-cell">
                      {b.logo ? <img src={b.logo} alt="" style={{ width: 40, height: 40, objectFit: 'contain', borderRadius: 6, background: '#fff' }} /> : null}
                      <div>
                        <strong>{b.name}</strong>
                        {b.link && <div className="muted small">{b.link}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="muted">{b.operatingAreas || '—'}</td>
                  <td>{b.totalProjects} total · {b.ongoingProjects} ongoing</td>
                  <td>
                    <span className={`status ${b.isActive ? 'status-approved' : 'status-rejected'}`}>
                      {b.isActive ? 'Active' : 'Paused'}
                    </span>
                  </td>
                  <td className="right">
                    <div className="row-actions">
                      <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                        Change Logo
                        <input type="file" accept="image/*" hidden onChange={(e) => onReplaceRowLogo(b, e)} />
                      </label>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggle(b)}>
                        {b.isActive ? 'Pause' : 'Activate'}
                      </button>
                      <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => remove(b)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

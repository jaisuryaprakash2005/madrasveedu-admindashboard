import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'

interface YoutubeItem {
  id: number
  title: string
  youtubeUrl: string
  description: string
  category: string
  isActive: boolean
}

export default function YoutubeManager() {
  const [items, setItems] = useState<YoutubeItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    title: '',
    youtubeUrl: '',
    category: 'Virtual Tours',
    description: '',
  })
  const [saving, setSaving] = useState(false)

  const load = () => {
    setLoading(true)
    api<{ items: YoutubeItem[] }>('/youtube-links')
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
      await api('/youtube-links', { method: 'POST', body: form })
      setForm({ title: '', youtubeUrl: '', category: 'Virtual Tours', description: '' })
      load()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function toggle(item: YoutubeItem) {
    await api(`/youtube-links/${item.id}/status`, { method: 'PATCH', body: { isActive: !item.isActive } })
    setItems((list) => list.map((x) => (x.id === item.id ? { ...x, isActive: !x.isActive } : x)))
  }

  async function remove(item: YoutubeItem) {
    if (!confirm(`Delete video "${item.title}"?`)) return
    await api(`/youtube-links/${item.id}`, { method: 'DELETE' })
    setItems((list) => list.filter((x) => x.id !== item.id))
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>YouTube Links</h1>
          <p className="muted">Videos added here appear in the YouTube Video Showcase section on the public website.</p>
        </div>
      </div>

      <form className="panel" onSubmit={add} style={{ marginBottom: 16 }}>
        <h2 style={{ marginBottom: 12 }}>Add YouTube Video</h2>
        <div className="facts-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          <label>
            <span className="muted small">Video Title *</span>
            <input required minLength={3} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Touring Seaside Villas in ECR" />
          </label>
          <label>
            <span className="muted small">YouTube URL *</span>
            <input required value={form.youtubeUrl} onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=..." />
          </label>
          <label>
            <span className="muted small">Category</span>
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Virtual Tours / Walkthrough" />
          </label>
        </div>
        <label style={{ display: 'block', marginTop: 10 }}>
          <span className="muted small">Description</span>
          <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Short summary shown on the video card..." />
        </label>
        <div className="btn-row" style={{ marginTop: 12 }}>
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Adding…' : '+ Add Video'}</button>
        </div>
      </form>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="page-loading">Loading videos…</div>
      ) : items.length === 0 ? (
        <div className="empty-state">No YouTube videos added yet. Add a video above to show it on the website.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>URL</th>
                <th>Status</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((v) => (
                <tr key={v.id}>
                  <td>
                    <strong>{v.title}</strong>
                    {v.description && <div className="muted small">{v.description}</div>}
                  </td>
                  <td><span className="chip static">{v.category}</span></td>
                  <td className="small"><a href={v.youtubeUrl} target="_blank" rel="noreferrer">{v.youtubeUrl}</a></td>
                  <td>
                    <span className={`status ${v.isActive ? 'status-approved' : 'status-rejected'}`}>
                      {v.isActive ? 'Active' : 'Paused'}
                    </span>
                  </td>
                  <td className="right">
                    <div className="row-actions">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggle(v)}>
                        {v.isActive ? 'Pause' : 'Activate'}
                      </button>
                      <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => remove(v)}>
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

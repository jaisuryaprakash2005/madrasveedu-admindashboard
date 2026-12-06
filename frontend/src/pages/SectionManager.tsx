import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'

interface SectionItem {
  id: string
  title: string
  subtitle: string
  link: string
  active: boolean
}

interface SectionConfig {
  key: string
  heading: string
  description: string
  titleLabel: string
  subtitleLabel: string
  linkLabel: string
  defaults: SectionItem[]
}

export const SECTION_CONFIGS: Record<string, SectionConfig> = {
  ads: {
    key: 'ads',
    heading: 'Ads Management',
    description: 'Manage promotional banners and featured ad placements across the website and mobile app.',
    titleLabel: 'Campaign / Banner Title',
    subtitleLabel: 'Placement / Target Locality',
    linkLabel: 'Destination URL or Property Path',
    defaults: [
      { id: 'ad-1', title: 'OMR Luxury Flats Festival', subtitle: 'Home Hero Banner · OMR', link: '/properties?locality=OMR', active: true },
      { id: 'ad-2', title: 'Zero Brokerage Owner Homes', subtitle: 'Search Top Strip · Chennai', link: '/properties?listingType=sale', active: true },
    ],
  },
  builders: {
    key: 'builders',
    heading: 'Builders & Developers',
    description: 'Manage verified Chennai builders and developer profiles displayed in listings.',
    titleLabel: 'Builder / Developer Name',
    subtitleLabel: 'Primary Operating Areas',
    linkLabel: 'Website / Portfolio URL',
    defaults: [
      { id: 'b-1', title: 'Casagrand Builder', subtitle: 'OMR, Medavakkam, Pallikaranai', link: '/properties?q=Casagrand', active: true },
      { id: 'b-2', title: 'Appaswamy Real Estates', subtitle: 'Adyar, Mylapore, Alwarpet', link: '/properties?q=Appaswamy', active: true },
      { id: 'b-3', title: 'TVS Emerald', subtitle: 'Tambaram, Kovilambakkam', link: '/properties?q=TVS', active: true },
    ],
  },
  careers: {
    key: 'careers',
    heading: 'Careers in Website',
    description: 'Manage open job roles and hiring listings shown on the MadrasVeedu careers section.',
    titleLabel: 'Role Title',
    subtitleLabel: 'Department & Location',
    linkLabel: 'Application Email / Link',
    defaults: [
      { id: 'c-1', title: 'Field Verification Executive', subtitle: 'Operations · Chennai', link: 'mailto:careers@madrasveedu.com', active: true },
      { id: 'c-2', title: 'Real Estate Relationship Manager', subtitle: 'Sales · Anna Nagar', link: 'mailto:careers@madrasveedu.com', active: true },
    ],
  },
  youtube: {
    key: 'youtube',
    heading: 'YouTube Links',
    description: 'Curate property walkthroughs, locality tours, and Chennai market update videos.',
    titleLabel: 'Video Title',
    subtitleLabel: 'Category (e.g. Walkthrough, Market Trends)',
    linkLabel: 'YouTube Watch URL',
    defaults: [
      { id: 'yt-1', title: 'ECR Beachfront Villas Walkthrough', subtitle: 'Virtual Tours', link: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', active: true },
      { id: 'yt-2', title: 'Chennai Metro Phase 2 Property Impact', subtitle: 'Market Trends', link: 'https://www.youtube.com/watch?v=ScMzIvxBSi4', active: true },
    ],
  },
  blogs: {
    key: 'blogs',
    heading: 'Blogs & Articles',
    description: 'Publish real estate news, homebuyer articles, and Chennai locality insights.',
    titleLabel: 'Article Title',
    subtitleLabel: 'Category & Author',
    linkLabel: 'Article Slug / URL',
    defaults: [
      { id: 'bl-1', title: 'Top 5 Residential Localities in Chennai 2026', subtitle: 'Market Guide · MadrasVeedu Editorial', link: '/properties', active: true },
      { id: 'bl-2', title: 'CMDA vs DTCP Approval Checklist for Plot Buyers', subtitle: 'Legal Guide · MadrasVeedu Legal', link: '/properties?propertyType=plot', active: true },
    ],
  },
  guide: {
    key: 'guide',
    heading: 'MadrasVeedu Guide',
    description: 'Manage homebuyer checklists, RERA verification guides, and step-by-step buying resources.',
    titleLabel: 'Guide Title',
    subtitleLabel: 'Topic / Summary',
    linkLabel: 'Resource Link / PDF',
    defaults: [
      { id: 'g-1', title: 'Homebuyer Legal Due Diligence Checklist', subtitle: 'EC, Patta, Chitta & TNRERA verification steps', link: '/properties', active: true },
      { id: 'g-2', title: 'First-Time Home Loan & Stamp Duty Guide (TN)', subtitle: 'Registration charges & EMI planning in Tamil Nadu', link: '/properties?listingType=sale', active: true },
    ],
  },
}

export default function SectionManager({ sectionKey }: { sectionKey: keyof typeof SECTION_CONFIGS }) {
  const cfg = SECTION_CONFIGS[sectionKey]
  const storageKey = `mv_admin_${cfg.key}`

  const [items, setItems] = useState<SectionItem[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return saved ? (JSON.parse(saved) as SectionItem[]) : cfg.defaults
    } catch {
      return cfg.defaults
    }
  })

  useEffect(() => {
    let active = true
    api<{ items: (SectionItem & { isActive?: boolean })[] }>(`/content/${cfg.key}`)
      .then((res) => {
        if (active && res.items && res.items.length > 0) {
          setItems(res.items.map((x) => ({ ...x, active: x.isActive ?? x.active ?? true })))
        } else if (active) {
          try {
            const saved = localStorage.getItem(storageKey)
            setItems(saved ? (JSON.parse(saved) as SectionItem[]) : cfg.defaults)
          } catch {
            setItems(cfg.defaults)
          }
        }
      })
      .catch(() => {
        try {
          const saved = localStorage.getItem(storageKey)
          if (active) setItems(saved ? (JSON.parse(saved) as SectionItem[]) : cfg.defaults)
        } catch {
          if (active) setItems(cfg.defaults)
        }
      })
    return () => {
      active = false
    }
  }, [cfg.key, storageKey, cfg.defaults])

  const [title, setTitle] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [link, setLink] = useState('')

  function persist(next: SectionItem[]) {
    setItems(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {}
  }

  async function addItem(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    const newItem: SectionItem = {
      id: `${cfg.key}-${Date.now()}`,
      title: title.trim(),
      subtitle: subtitle.trim(),
      link: link.trim(),
      active: true,
    }

    try {
      const res = await api<{ item: SectionItem & { isActive?: boolean } }>(`/content/${cfg.key}`, {
        method: 'POST',
        body: newItem,
      })
      const created = res.item ? { ...res.item, active: res.item.isActive ?? res.item.active ?? true } : newItem
      persist([created, ...items])
    } catch {
      persist([newItem, ...items])
    }
    setTitle('')
    setSubtitle('')
    setLink('')
  }

  async function toggleStatus(item: SectionItem) {
    const nextStatus = !item.active
    try {
      await api(`/content/${cfg.key}/${item.id}/status`, {
        method: 'PATCH',
        body: { isActive: nextStatus },
      })
    } catch {}
    persist(items.map((x) => (x.id === item.id ? { ...x, active: nextStatus } : x)))
  }

  async function deleteItem(id: string) {
    try {
      await api(`/content/${cfg.key}/${id}`, { method: 'DELETE' })
    } catch {}
    persist(items.filter((x) => x.id !== id))
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{cfg.heading}</h1>
          <p className="muted">{cfg.description}</p>
        </div>
      </div>

      <form className="panel" onSubmit={addItem} style={{ marginBottom: 16 }}>
        <h2 style={{ marginBottom: 12 }}>Add New Entry</h2>
        <div className="facts-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          <label>
            <span className="muted small">{cfg.titleLabel} *</span>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            <span className="muted small">{cfg.subtitleLabel}</span>
            <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} />
          </label>
          <label>
            <span className="muted small">{cfg.linkLabel}</span>
            <input value={link} onChange={(e) => setLink(e.target.value)} />
          </label>
        </div>
        <div className="btn-row" style={{ marginTop: 12 }}>
          <button className="btn btn-primary">+ Add</button>
        </div>
      </form>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Details</th>
              <th>Link</th>
              <th>Status</th>
              <th className="right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td><strong>{item.title}</strong></td>
                <td className="muted">{item.subtitle || '—'}</td>
                <td className="small">{item.link || '—'}</td>
                <td>
                  <span className={`status ${item.active ? 'status-approved' : 'status-rejected'}`}>
                    {item.active ? 'Active' : 'Paused'}
                  </span>
                </td>
                <td className="right">
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => toggleStatus(item)}
                    >
                      {item.active ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm"
                      onClick={() => deleteItem(item.id)}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

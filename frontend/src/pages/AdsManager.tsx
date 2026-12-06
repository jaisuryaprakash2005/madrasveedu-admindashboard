import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api } from '../lib/api'

/* ─── Types ─────────────────────────────────────────────── */
interface AdItem {
  id: string
  title: string
  subtitle: string
  imageUrl?: string
  link: string
  active: boolean
  sortOrder?: number
}

interface PropertyOption {
  id: number
  title: string
  locality: string
  price: number
  propertyType: string
  bhk?: number | null
  areaSqft?: number | null
}

type TabKey = 'top_banners' | 'ads'

/* ─── Shared helper: format price ───────────────────────── */
function fmtPrice(n: number): string {
  if (!n) return ''
  if (n >= 10_000_000) return `${(n / 10_000_000).toFixed(1)}Cr`
  if (n >= 100_000)    return `${(n / 100_000).toFixed(1)}L`
  return `₹${n.toLocaleString()}`
}

/* ─── Property Picker (for Ads column only) ─────────────── */
function PropertyPicker({
  value,
  onChange,
}: {
  value: string
  onChange: (link: string, prop: PropertyOption | null) => void
}) {
  const [query, setQuery]       = useState('')
  const [props, setProps]       = useState<PropertyOption[]>([])
  const [open, setOpen]         = useState(false)
  const [loading, setLoading]   = useState(false)
  const ref                     = useRef<HTMLDivElement>(null)

  /* Close on outside click */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  /* Search properties from admin backend */
  useEffect(() => {
    if (!open) return
    setLoading(true)
    const q = query.trim() ? `&q=${encodeURIComponent(query)}` : ''
    api<{ items: PropertyOption[] }>(`/properties?status=approved&limit=30${q}`)
      .then((r) => setProps(r.items ?? []))
      .catch(() => setProps([]))
      .finally(() => setLoading(false))
  }, [open, query])

  const selectedLabel = value ? value.replace('/property/', 'Property #') : ''

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <div
        style={{
          display: 'flex',
          gap: '8px',
          alignItems: 'center',
          border: '1.5px solid var(--border)',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--white)',
          padding: '8px 12px',
          cursor: 'pointer',
        }}
        onClick={() => setOpen((v) => !v)}
      >
        <span style={{ flex: 1, fontSize: '.87rem', color: value ? 'var(--ink)' : 'var(--muted)' }}>
          {value ? `🔗 ${selectedLabel}` : 'Search & pick a property…'}
        </span>
        {value && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onChange('', null) }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', fontSize: '1rem', lineHeight: 1 }}
            title="Clear"
          >×</button>
        )}
        <span style={{ color: 'var(--muted)', fontSize: '.8rem' }}>{open ? '▲' : '▼'}</span>
      </div>

      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0, zIndex: 999,
          background: 'var(--white)', border: '1.5px solid var(--border)',
          borderRadius: 'var(--radius-sm)', boxShadow: '0 12px 32px rgba(0,0,0,.14)',
          maxHeight: '300px', overflow: 'hidden', display: 'flex', flexDirection: 'column',
        }}>
          <div style={{ padding: '10px', borderBottom: '1px solid var(--border)' }}>
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type to search by title or locality…"
              style={{ width: '100%', margin: 0 }}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {loading ? (
              <div style={{ padding: '16px', textAlign: 'center', color: 'var(--muted)', fontSize: '.85rem' }}>Searching…</div>
            ) : props.length === 0 ? (
              <div style={{ padding: '16px', textAlign: 'center', color: 'var(--muted)', fontSize: '.85rem' }}>No approved properties found</div>
            ) : (
              props.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onChange(`/property/${p.id}`, p)
                    setOpen(false)
                    setQuery('')
                  }}
                  style={{
                    width: '100%', background: 'none', border: 'none', textAlign: 'left',
                    padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--border)',
                    display: 'flex', flexDirection: 'column', gap: '2px',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--pink-50)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
                >
                  <span style={{ fontSize: '.87rem', fontWeight: 600, color: 'var(--ink)' }}>{p.title}</span>
                  <span style={{ fontSize: '.75rem', color: 'var(--muted)' }}>
                    {p.locality} · {p.propertyType} · {fmtPrice(p.price)}
                    {p.bhk ? ` · ${p.bhk} BHK` : ''}
                    {p.areaSqft ? ` · ${p.areaSqft} sq.ft` : ''}
                  </span>
                  <span style={{ fontSize: '.72rem', color: 'var(--red)' }}>/property/{p.id}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/* ─── Single Panel (Banners or Ads) ─────────────────────── */
function AdPanel({ sectionKey }: { sectionKey: TabKey }) {
  const isBanner = sectionKey === 'top_banners'

  const [items, setItems]           = useState<AdItem[]>([])
  const [loading, setLoading]       = useState(true)
  const [itemTitle, setItemTitle]   = useState('')
  const [itemSubtitle, setItemSub]  = useState('')
  const [itemImageUrl, setItemImg]  = useState('')
  const [itemLink, setItemLink]     = useState('')
  const [subAutoFilled, setSubAuto] = useState(false)   // track if sub was auto-filled
  const [saving, setSaving]         = useState(false)
  const [flash, setFlash]           = useState('')

  const defaultImage = isBanner
    ? 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?w=1920&auto=format&fit=crop&q=85'
    : 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&q=80'

  const load = () => {
    setLoading(true)
    api<{ items: (AdItem & { isActive?: boolean })[] }>(`/content/${sectionKey}`)
      .then((res) => {
        if (res.items) {
          setItems(res.items.map((x) => ({ ...x, active: x.isActive ?? x.active ?? true, imageUrl: x.imageUrl || '' })))
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [sectionKey])

  /* Called by PropertyPicker when a property is selected */
  function handlePropertyPick(link: string, prop: PropertyOption | null) {
    setItemLink(link)
    if (!prop) {
      // cleared — only clear subtitle if it was auto-filled
      if (subAutoFilled) { setItemSub(''); setSubAuto(false) }
      return
    }
    // Auto-fill subtitle from property fields
    const parts: string[] = []
    if (prop.price)    parts.push(fmtPrice(prop.price))
    if (prop.bhk)      parts.push(`${prop.bhk} BHK`)
    if (prop.areaSqft) parts.push(`${prop.areaSqft.toLocaleString()} sq.ft`)
    if (prop.locality) parts.push(prop.locality)
    const generated = parts.join(' | ')
    setItemSub(generated)
    setSubAuto(true)
    // Auto-fill project title if empty
    if (!itemTitle.trim()) setItemTitle(prop.title)
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    if (!itemTitle.trim()) return
    setSaving(true)
    setFlash('')
    const newItem = {
      id: `${sectionKey}-${Date.now()}`,
      title: itemTitle.trim(),
      subtitle: itemSubtitle.trim(),
      imageUrl: itemImageUrl.trim() || defaultImage,
      link: itemLink.trim() || '/properties',
      isActive: true,
    }
    try {
      await api(`/content/${sectionKey}`, { method: 'POST', body: newItem })
      setItemTitle(''); setItemSub(''); setItemImg(''); setItemLink(''); setSubAuto(false)
      setFlash('✅ Added successfully!')
      load()
    } catch {
      setItems((prev) => [{ ...newItem, active: true }, ...prev])
    } finally {
      setSaving(false)
      setTimeout(() => setFlash(''), 3000)
    }
  }

  async function handleToggle(item: AdItem) {
    const next = !item.active
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, active: next } : x)))
    try {
      await api(`/content/${sectionKey}/${item.id}/status`, { method: 'PATCH', body: { isActive: next } })
    } catch { load() }
  }

  async function handleDelete(item: AdItem) {
    if (!window.confirm(`Delete "${item.title}"?`)) return
    setItems((prev) => prev.filter((x) => x.id !== item.id))
    try { await api(`/content/${sectionKey}/${item.id}`, { method: 'DELETE' }) }
    catch { load() }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

      {/* Placement info */}
      <div style={{
        fontSize: '.78rem', background: 'var(--pink-50)',
        border: '1px dashed var(--pink-300)', padding: '8px 14px',
        borderRadius: '8px', color: 'var(--ink-2)',
      }}>
        {isBanner
          ? '📍 Displays as the hero background behind the search bar on Website & App'
          : '📍 Displays as cinematic cards in the "Exclusive Deals" section under Popular Localities'}
      </div>

      {/* Add form */}
      <form
        onSubmit={handleAdd}
        style={{
          background: 'var(--pink-50)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius)', padding: '20px',
          display: 'flex', flexDirection: 'column', gap: '14px',
        }}
      >
        <strong style={{ fontSize: '.95rem', color: 'var(--ink)' }}>
          + Add New {isBanner ? 'Banner' : 'Sponsored Ad'}
        </strong>

        {/* 1. Title */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>{isBanner ? 'Banner Headline' : 'Project / Builder Name'} *</label>
          <input
            required
            value={itemTitle}
            onChange={(e) => setItemTitle(e.target.value)}
            placeholder={isBanner ? 'e.g. Find your veedu in Chennai' : 'e.g. Casagrand Luxe OMR'}
          />
          {!isBanner && (
            <small style={{ color: 'var(--muted)', fontSize: '.73rem', marginTop: '4px', display: 'block' }}>
              💡 Auto-filled when you pick a property below
            </small>
          )}
        </div>

        {/* 2. Image URL */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>{isBanner ? 'Banner Image URL' : 'Property Photo URL'}</label>
          <input
            value={itemImageUrl}
            onChange={(e) => setItemImg(e.target.value)}
            placeholder={defaultImage}
          />
          {itemImageUrl.trim() && (
            <div style={{ marginTop: '8px', height: '100px', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border)' }}>
              <img
                src={itemImageUrl}
                alt="Preview"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={(e) => ((e.target as HTMLElement).style.display = 'none')}
              />
            </div>
          )}
        </div>

        {/* 3. Link — property picker for ads, free text for banners */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>{isBanner ? 'Target Link (optional)' : 'Link to Property'}</label>
          {!isBanner ? (
            <>
              <PropertyPicker value={itemLink} onChange={handlePropertyPick} />
              {!itemLink && (
                <>
                  <small style={{ color: 'var(--muted)', fontSize: '.73rem', marginTop: '4px', display: 'block' }}>
                    Pick a property above to auto-fill details, or enter a custom URL:
                  </small>
                  <input
                    value={itemLink}
                    onChange={(e) => setItemLink(e.target.value)}
                    placeholder="e.g. /properties?locality=OMR"
                    style={{ marginTop: '8px' }}
                  />
                </>
              )}
            </>
          ) : (
            <input
              value={itemLink}
              onChange={(e) => setItemLink(e.target.value)}
              placeholder="e.g. /properties?city=Chennai (leave blank for homepage)"
            />
          )}
        </div>

        {/* 4. Subtitle — BELOW link; auto-filled from property, always editable */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {isBanner ? 'Tagline / Subtitle' : 'Price | BHK | sqft | Location'}
            {!isBanner && subAutoFilled && (
              <span style={{
                fontSize: '.68rem', fontWeight: 700, letterSpacing: '.04em',
                background: '#dcfce7', color: '#16a34a',
                padding: '2px 8px', borderRadius: '999px',
              }}>
                ✦ Auto-filled
              </span>
            )}
          </label>
          <input
            value={itemSubtitle}
            onChange={(e) => { setItemSub(e.target.value); setSubAuto(false) }}
            placeholder={
              isBanner
                ? 'e.g. Every listing verified by MadrasVeedu'
                : 'e.g. 62.9L – 2.2Cr | 1,2,3 BHK | 999 sq.ft | OMR, Chennai'
            }
            style={subAutoFilled && !isBanner ? { borderColor: '#16a34a', background: '#f0fdf4' } : {}}
          />
          {!isBanner && (
            <small style={{ color: 'var(--muted)', fontSize: '.73rem', marginTop: '4px', display: 'block' }}>
              Shown on the ad card as: Price · BHK · sqft · Location. Separate with <code>|</code>
            </small>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={saving}
            style={{ alignSelf: 'flex-start' }}
          >
            {saving ? 'Saving…' : `+ Add ${isBanner ? 'Banner' : 'Sponsored Ad'}`}
          </button>
          {flash && <span style={{ fontSize: '.82rem', color: '#16a34a', fontWeight: 600 }}>{flash}</span>}
        </div>
      </form>

      {/* Live entries list */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <strong style={{ fontSize: '.9rem' }}>Live Entries ({items.length})</strong>
          <span style={{ fontSize: '.75rem', color: 'var(--muted)' }}>Active items appear on web &amp; app immediately</span>
        </div>

        {loading ? (
          <div className="page-loading" style={{ padding: '24px 0' }}>Loading…</div>
        ) : items.length === 0 ? (
          <div className="empty-state" style={{ padding: '24px 12px' }}>
            <p>No entries yet — add the first one above!</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {items.map((it) => (
              <div
                key={it.id}
                style={{
                  background: 'var(--white)', border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)', padding: '12px 14px',
                  display: 'flex', gap: '14px', alignItems: 'center',
                  opacity: it.active ? 1 : 0.5, transition: 'opacity .2s',
                }}
              >
                {/* Thumbnail */}
                <div style={{
                  width: '90px', height: '60px', borderRadius: '8px',
                  overflow: 'hidden', background: 'var(--pink-100)', flexShrink: 0,
                }}>
                  {it.imageUrl
                    ? <img src={it.imageUrl} alt={it.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', fontSize: '1.3rem' }}>🖼️</div>
                  }
                </div>

                {/* Details */}
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <strong style={{ fontSize: '.9rem', color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {it.title}
                  </strong>
                  {it.subtitle && (
                    <small style={{ color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {it.subtitle}
                    </small>
                  )}
                  {it.link && (
                    <small style={{ color: 'var(--red)', fontSize: '.72rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      🔗 {it.link}
                    </small>
                  )}
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${it.active ? 'btn-success' : 'btn-ghost'}`}
                    onClick={() => handleToggle(it)}
                    style={{ fontSize: '.72rem', padding: '3px 10px' }}
                    title={it.active ? 'Click to deactivate' : 'Click to activate'}
                  >
                    {it.active ? '● Active' : '○ Inactive'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    onClick={() => handleDelete(it)}
                    style={{ fontSize: '.72rem', padding: '3px 9px' }}
                    title="Delete"
                  >✕</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/* ─── Main Page ─────────────────────────────────────────── */
const TABS: { key: TabKey; label: string; icon: string; badge: string; badgeColor: string }[] = [
  {
    key: 'top_banners',
    label: 'Top Banners',
    icon: '🖼️',
    badge: 'Hero Background',
    badgeColor: '#fce7f3',
  },
  {
    key: 'ads',
    label: 'Exclusive Deals / Ads',
    icon: '🏆',
    badge: 'Exclusive Deals Section',
    badgeColor: '#fff7ed',
  },
]

export default function AdsManager() {
  const [activeTab, setActiveTab] = useState<TabKey>('top_banners')
  const active = TABS.find((t) => t.key === activeTab)!

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Ads &amp; Banner Management</h1>
          <p className="muted">
            Manage hero banners and sponsored property ads. Click a tab heading below to switch sections.
          </p>
        </div>
      </div>

      {/* ── Tab headings (clickable, full-width) ── */}
      <div className="ads-tab-grid">
        {TABS.map((tab) => {
          const isActive = tab.key === activeTab
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '6px',
                padding: '18px 22px',
                background: isActive ? 'var(--red)' : 'var(--white)',
                border: `2px solid ${isActive ? 'var(--red)' : 'var(--border)'}`,
                borderRadius: 'var(--radius)',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'all .18s',
                boxShadow: isActive ? '0 4px 20px rgba(181,18,27,.2)' : 'var(--shadow)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.4rem' }}>{tab.icon}</span>
                <strong
                  style={{
                    fontSize: '1.05rem',
                    color: isActive ? '#fff' : 'var(--ink)',
                    fontWeight: 700,
                  }}
                >
                  {tab.label}
                </strong>
              </div>
              <span
                style={{
                  fontSize: '.72rem',
                  fontWeight: 700,
                  letterSpacing: '.05em',
                  textTransform: 'uppercase',
                  background: isActive ? 'rgba(255,255,255,.2)' : tab.badgeColor,
                  color: isActive ? '#fff' : 'var(--red)',
                  padding: '3px 10px',
                  borderRadius: '999px',
                }}
              >
                {tab.badge}
              </span>
              {isActive && (
                <small style={{ color: 'rgba(255,255,255,.8)', fontSize: '.75rem', marginTop: '2px' }}>
                  Currently editing ↓
                </small>
              )}
            </button>
          )
        })}
      </div>

      {/* ── Active panel ── */}
      <div className="panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px', borderBottom: '1px solid var(--border)', paddingBottom: '14px' }}>
          <span style={{ fontSize: '1.6rem' }}>{active.icon}</span>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>{active.label}</h2>
            <p style={{ margin: 0, fontSize: '.82rem', color: 'var(--muted)' }}>
              {active.key === 'top_banners'
                ? 'Hero background images shown behind the search bar on website and app'
                : 'Sponsored property cards shown in "Exclusive Deals & Sponsored Properties" section'}
            </p>
          </div>
        </div>

        <AdPanel key={activeTab} sectionKey={activeTab} />
      </div>
    </div>
  )
}

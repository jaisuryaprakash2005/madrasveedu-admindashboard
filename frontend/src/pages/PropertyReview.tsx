import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PropertyMapPreview from '../components/PropertyMapPreview'
import EditPropertyModal from '../components/EditPropertyModal'
import RejectDialog from '../components/RejectDialog'
import StatusBadge from '../components/StatusBadge'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { FURNISHING_LABEL, POSTED_BY_LABEL, PROPERTY_TYPE_LABEL, formatDate, formatPrice, headline, pricePerSqft } from '../lib/format'
import type { AdminProperty } from '../lib/types'

export default function PropertyReview() {
  const { id } = useParams()
  const { admin } = useAuth()
  const navigate = useNavigate()
  const [p, setP] = useState<AdminProperty | null>(null)
  const [error, setError] = useState('')
  const [flash, setFlash] = useState('')
  const [active, setActive] = useState(0)
  const [rejecting, setRejecting] = useState(false)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setP(null)
    api<{ property: AdminProperty }>(`/properties/${id}`).then((r) => setP(r.property)).catch((e: Error) => setError(e.message))
  }, [id])

  async function act(path: string, body?: unknown, message?: string) {
    setBusy(true)
    setError('')
    try {
      const r = await api<{ property: AdminProperty; message?: string }>(`/properties/${id}/${path}`, { method: 'PATCH', body })
      setP((old) => ({ ...r.property, enquiries: old?.enquiries }))
      setFlash(message ?? r.message ?? 'Saved')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!p || !confirm(`Permanently delete #${p.id} “${p.title}” and its photos? This cannot be undone.`)) return
    try {
      await api(`/properties/${p.id}`, { method: 'DELETE' })
      navigate('/properties?status=all', { replace: true })
    } catch (e) {
      setError((e as Error).message)
    }
  }

  if (error && !p) return <div className="page"><div className="alert alert-error">{error}</div><Link to="/properties">← Back</Link></div>
  if (!p) return <div className="page-loading">Loading…</div>

  const ex = (p.extraDetails ?? {}) as Record<string, unknown>
  const unitConfigs = Array.isArray(ex.unitConfigurations) ? (ex.unitConfigurations as Record<string, string>[]) : []
  const perSqft = pricePerSqft(p)
  const facts: [string, string][] = [
    ['Listing', p.listingType === 'rent' ? 'For Rent' : 'For Sale'],
    ['Type', PROPERTY_TYPE_LABEL[p.propertyType] ?? p.propertyType],
    ['Area', `${p.areaSqft.toLocaleString('en-IN')} sq.ft`],
    ['Bedrooms', p.bhk ? `${p.bhk} BHK` : '—'],
    ['Bathrooms', p.bathrooms ? String(p.bathrooms) : '—'],
    ['Furnishing', FURNISHING_LABEL[p.furnishing] ?? p.furnishing],
    ['Posted by', POSTED_BY_LABEL[p.postedBy] ?? p.postedBy],
    ['Source', p.source === 'app' ? 'Mobile App' : 'Website'],
    ...(ex.buildingType ? ([['Building Type', String(ex.buildingType)]] as [string, string][]) : []),
    ...(ex.builderName ? ([['Builder', String(ex.builderName)]] as [string, string][]) : []),
    ...(ex.propertyStatus ? ([['Status', String(ex.propertyStatus)]] as [string, string][]) : []),
    ...(ex.balconies ? ([['Balconies', String(ex.balconies)]] as [string, string][]) : []),
    ...(ex.doorFacing ? ([['Door Facing', String(ex.doorFacing)]] as [string, string][]) : []),
    ...(ex.roadFacing ? ([['Road Facing', String(ex.roadFacing)]] as [string, string][]) : []),
    ...(ex.parkingType ? ([['Parking', String(ex.parkingType)]] as [string, string][]) : []),
    ...(ex.plotType ? ([['Plot Type', String(ex.plotType)]] as [string, string][]) : []),
    ...(ex.plotSize ? ([['Plot Size', String(ex.plotSize)]] as [string, string][]) : []),
    ...(ex.plotDimension ? ([['Plot Dimensions', `${ex.plotDimension} ${ex.plotDimensionUnit ?? ''}`]] as [string, string][]) : []),
    ...(ex.reraNumber ? ([['RERA No.', String(ex.reraNumber)]] as [string, string][]) : []),
    ...(ex.possessionDate ? ([['Possession', String(ex.possessionDate)]] as [string, string][]) : []),
    ...(ex.maintenanceCharge ? ([['Maintenance', `₹${ex.maintenanceCharge}/mo`]] as [string, string][]) : []),
  ]

  return (
    <div className="page">
      <button className="link-btn back-link" onClick={() => navigate(-1)}>← Back</button>

      <div className={`review-bar status-bar-${p.status}`}>
        <div>
          <StatusBadge status={p.status} />
          <span className="muted small">
            {p.status === 'pending'
              ? ` Submitted ${formatDate(p.createdAt)} — not visible to the public yet.`
              : ` ${p.status === 'approved' ? 'Approved' : 'Rejected'} ${formatDate(p.reviewedAt)}${p.reviewedBy ? ` by ${p.reviewedBy}` : ''}`}
          </span>
        </div>
        <div className="btn-row">
          <button className="btn btn-ghost" disabled={busy} onClick={() => setEditing(true)}>✎ Edit Property</button>
          {p.status !== 'approved' &&
            (admin?.role === 'super_admin' ? (
              <button className="btn btn-success" disabled={busy} onClick={() => act('approve', undefined, 'Approved — the listing is now live on the website and app.')}>
                ✔ Approve &amp; publish
              </button>
            ) : (
              <span className="status status-pending">Only Super Admin can publish live</span>
            ))}
          {p.status !== 'rejected' && (
            <button className="btn btn-outline-danger" disabled={busy} onClick={() => setRejecting(true)}>✖ Reject</button>
          )}
          {p.status === 'approved' && (
            <button className="btn btn-ghost" disabled={busy} onClick={() => act('feature', { isFeatured: !p.isFeatured }, p.isFeatured ? 'Removed from featured' : 'Marked as featured on the home page')}>
              {p.isFeatured ? '★ Unfeature' : '☆ Feature on home page'}
            </button>
          )}
        </div>
      </div>

      {flash && <div className="alert alert-success">{flash}</div>}
      {error && <div className="alert alert-error">{error}</div>}
      {p.status === 'rejected' && p.rejectionReason && (
        <div className="alert alert-error"><strong>Rejection reason:</strong>&nbsp;{p.rejectionReason}</div>
      )}

      <div className="review-grid">
        <div className="review-main">
          <div className="panel">
            <div className="gallery-main">
              {p.images.length ? <img src={p.images[active]} alt={p.title} /> : <div className="no-photo">No photos uploaded</div>}
            </div>
            {p.images.length > 1 && (
              <div className="gallery-thumbs">
                {p.images.map((img, i) => (
                  <button key={img} className={i === active ? 'active' : ''} onClick={() => setActive(i)}><img src={img} alt="" /></button>
                ))}
              </div>
            )}
          </div>

          <div className="panel">
            <small className="muted">#{p.id} · {headline(p)}</small>
            <h1 className="review-title">{p.title}</h1>
            <p className="muted">📍 {p.address ? `${p.address}, ` : ''}{p.locality}, {p.city}</p>
            <div className="review-price">
              {formatPrice(p.price, p.listingType)} {perSqft && <small className="muted">({perSqft})</small>}
            </div>
            <dl className="facts-grid">
              {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <h3 className="mt">Description</h3>
            <p className="pre-line">{p.description || <span className="muted">No description provided.</span>}</p>
            <PropertyMapPreview
              lat={typeof ex.latitude === 'number' ? ex.latitude : null}
              lng={typeof ex.longitude === 'number' ? ex.longitude : null}
              locality={p.locality}
              city={p.city}
              address={p.address}
            />
            {Boolean(ex.propertyHighlights) && (
              <>
                <h3 className="mt">Highlights</h3>
                <p className="pre-line">{String(ex.propertyHighlights)}</p>
              </>
            )}
            {unitConfigs.length > 0 && (
              <>
                <h3 className="mt">Unit Configurations</h3>
                <div className="chip-row">
                  {unitConfigs.map((c, idx) => (
                    <span key={idx} className="chip static">{c.bhk} · {c.area} · {c.price}</span>
                  ))}
                </div>
              </>
            )}
            {Boolean(ex.paymentPlanText) && (
              <>
                <h3 className="mt">Payment Plan</h3>
                <p className="pre-line">{String(ex.paymentPlanText)}</p>
              </>
            )}
            {Boolean(ex.propertyVideo) && (
              <>
                <h3 className="mt">Property Video</h3>
                <a href={String(ex.propertyVideo)} target="_blank" rel="noreferrer">{String(ex.propertyVideo)} ↗</a>
              </>
            )}
            {p.amenities.length > 0 && (
              <>
                <h3 className="mt">Amenities</h3>
                <div className="chip-row">{p.amenities.map((a) => <span key={a} className="chip static">{a}</span>)}</div>
              </>
            )}
          </div>
        </div>

        <aside className="review-side">
          <div className="panel">
            <h3>Listing contact</h3>
            <p><strong>{p.contactName}</strong><br /><a href={`tel:${p.contactPhone}`}>{p.contactPhone}</a></p>
            <h3 className="mt">Account owner</h3>
            <p>
              <strong>{p.owner.name}</strong><br />
              <a href={`mailto:${p.owner.email}`}>{p.owner.email}</a><br />
              {p.owner.phone && <a href={`tel:${p.owner.phone}`}>{p.owner.phone}</a>}
            </p>
          </div>
          <div className="panel">
            <h3>Activity</h3>
            <ul className="meta-list">
              <li><span>Created</span><span>{formatDate(p.createdAt)}</span></li>
              <li><span>Last updated</span><span>{formatDate(p.updatedAt)}</span></li>
              <li><span>Views</span><span>{p.views}</span></li>
              <li><span>Enquiries</span><span>{p.enquiries ?? 0}</span></li>
              <li><span>Photos</span><span>{p.images.length}</span></li>
            </ul>
            {p.status === 'approved' && (
              <a className="btn btn-ghost btn-block" href={`http://localhost:5173/property/${p.id}`} target="_blank" rel="noreferrer">View on website ↗</a>
            )}
          </div>
          <button className="btn btn-outline-danger btn-block" onClick={remove}>Delete permanently</button>
        </aside>
      </div>

      {rejecting && (
        <RejectDialog
          title={p.title}
          onCancel={() => setRejecting(false)}
          onConfirm={async (reason) => {
            await act('reject', { reason }, 'Rejected — the owner can see the reason and resubmit.')
            setRejecting(false)
          }}
        />
      )}

      {editing && (
        <EditPropertyModal
          property={p}
          onClose={() => setEditing(false)}
          onSaved={(updated, message) => {
            setP((old) => ({ ...updated, enquiries: old?.enquiries }))
            setFlash(message)
            setEditing(false)
          }}
        />
      )}
    </div>
  )
}

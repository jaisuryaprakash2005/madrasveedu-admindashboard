import { useState } from 'react'
import { api } from '../lib/api'
import { FURNISHING_LABEL, POSTED_BY_LABEL, PROPERTY_TYPE_LABEL } from '../lib/format'
import type { AdminProperty, ListingType } from '../lib/types'

interface Props {
  property: AdminProperty
  onClose: () => void
  onSaved: (updated: AdminProperty, message: string) => void
}

export default function EditPropertyModal({ property, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(property.title)
  const [description, setDescription] = useState(property.description)
  const [listingType, setListingType] = useState<ListingType>(property.listingType)
  const [propertyType, setPropertyType] = useState(property.propertyType)
  const [price, setPrice] = useState(String(property.price))
  const [areaSqft, setAreaSqft] = useState(String(property.areaSqft))
  const [bhk, setBhk] = useState(property.bhk ? String(property.bhk) : '')
  const [bathrooms, setBathrooms] = useState(property.bathrooms ? String(property.bathrooms) : '')
  const [locality, setLocality] = useState(property.locality)
  const [city, setCity] = useState(property.city)
  const [address, setAddress] = useState(property.address)
  const [furnishing, setFurnishing] = useState(property.furnishing)
  const [postedBy, setPostedBy] = useState(property.postedBy)
  const [contactName, setContactName] = useState(property.contactName)
  const [contactPhone, setContactPhone] = useState(property.contactPhone ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const res = await api<{ property: AdminProperty; message?: string }>(`/properties/${property.id}`, {
        method: 'PATCH',
        body: {
          title: title.trim(),
          description: description.trim(),
          listingType,
          propertyType,
          price: Number(price),
          areaSqft: Number(areaSqft),
          bhk: bhk.trim() ? Number(bhk) : null,
          bathrooms: bathrooms.trim() ? Number(bathrooms) : null,
          locality: locality.trim(),
          city: city.trim() || 'Chennai',
          address: address.trim(),
          furnishing,
          postedBy,
          contactName: contactName.trim(),
          contactPhone: contactPhone.trim(),
        },
      })
      onSaved(res.property, res.message ?? 'Property updated')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" style={{ maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}>
        <h3 style={{ marginBottom: '12px' }}>Edit Property #{property.id}</h3>
        {error && <div className="alert alert-error" style={{ marginBottom: '12px' }}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Title</label>
            <input
              className="form-input"
              required
              minLength={5}
              maxLength={120}
              value={title}
              onChange={e => setTitle(e.target.value)}
              style={{ width: '100%' }}
            />
          </div>

          <div className="form-grid-2" style={{ marginBottom: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Listing Type</label>
              <select className="form-input" value={listingType} onChange={e => setListingType(e.target.value as ListingType)} style={{ width: '100%' }}>
                <option value="sale">For Sale</option>
                <option value="rent">For Rent</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Property Type</label>
              <select className="form-input" value={propertyType} onChange={e => setPropertyType(e.target.value)} style={{ width: '100%' }}>
                {Object.entries(PROPERTY_TYPE_LABEL).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Price (₹)</label>
              <input className="form-input" type="number" required min={1} value={price} onChange={e => setPrice(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Area (sq.ft)</label>
              <input className="form-input" type="number" required min={1} value={areaSqft} onChange={e => setAreaSqft(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Bedrooms (BHK)</label>
              <input className="form-input" type="number" min={1} max={20} placeholder="Optional" value={bhk} onChange={e => setBhk(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Bathrooms</label>
              <input className="form-input" type="number" min={1} max={20} placeholder="Optional" value={bathrooms} onChange={e => setBathrooms(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Locality</label>
              <input className="form-input" required minLength={2} maxLength={80} value={locality} onChange={e => setLocality(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>City</label>
              <input className="form-input" required minLength={2} maxLength={60} value={city} onChange={e => setCity(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Furnishing</label>
              <select className="form-input" value={furnishing} onChange={e => setFurnishing(e.target.value)} style={{ width: '100%' }}>
                {Object.entries(FURNISHING_LABEL).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Posted By</label>
              <select className="form-input" value={postedBy} onChange={e => setPostedBy(e.target.value)} style={{ width: '100%' }}>
                {Object.entries(POSTED_BY_LABEL).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Contact Name</label>
              <input className="form-input" required minLength={2} maxLength={80} value={contactName} onChange={e => setContactName(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Contact Phone</label>
              <input className="form-input" required minLength={8} maxLength={20} value={contactPhone} onChange={e => setContactPhone(e.target.value)} style={{ width: '100%' }} />
            </div>
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Address</label>
            <input className="form-input" maxLength={300} value={address} onChange={e => setAddress(e.target.value)} style={{ width: '100%' }} />
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '.82rem', fontWeight: 600, marginBottom: '4px' }}>Description</label>
            <textarea className="form-input" rows={4} maxLength={4000} value={description} onChange={e => setDescription(e.target.value)} style={{ width: '100%' }} />
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save Property'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

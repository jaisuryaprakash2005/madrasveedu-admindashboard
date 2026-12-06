import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog'
import LocationPickerModal from '../components/LocationPickerModal'
import { api, QUEUE_CHANGED } from '../lib/api'
import { useAuth } from '../lib/auth'

const AMENITIES_LIST = [
  'Lift',
  'Parking',
  'Swimming Pool',
  'Gym',
  'Power Backup',
  'Security',
  'Club House',
  'Garden',
  'Play Area',
  'Intercom',
  'CCTV',
  'Water Supply',
]

const DIRECTIONS = ['East', 'West', 'North', 'South', 'North-East', 'North-West', 'South-East', 'South-West']
const PLOT_TYPES = ['Independent Plot', 'Layout', 'Gated Community']
const PLOT_SIZES = ['30×40', '30×50', '30×60', '60×90', 'Custom']

interface UnitConfig {
  bhk: string
  area: string
  carpetArea: string
  price: string
  bathrooms: string
  balconies: string
  status: string
}

export default function AddProperty() {
  const { admin } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    // Basic Information
    buildingType: 'Residential',
    listingType: 'sale',
    postedBy: 'builder',
    builderName: '',
    propertyType: 'apartment',
    title: '',
    propertyStatus: 'Ready to Move',
    propertyAge: '',
    city: 'Chennai',
    locality: '',
    postalCode: '',
    address: '',
    latitude: '',
    longitude: '',

    // Specifications
    bhk: '2',
    bathrooms: '2',
    balconies: '1',
    facing: 'East',
    furnishing: 'unfurnished',
    areaSqft: '',
    carpetArea: '',
    totalFloors: '',
    floorNumber: '',
    parkingType: '',
    noOfLifts: '',
    projectArea: '',
    totalUnits: '',
    towers: '',
    possessionDate: '',

    // Plot fields
    plotType: 'Independent Plot',
    plotSize: '30×40',
    customPlotSize: '',
    roadFacing: 'East',

    // Pricing, Legal & Description
    price: '',
    maintenanceCharge: '',
    launchDate: '',
    approvals: '',
    reraNumber: '',
    propertyHighlights: '',
    description: '',
    pricePerSqft: '',

    // Contact & Media
    contactName: admin?.name ?? 'MadrasVeedu Admin',
    contactPhone: '9840012345',
    propertyVideo: '',
    propertyBrochure: '',
    paymentPlanText: '',
  })

  const [amenities, setAmenities] = useState<string[]>([])
  const [customAmenity, setCustomAmenity] = useState('')
  const [unitConfigs, setUnitConfigs] = useState<UnitConfig[]>([])
  const [images, setImages] = useState<string[]>([])
  const [imageUrlInput, setImageUrlInput] = useState('')
  const [floorPlanImages, setFloorPlanImages] = useState<string[]>([])
  const [paymentPlanImages, setPaymentPlanImages] = useState<string[]>([])
  const [uploadingField, setUploadingField] = useState<'images' | 'floorPlans' | 'paymentPlans' | null>(null)

  const [mapOpen, setMapOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [isDirty, setIsDirty] = useState(false)
  const [showExitDialog, setShowExitDialog] = useState(false)
  const hasPushedState = useRef(false)

  const attemptExit = () => {
    if (isDirty && !saving) {
      setShowExitDialog(true)
    } else {
      navigate('/properties')
    }
  }

  const confirmExit = () => {
    setIsDirty(false)
    setShowExitDialog(false)
    if (hasPushedState.current) {
      hasPushedState.current = false
      window.history.go(-2)
    } else {
      navigate('/properties')
    }
  }

  const keepEditing = () => {
    setShowExitDialog(false)
    if (!hasPushedState.current) {
      window.history.pushState({ addPropertyStay: true }, '')
      hasPushedState.current = true
    }
  }

  useEffect(() => {
    if (!isDirty || saving) return

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)

    if (!hasPushedState.current) {
      window.history.pushState({ addPropertyStay: true }, '')
      hasPushedState.current = true
    }

    const handlePopState = () => {
      hasPushedState.current = false
      setShowExitDialog(true)
    }

    window.addEventListener('popstate', handlePopState)

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      window.removeEventListener('popstate', handlePopState)
    }
  }, [isDirty, saving])

  const set = (k: keyof typeof form, v: string) => {
    setIsDirty(true)
    setForm((f) => ({ ...f, [k]: v }))
  }
  const isPlot       = form.propertyType === 'plot'
  const isCommercial = ['commercial_office', 'commercial_shop'].includes(form.propertyType)
  const isForSale    = form.listingType === 'sale'
  // Derived visibility flags
  const showBedrooms       = !isPlot && !isCommercial
  const showBathrooms      = !isPlot
  const showBalconies      = !isPlot && !isCommercial
  const showFurnishing     = !isPlot && !isCommercial
  const showFloors         = !isPlot
  const showCarpetArea     = !isPlot
  const showMaintenance    = !isPlot
  const showPricePerSqft   = isPlot
  const showLaunchDate     = isForSale
  const showReraApprovals  = isForSale
  const showPaymentPlan    = isForSale && !isPlot
  const showAmenities      = !isPlot
  const showUnitConfigs    = !isPlot
  const showParking        = !isPlot
  const showProjectDetails = !isPlot && !isCommercial

  function toggleAmenity(a: string) {
    setIsDirty(true)
    setAmenities((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]))
  }

  function addCustomAmenity() {
    const val = customAmenity.trim()
    if (!val || amenities.includes(val)) return
    setIsDirty(true)
    setAmenities((prev) => [...prev, val])
    setCustomAmenity('')
  }

  async function uploadToCloudinary(e: ChangeEvent<HTMLInputElement>, target: 'images' | 'floorPlans' | 'paymentPlans') {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!files.length) return
    setError('')
    setIsDirty(true)
    setUploadingField(target)
    try {
      const fd = new FormData()
      for (const file of files) fd.append('images', file)
      const res = await api<{ urls: string[] }>('/properties/upload-images', { method: 'POST', body: fd })
      if (target === 'images') setImages((prev) => [...prev, ...res.urls].slice(0, 20))
      else if (target === 'floorPlans') setFloorPlanImages((prev) => [...prev, ...res.urls].slice(0, 4))
      else setPaymentPlanImages((prev) => [...prev, ...res.urls].slice(0, 4))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setUploadingField(null)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const plotDimensions = isPlot
        ? form.plotSize === 'Custom'
          ? form.customPlotSize.trim()
          : form.plotSize
        : ''

      const r = await api<{ property: { id: number } }>('/properties', {
        method: 'POST',
        body: {
          title: form.title,
          description: form.description,
          listingType: form.listingType,
          propertyType: form.propertyType,
          bhk: isPlot ? null : Number(form.bhk) || null,
          bathrooms: isPlot ? null : Number(form.bathrooms) || null,
          areaSqft: Number(form.areaSqft),
          price: Number(form.price),
          locality: form.locality,
          city: form.city,
          address: form.address,
          furnishing: form.furnishing,
          amenities,
          images,
          contactName: form.contactName,
          contactPhone: form.contactPhone,
          postedBy: form.postedBy,
          extraDetails: {
            buildingType: form.buildingType,
            builderName: form.builderName.trim(),
            propertyStatus: form.propertyStatus,
            propertyAge: form.propertyAge.trim(),
            postalCode: form.postalCode.trim(),
            balconies: isPlot ? '' : form.balconies,
            facing: isPlot ? form.roadFacing : form.facing,
            carpetArea: form.carpetArea.trim(),
            totalFloors: form.totalFloors.trim(),
            floorNumber: form.floorNumber.trim(),
            parkingType: form.parkingType.trim(),
            noOfLifts: form.noOfLifts.trim(),
            projectArea: form.projectArea.trim(),
            totalUnits: form.totalUnits.trim(),
            towers: form.towers.trim(),
            possessionDate: form.possessionDate.trim(),
            plotType: isPlot ? form.plotType : '',
            plotDimensions,
            maintenanceCharge: form.maintenanceCharge.trim(),
            launchDate: form.launchDate.trim(),
            approvals: form.approvals.trim(),
            reraNumber: form.reraNumber.trim(),
            pricePerSqft: form.pricePerSqft.trim(),
            propertyHighlights: form.propertyHighlights.trim(),
            unitConfigurations: unitConfigs.filter((u) => u.bhk.trim() || u.area.trim() || u.price.trim()),
            floorPlanImages,
            paymentPlanImages,
            paymentPlanText: form.paymentPlanText.trim(),
            propertyVideo: form.propertyVideo.trim(),
            propertyBrochure: form.propertyBrochure.trim(),
            ...(form.latitude && form.longitude
              ? { latitude: Number(form.latitude), longitude: Number(form.longitude) }
              : {}),
          },
        },
      })
      window.dispatchEvent(new Event(QUEUE_CHANGED))
      setIsDirty(false)
      hasPushedState.current = false
      navigate(`/properties/${r.property.id}`)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Add Property</h1>
          <p className="muted">
            {admin?.role === 'super_admin'
              ? 'As Super Admin, properties you add are published live immediately.'
              : 'Properties you add are saved as pending — only Super Admin can publish them live.'}
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={attemptExit}>
          ✕ Exit
        </button>
      </div>

      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* 1. Basic Information & Location */}
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ margin: 0 }}>1. Basic Information &amp; Location</h2>
          <div className="facts-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
            <label>
              <span className="muted small">Building Category</span>
              <select value={form.buildingType} onChange={(e) => set('buildingType', e.target.value)}>
                <option value="Residential">Residential</option>
                <option value="Commercial">Commercial</option>
              </select>
            </label>
            <label>
              <span className="muted small">Listing Type *</span>
              <select value={form.listingType} onChange={(e) => set('listingType', e.target.value)}>
                <option value="sale">Sell (For Sale)</option>
                <option value="rent">Rent / Lease</option>
              </select>
            </label>
            <label>
              <span className="muted small">Property Type *</span>
              <select value={form.propertyType} onChange={(e) => set('propertyType', e.target.value)}>
                <option value="apartment">Apartment</option>
                <option value="independent_house">Independent House</option>
                <option value="villa">Villa</option>
                <option value="plot">Plot / Land</option>
                <option value="commercial_office">Office Space</option>
                <option value="commercial_shop">Shop / Showroom</option>
              </select>
            </label>
            <label>
              <span className="muted small">Posted By</span>
              <select value={form.postedBy} onChange={(e) => set('postedBy', e.target.value)}>
                <option value="builder">Builder</option>
                <option value="owner">Owner</option>
                <option value="agent">Agent / Broker</option>
              </select>
            </label>
            <label>
              <span className="muted small">Builder / Developer Name</span>
              <input value={form.builderName} onChange={(e) => set('builderName', e.target.value)} placeholder="e.g. Casagrand / Prestige Group" />
            </label>
            <label>
              <span className="muted small">Property Status</span>
              <select value={form.propertyStatus} onChange={(e) => set('propertyStatus', e.target.value)}>
                <option>Ready to Move</option>
                <option>Under Construction</option>
              </select>
            </label>
            <label style={{ gridColumn: '1 / -1' }}>
              <span className="muted small">Listing / Project Title *</span>
              <input required minLength={5} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Casagrand Flamingo — 3 BHK Luxury Apartment in Adyar" />
            </label>
            <label>
              <span className="muted small">Locality *</span>
              <input required value={form.locality} onChange={(e) => set('locality', e.target.value)} placeholder="e.g. Adyar" />
            </label>
            <label>
              <span className="muted small">City *</span>
              <input required value={form.city} onChange={(e) => set('city', e.target.value)} />
            </label>
            <label>
              <span className="muted small">Postal / PIN Code</span>
              <input value={form.postalCode} onChange={(e) => set('postalCode', e.target.value)} placeholder="e.g. 600020" />
            </label>
            <label>
              <span className="muted small">Property Age</span>
              {!isPlot ? (
                <input value={form.propertyAge} onChange={(e) => set('propertyAge', e.target.value)} placeholder="e.g. New Launch / 2 Years" />
              ) : (
                <input value="" disabled placeholder="N/A for plots" style={{ opacity: 0.4 }} />
              )}
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span className="muted small">
              {form.latitude && form.longitude
                ? `📍 Mapbox Pin: ${Number(form.latitude).toFixed(5)}, ${Number(form.longitude).toFixed(5)}`
                : 'Pick exact location on Mapbox to auto-fill address, locality & coordinates'}
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMapOpen(true)}>
              📍 Pick on Map
            </button>
          </div>

          <label>
            <span className="muted small">Full Address</span>
            <input value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Street / project / landmark" />
          </label>
        </div>

        {/* 2. Property Details, Configurations & Amenities */}
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ margin: 0 }}>2. Property Details &amp; Amenities</h2>
          <div className="facts-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
            <label>
              <span className="muted small">{isPlot ? 'Plot Area (sq.ft) *' : 'Super Built-Up Area (sq.ft) *'}</span>
              <input required type="number" min={1} value={form.areaSqft} onChange={(e) => set('areaSqft', e.target.value)} placeholder="e.g. 1250" />
            </label>
            {isPlot ? (
              <>
                <label>
                  <span className="muted small">Plot Type</span>
                  <select value={form.plotType} onChange={(e) => set('plotType', e.target.value)}>
                    {PLOT_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </label>
                <label>
                  <span className="muted small">Plot Dimensions</span>
                  <select value={form.plotSize} onChange={(e) => set('plotSize', e.target.value)}>
                    {PLOT_SIZES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </label>
                {form.plotSize === 'Custom' && (
                  <label>
                    <span className="muted small">Custom Dimensions</span>
                    <input value={form.customPlotSize} onChange={(e) => set('customPlotSize', e.target.value)} placeholder="e.g. 40×60" />
                  </label>
                )}
                <label>
                  <span className="muted small">Road Facing</span>
                  <select value={form.roadFacing} onChange={(e) => set('roadFacing', e.target.value)}>
                    {DIRECTIONS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </label>
              </>
            ) : (
              <>
                {showCarpetArea && (
                  <label>
                    <span className="muted small">Carpet Area (sq.ft)</span>
                    <input value={form.carpetArea} onChange={(e) => set('carpetArea', e.target.value)} placeholder="e.g. 980" />
                  </label>
                )}
                {showBedrooms && (
                  <label>
                    <span className="muted small">BHK / Bedrooms</span>
                    <input type="number" min={1} value={form.bhk} onChange={(e) => set('bhk', e.target.value)} />
                  </label>
                )}
                {showBathrooms && (
                  <label>
                    <span className="muted small">Bathrooms</span>
                    <input type="number" min={1} value={form.bathrooms} onChange={(e) => set('bathrooms', e.target.value)} />
                  </label>
                )}
                {showBalconies && (
                  <label>
                    <span className="muted small">Balconies</span>
                    <input type="number" min={0} value={form.balconies} onChange={(e) => set('balconies', e.target.value)} />
                  </label>
                )}
                {showBedrooms && (
                  <label>
                    <span className="muted small">Door Facing</span>
                    <select value={form.facing} onChange={(e) => set('facing', e.target.value)}>
                      {DIRECTIONS.map((d) => <option key={d}>{d}</option>)}
                    </select>
                  </label>
                )}
                {showFurnishing && (
                  <label>
                    <span className="muted small">Furnishing Status</span>
                    <select value={form.furnishing} onChange={(e) => set('furnishing', e.target.value)}>
                      <option value="unfurnished">Unfurnished</option>
                      <option value="semi_furnished">Semi Furnished</option>
                      <option value="furnished">Furnished</option>
                    </select>
                  </label>
                )}
                {showFloors && (
                  <label>
                    <span className="muted small">Floor Number</span>
                    <input value={form.floorNumber} onChange={(e) => set('floorNumber', e.target.value)} placeholder="e.g. 4" />
                  </label>
                )}
                {showFloors && (
                  <label>
                    <span className="muted small">Total Floors</span>
                    <input value={form.totalFloors} onChange={(e) => set('totalFloors', e.target.value)} placeholder="e.g. 12" />
                  </label>
                )}
                {showParking && (
                  <label>
                    <span className="muted small">Parking</span>
                    <input value={form.parkingType} onChange={(e) => set('parkingType', e.target.value)} placeholder="e.g. 1 Covered" />
                  </label>
                )}
                {showProjectDetails && (
                  <label>
                    <span className="muted small">No. of Lifts</span>
                    <input value={form.noOfLifts} onChange={(e) => set('noOfLifts', e.target.value)} placeholder="e.g. 2" />
                  </label>
                )}
                {showProjectDetails && (
                  <label>
                    <span className="muted small">Project Area</span>
                    <input value={form.projectArea} onChange={(e) => set('projectArea', e.target.value)} placeholder="e.g. 4.5 Acres" />
                  </label>
                )}
                {showProjectDetails && (
                  <label>
                    <span className="muted small">Total Units</span>
                    <input value={form.totalUnits} onChange={(e) => set('totalUnits', e.target.value)} placeholder="e.g. 240" />
                  </label>
                )}
                {showProjectDetails && (
                  <label>
                    <span className="muted small">Towers</span>
                    <input value={form.towers} onChange={(e) => set('towers', e.target.value)} placeholder="e.g. 3" />
                  </label>
                )}
                {showProjectDetails && (
                  <label>
                    <span className="muted small">Possession Date</span>
                    <input value={form.possessionDate} onChange={(e) => set('possessionDate', e.target.value)} placeholder="e.g. Dec 2027" />
                  </label>
                )}
              </>
            )}
          </div>

          {/* Unit Configurations (1, 2, 3 BHK Details) */}
          {showUnitConfigs && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                <div>
                  <strong style={{ display: 'block' }}>Available BHK Unit Configurations (1, 2, 3 BHK Details)</strong>
                  <span className="muted small">Add separate pricing, area, baths &amp; status for each BHK option in this property.</span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      setUnitConfigs((prev) => [
                        ...prev,
                        { bhk: '1 BHK', area: '650 sq.ft', carpetArea: '450 sq.ft', price: '₹45 Lac', bathrooms: '1', balconies: '1', status: form.propertyStatus },
                        { bhk: '2 BHK', area: '1050 sq.ft', carpetArea: '750 sq.ft', price: '₹75 Lac', bathrooms: '2', balconies: '1', status: form.propertyStatus },
                        { bhk: '3 BHK', area: '1450 sq.ft', carpetArea: '1050 sq.ft', price: '₹1.15 Cr', bathrooms: '3', balconies: '2', status: form.propertyStatus },
                      ])
                    }
                  >
                    + Quick Add (1, 2 &amp; 3 BHK)
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      setUnitConfigs((prev) => [
                        ...prev,
                        { bhk: `${prev.length + 1} BHK`, area: '', carpetArea: '', price: '', bathrooms: '2', balconies: '1', status: form.propertyStatus },
                      ])
                    }
                  >
                    + Add BHK Config
                  </button>
                </div>
              </div>

              {unitConfigs.length === 0 ? (
                <div style={{ padding: 14, background: 'var(--pink-50)', border: '1px dashed var(--border)', borderRadius: 10, textAlign: 'center' }} className="muted small">
                  No extra BHK configurations added yet. Click <strong>&quot;+ Add BHK Config&quot;</strong> or <strong>&quot;+ Quick Add (1, 2 &amp; 3 BHK)&quot;</strong> to list multiple options.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {unitConfigs.map((cfg, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr)) auto',
                        gap: 10,
                        padding: 12,
                        background: '#faf6f6',
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                        alignItems: 'end',
                      }}
                    >
                      <label>
                        <span className="muted small">BHK Type</span>
                        <select
                          value={cfg.bhk}
                          onChange={(e) => setUnitConfigs((l) => l.map((x, i) => (i === idx ? { ...x, bhk: e.target.value } : x)))}
                        >
                          {['1 RK', '1 BHK', '1.5 BHK', '2 BHK', '2.5 BHK', '3 BHK', '3.5 BHK', '4 BHK', '5 BHK', 'Studio', 'Duplex', 'Penthouse'].map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <span className="muted small">Super Built-Up Area</span>
                        <input
                          placeholder="e.g. 1250 sq.ft"
                          value={cfg.area}
                          onChange={(e) => setUnitConfigs((l) => l.map((x, i) => (i === idx ? { ...x, area: e.target.value } : x)))}
                        />
                      </label>
                      <label>
                        <span className="muted small">Carpet Area</span>
                        <input
                          placeholder="e.g. 850 sq.ft"
                          value={cfg.carpetArea}
                          onChange={(e) => setUnitConfigs((l) => l.map((x, i) => (i === idx ? { ...x, carpetArea: e.target.value } : x)))}
                        />
                      </label>
                      <label>
                        <span className="muted small">Price</span>
                        <input
                          placeholder="e.g. ₹75 Lac"
                          value={cfg.price}
                          onChange={(e) => setUnitConfigs((l) => l.map((x, i) => (i === idx ? { ...x, price: e.target.value } : x)))}
                        />
                      </label>
                      <label>
                        <span className="muted small">Baths</span>
                        <select
                          value={cfg.bathrooms}
                          onChange={(e) => setUnitConfigs((l) => l.map((x, i) => (i === idx ? { ...x, bathrooms: e.target.value } : x)))}
                        >
                          {['1', '2', '3', '4', '5+'].map((opt) => (
                            <option key={opt} value={opt}>{opt} Bath</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <span className="muted small">Balconies</span>
                        <select
                          value={cfg.balconies}
                          onChange={(e) => setUnitConfigs((l) => l.map((x, i) => (i === idx ? { ...x, balconies: e.target.value } : x)))}
                        >
                          {['0', '1', '2', '3', '4+'].map((opt) => (
                            <option key={opt} value={opt}>{opt} Balcony</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <span className="muted small">Status</span>
                        <select
                          value={cfg.status}
                          onChange={(e) => setUnitConfigs((l) => l.map((x, i) => (i === idx ? { ...x, status: e.target.value } : x)))}
                        >
                          {['Ready to Move', 'Under Construction', 'Available', 'Booking Open'].map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        title="Remove Configuration"
                        onClick={() => setUnitConfigs((l) => l.filter((_, i) => i !== idx))}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Amenities */}
          {showAmenities && (
          <div>
            <span className="muted small" style={{ display: 'block', marginBottom: 8 }}>Amenities</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              {AMENITIES_LIST.map((a) => {
                const active = amenities.includes(a)
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggleAmenity(a)}
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-ghost'}`}
                  >
                    {active ? `✓ ${a}` : a}
                  </button>
                )
              })}
            </div>
            <div style={{ display: 'flex', gap: 8, maxWidth: 360 }}>
              <input
                value={customAmenity}
                onChange={(e) => setCustomAmenity(e.target.value)}
                placeholder="Add custom amenity..."
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomAmenity())}
              />
              <button type="button" className="btn btn-ghost btn-sm" onClick={addCustomAmenity}>Add</button>
            </div>
          </div>
          )}
        </div>

        {/* 3. Pricing, Legal & Description */}
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ margin: 0 }}>3. Pricing, Legal &amp; Description</h2>
          <div className="facts-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            <label>
              <span className="muted small">Price (₹) *</span>
              <input required type="number" min={1} value={form.price} onChange={(e) => set('price', e.target.value)} placeholder="e.g. 8500000" />
            </label>
            {showMaintenance && (
              <label>
                <span className="muted small">Maintenance Charge</span>
                <input value={form.maintenanceCharge} onChange={(e) => set('maintenanceCharge', e.target.value)} placeholder="e.g. ₹3,500 / month" />
              </label>
            )}
            {showPricePerSqft && (
              <label>
                <span className="muted small">Price Per Sq.ft. (₹)</span>
                <input type="number" min={0} value={form.pricePerSqft} onChange={(e) => set('pricePerSqft', e.target.value)} placeholder="e.g. 7500" />
              </label>
            )}
            {showReraApprovals && (
              <label>
                <span className="muted small">RERA Number</span>
                <input value={form.reraNumber} onChange={(e) => set('reraNumber', e.target.value)} placeholder="Optional" />
              </label>
            )}
            {showReraApprovals && (
              <label>
                <span className="muted small">Approvals</span>
                <input value={form.approvals} onChange={(e) => set('approvals', e.target.value)} placeholder="e.g. CMDA / DTCP / RERA" />
              </label>
            )}
            {showLaunchDate && (
              <label>
                <span className="muted small">Launch Date</span>
                <input value={form.launchDate} onChange={(e) => set('launchDate', e.target.value)} placeholder="e.g. Jan 2026" />
              </label>
            )}
            <label>
              <span className="muted small">Contact Name *</span>
              <input required value={form.contactName} onChange={(e) => set('contactName', e.target.value)} />
            </label>
            <label>
              <span className="muted small">Contact Phone *</span>
              <input required value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} />
            </label>
          </div>
          <label>
            <span className="muted small">Property Highlights (comma or line separated)</span>
            <textarea rows={2} value={form.propertyHighlights} onChange={(e) => set('propertyHighlights', e.target.value)} placeholder="e.g. 5 mins to Metro, 100% Vaastu compliant, Corner plot" />
          </label>
          <label>
            <span className="muted small">Description</span>
            <textarea rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Detailed property description..." />
          </label>
        </div>

        {/* 4. Photos (Cloudinary), Floor Plans, Payment Plan & Video */}
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ margin: 0 }}>4. Photos &amp; Documents (Saved to Cloudinary)</h2>

          <div>
            <span className="muted small" style={{ display: 'block', marginBottom: 6 }}>Property Photos (up to 20)</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
              <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                {uploadingField === 'images' ? 'Uploading…' : '☁ Upload Photos'}
                <input type="file" accept="image/*" multiple hidden onChange={(e) => uploadToCloudinary(e, 'images')} />
              </label>
              <input
                style={{ flex: 1, minWidth: 220 }}
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Or paste direct image URL and click Add"
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  const u = imageUrlInput.trim()
                  if (u) {
                    setImages((prev) => [...prev, u].slice(0, 20))
                    setImageUrlInput('')
                  }
                }}
              >
                Add URL
              </button>
            </div>
            {images.length > 0 && (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {images.map((url, idx) => (
                  <div key={`${url}-${idx}`} style={{ position: 'relative', width: 92, height: 70 }}>
                    <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: '50%', border: 0, background: '#B5121B', color: '#fff', cursor: 'pointer', fontSize: 11 }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="facts-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            {showPaymentPlan && (
              <div>
                <span className="muted small" style={{ display: 'block', marginBottom: 6 }}>Floor Plans ({floorPlanImages.length}/4)</span>
                <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                  {uploadingField === 'floorPlans' ? 'Uploading…' : '☁ Upload Floor Plans'}
                  <input type="file" accept="image/*" multiple hidden onChange={(e) => uploadToCloudinary(e, 'floorPlans')} />
                </label>
              </div>
            )}
            {showPaymentPlan && (
              <div>
                <span className="muted small" style={{ display: 'block', marginBottom: 6 }}>Payment Plan Images ({paymentPlanImages.length}/4)</span>
                <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                  {uploadingField === 'paymentPlans' ? 'Uploading…' : '☁ Upload Payment Plans'}
                  <input type="file" accept="image/*" multiple hidden onChange={(e) => uploadToCloudinary(e, 'paymentPlans')} />
                </label>
              </div>
            )}
            <label>
              <span className="muted small">Property Video (YouTube URL)</span>
              <input value={form.propertyVideo} onChange={(e) => set('propertyVideo', e.target.value)} placeholder="https://www.youtube.com/watch?v=..." />
            </label>
            <label>
              <span className="muted small">Property Brochure URL</span>
              <input value={form.propertyBrochure} onChange={(e) => set('propertyBrochure', e.target.value)} placeholder="https://... (PDF link)" />
            </label>
          </div>

          {showPaymentPlan && (
            <label>
              <span className="muted small">Payment Plan Details</span>
              <textarea rows={2} value={form.paymentPlanText} onChange={(e) => set('paymentPlanText', e.target.value)} placeholder="e.g. 10% Booking, 40% Foundation, 50% Handover" />
            </label>
          )}
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        <div className="btn-row" style={{ gap: '12px' }}>
          <button type="button" className="btn btn-ghost" onClick={attemptExit}>
            Cancel
          </button>
          <button className="btn btn-primary btn-lg" disabled={saving || uploadingField !== null}>
            {saving ? 'Saving…' : admin?.role === 'super_admin' ? 'Publish Property Live' : 'Submit for Super Admin Approval'}
          </button>
        </div>
      </form>

      {showExitDialog && (
        <ConfirmDialog
          title="Unsaved Changes"
          message="You have unsaved changes in this property form. Do you want to keep editing or exit?"
          confirmLabel="Exit"
          cancelLabel="Keep Editing"
          danger
          onConfirm={confirmExit}
          onCancel={keepEditing}
        />
      )}

      <LocationPickerModal
        isOpen={mapOpen}
        onClose={() => setMapOpen(false)}
        initialLat={form.latitude ? Number(form.latitude) : null}
        initialLng={form.longitude ? Number(form.longitude) : null}
        initialAddress={form.address}
        initialLocality={form.locality}
        initialCity={form.city}
        onSelectLocation={(loc) => {
          setForm((f) => ({
            ...f,
            address: loc.address || f.address,
            locality: loc.locality || f.locality,
            city: loc.city || f.city,
            postalCode: loc.postalCode || f.postalCode,
            latitude: String(loc.lat),
            longitude: String(loc.lng),
          }))
        }}
      />
    </div>
  )
}

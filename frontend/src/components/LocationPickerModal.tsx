import { useEffect, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN ?? ''

const STYLES = {
  streets: 'mapbox://styles/mapbox/streets-v12',
  satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
} as const

export interface PickedLocation {
  address: string
  locality: string
  city: string
  postalCode: string
  lat: number
  lng: number
}

interface GeocodingFeature {
  id: string
  place_name: string
  center: [number, number]
  context?: { id: string; text: string }[]
}

interface Props {
  isOpen: boolean
  onClose: () => void
  onSelectLocation: (loc: PickedLocation) => void
  initialLat?: number | null
  initialLng?: number | null
  initialAddress?: string
  initialLocality?: string
  initialCity?: string
}

export default function LocationPickerModal({
  isOpen,
  onClose,
  onSelectLocation,
  initialLat = null,
  initialLng = null,
  initialAddress = '',
  initialLocality = '',
  initialCity = 'Chennai',
}: Props) {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const markerRef = useRef<mapboxgl.Marker | null>(null)

  const [activeStyle, setActiveStyle] = useState<'streets' | 'satellite'>('streets')
  const [loadingGeo, setLoadingGeo] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<GeocodingFeature[]>([])
  const [searching, setSearching] = useState(false)

  const [coords, setCoords] = useState({ lat: initialLat ?? 13.0827, lng: initialLng ?? 80.2707 })
  const [resolvedAddress, setResolvedAddress] = useState(initialAddress)
  const [resolvedLocality, setResolvedLocality] = useState(initialLocality)
  const [resolvedCity, setResolvedCity] = useState(initialCity || 'Chennai')
  const [resolvedPostalCode, setResolvedPostalCode] = useState('')

  const reverseGeocode = async (lng: number, lat: number) => {
    setCoords({ lat, lng })
    if (!MAPBOX_TOKEN) return
    setLoadingGeo(true)
    try {
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${MAPBOX_TOKEN}&country=IN`
      const res = await fetch(url)
      if (!res.ok) return
      const data = (await res.json()) as { features?: GeocodingFeature[] }
      const primary = data.features?.[0]
      if (!primary) return
      const ctx = primary.context ?? []
      const postObj = ctx.find((c) => c.id.startsWith('postcode'))
      const locObj =
        ctx.find((c) => c.id.startsWith('locality')) ||
        ctx.find((c) => c.id.startsWith('neighborhood')) ||
        ctx.find((c) => c.id.startsWith('subdistrict'))
      const placeObj = ctx.find((c) => c.id.startsWith('place')) || ctx.find((c) => c.id.startsWith('district'))
      const parts = primary.place_name.split(',').map((s) => s.trim())
      setResolvedAddress(parts.slice(0, 3).join(', '))
      setResolvedLocality(locObj?.text ?? '')
      setResolvedCity(placeObj?.text ?? 'Chennai')
      setResolvedPostalCode(postObj?.text ?? '')
    } finally {
      setLoadingGeo(false)
    }
  }

  useEffect(() => {
    if (!isOpen || !searchQuery.trim() || searchQuery.trim().length < 3 || !MAPBOX_TOKEN) {
      setSearchResults([])
      return
    }
    const timer = window.setTimeout(async () => {
      setSearching(true)
      try {
        const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
          searchQuery.trim(),
        )}.json?access_token=${MAPBOX_TOKEN}&country=IN&limit=5`
        const res = await fetch(url)
        const data = (await res.json()) as { features?: GeocodingFeature[] }
        setSearchResults(data.features ?? [])
      } catch {
        setSearchResults([])
      } finally {
        setSearching(false)
      }
    }, 350)
    return () => window.clearTimeout(timer)
  }, [isOpen, searchQuery])

  useEffect(() => {
    if (!isOpen || !mapContainerRef.current || !MAPBOX_TOKEN) return
    mapboxgl.accessToken = MAPBOX_TOKEN
    const startLat = initialLat ?? 13.0827
    const startLng = initialLng ?? 80.2707

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: STYLES[activeStyle],
      center: [startLng, startLat],
      zoom: 13,
    })
    map.addControl(new mapboxgl.NavigationControl(), 'bottom-right')

    const marker = new mapboxgl.Marker({ draggable: true, color: '#B5121B' })
      .setLngLat([startLng, startLat])
      .addTo(map)

    marker.on('dragend', () => {
      const pos = marker.getLngLat()
      void reverseGeocode(pos.lng, pos.lat)
    })

    map.on('click', (e) => {
      marker.setLngLat([e.lngLat.lng, e.lngLat.lat])
      void reverseGeocode(e.lngLat.lng, e.lngLat.lat)
    })

    mapRef.current = map
    markerRef.current = marker

    return () => {
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [isOpen])

  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setStyle(STYLES[activeStyle])
    }
  }, [activeStyle])

  const moveTo = (lng: number, lat: number, zoom = 15) => {
    mapRef.current?.flyTo({ center: [lng, lat], zoom })
    markerRef.current?.setLngLat([lng, lat])
    void reverseGeocode(lng, lat)
  }

  const useGps = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => moveTo(pos.coords.longitude, pos.coords.latitude, 16),
      () => alert('Could not get your current location. Check browser location permissions.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  if (!isOpen) return null

  return (
    <div className="modal-backdrop" style={{ zIndex: 1000 }} onClick={onClose}>
      <div
        className="panel"
        style={{ width: 'min(780px, 94vw)', maxHeight: '90vh', display: 'flex', flexDirection: 'column', gap: 12 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>📍 Pick Property Location</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', position: 'relative' }}>
          <input
            style={{ flex: 1, minWidth: 220 }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search locality, street or landmark in Chennai..."
          />
          <button type="button" className="btn btn-ghost btn-sm" onClick={useGps}>
            ⌖ My Location
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setActiveStyle((s) => (s === 'streets' ? 'satellite' : 'streets'))}
          >
            {activeStyle === 'streets' ? '🛰 Satellite' : '🗺 Streets'}
          </button>

          {(searching || searchResults.length > 0) && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                zIndex: 20,
                background: '#fff',
                border: '1px solid var(--border)',
                borderRadius: 10,
                marginTop: 4,
                boxShadow: '0 8px 24px rgba(0,0,0,.12)',
              }}
            >
              {searching && <div style={{ padding: '8px 12px' }} className="muted small">Searching…</div>}
              {searchResults.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    padding: '9px 12px',
                    border: 0,
                    borderBottom: '1px solid #f0e6e7',
                    background: 'transparent',
                    cursor: 'pointer',
                  }}
                  onClick={() => {
                    setSearchResults([])
                    setSearchQuery(f.place_name)
                    moveTo(f.center[0], f.center[1], 15)
                  }}
                >
                  {f.place_name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div
          ref={mapContainerRef}
          style={{ width: '100%', height: 360, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)' }}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div className="muted small">
            {loadingGeo ? 'Resolving address…' : resolvedAddress || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`}
            {resolvedLocality ? ` · ${resolvedLocality}` : ''}
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onSelectLocation({
                  address: resolvedAddress,
                  locality: resolvedLocality,
                  city: resolvedCity || 'Chennai',
                  postalCode: resolvedPostalCode,
                  lat: coords.lat,
                  lng: coords.lng,
                })
                onClose()
              }}
            >
              Confirm Location
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

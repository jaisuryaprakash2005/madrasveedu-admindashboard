import { useEffect, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN ?? ''

interface Props {
  lat?: number | null
  lng?: number | null
  locality: string
  city?: string
  address?: string
}

export default function PropertyMapPreview({ lat, lng, locality, city = 'Chennai', address }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    lat && lng ? { lat, lng } : null,
  )

  useEffect(() => {
    if (lat && lng) {
      setCoords({ lat, lng })
      return
    }
    if (!MAPBOX_TOKEN) return
    const q = [address, locality, city, 'India'].filter(Boolean).join(', ')
    fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json?access_token=${MAPBOX_TOKEN}&country=IN&limit=1`,
    )
      .then((r) => r.json())
      .then((d: { features?: { center: [number, number] }[] }) => {
        const c = d.features?.[0]?.center
        setCoords(c ? { lng: c[0], lat: c[1] } : { lat: 13.0827, lng: 80.2707 })
      })
      .catch(() => setCoords({ lat: 13.0827, lng: 80.2707 }))
  }, [lat, lng, locality, city, address])

  useEffect(() => {
    if (!containerRef.current || !coords || !MAPBOX_TOKEN) return
    mapboxgl.accessToken = MAPBOX_TOKEN
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [coords.lng, coords.lat],
      zoom: 14,
    })
    map.addControl(new mapboxgl.NavigationControl(), 'bottom-right')
    new mapboxgl.Marker({ color: '#B5121B' }).setLngLat([coords.lng, coords.lat]).addTo(map)
    return () => map.remove()
  }, [coords])

  if (!MAPBOX_TOKEN) return null

  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <strong>Map Location</strong>
        {coords && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`}
            target="_blank"
            rel="noreferrer"
            className="muted small"
          >
            Open in Google Maps ↗
          </a>
        )}
      </div>
      <div
        ref={containerRef}
        style={{ width: '100%', height: 240, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border)' }}
      />
    </div>
  )
}

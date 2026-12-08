import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export interface LatLon {
  lat: number
  lon: number
}

function makePinIcon(color: string, label: string) {
  return L.divIcon({
    className: 'dogo-map-pin-wrap',
    html: `<div class="dogo-map-pin" style="--pin-color:${color}"><span>${label}</span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

export function RouteMap({
  origin,
  destination,
  pickTarget,
  onSelectPoint,
}: {
  origin: LatLon
  destination: LatLon
  pickTarget: 'origin' | 'destination'
  onSelectPoint: (target: 'origin' | 'destination', lat: number, lon: number) => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const originMarkerRef = useRef<L.Marker | null>(null)
  const destMarkerRef = useRef<L.Marker | null>(null)
  const lineRef = useRef<L.Polyline | null>(null)
  const pickTargetRef = useRef(pickTarget)
  const onSelectRef = useRef(onSelectPoint)
  const initialCoordsRef = useRef({ origin, destination })

  useEffect(() => {
    pickTargetRef.current = pickTarget
  }, [pickTarget])

  useEffect(() => {
    onSelectRef.current = onSelectPoint
  }, [onSelectPoint])

  useEffect(() => {
    const el = containerRef.current
    if (!el || mapRef.current) return
    const { origin: initOrigin, destination: initDest } = initialCoordsRef.current

    const map = L.map(el, {
      center: [initOrigin.lat, initOrigin.lon],
      zoom: 8,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map)

    const originMarker = L.marker([initOrigin.lat, initOrigin.lon], {
      icon: makePinIcon('#3f7cf4', 'A'),
    }).addTo(map)

    const destMarker = L.marker([initDest.lat, initDest.lon], {
      icon: makePinIcon('#17c9c5', 'B'),
    }).addTo(map)

    const line = L.polyline(
      [
        [initOrigin.lat, initOrigin.lon],
        [initDest.lat, initDest.lon],
      ],
      {
        color: '#69a1ff',
        weight: 3,
        dashArray: '7 6',
        opacity: 0.9,
      },
    ).addTo(map)

    map.fitBounds(line.getBounds(), { padding: [44, 44], maxZoom: 12 })

    map.on('click', (ev: L.LeafletMouseEvent) => {
      const lat = Number(ev.latlng.lat.toFixed(4))
      const lon = Number(ev.latlng.lng.toFixed(4))
      onSelectRef.current(pickTargetRef.current, lat, lon)
    })

    mapRef.current = map
    originMarkerRef.current = originMarker
    destMarkerRef.current = destMarker
    lineRef.current = line

    return () => {
      map.remove()
      mapRef.current = null
      originMarkerRef.current = null
      destMarkerRef.current = null
      lineRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const originMarker = originMarkerRef.current
    const destMarker = destMarkerRef.current
    const line = lineRef.current
    if (!map || !originMarker || !destMarker || !line) return

    if (
      !Number.isFinite(origin.lat) ||
      !Number.isFinite(origin.lon) ||
      !Number.isFinite(destination.lat) ||
      !Number.isFinite(destination.lon)
    ) {
      return
    }

    originMarker.setLatLng([origin.lat, origin.lon])
    destMarker.setLatLng([destination.lat, destination.lon])
    line.setLatLngs([
      [origin.lat, origin.lon],
      [destination.lat, destination.lon],
    ])
    map.fitBounds(line.getBounds(), { padding: [44, 44], maxZoom: 13 })
  }, [origin.lat, origin.lon, destination.lat, destination.lon])

  return <div ref={containerRef} className="dogo-map" aria-label="Interactive OpenStreetMap route map" />
}

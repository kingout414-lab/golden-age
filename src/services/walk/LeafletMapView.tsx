import { useEffect, useRef, useState } from 'react'
import { AlertCircle, LoaderCircle, MapPin, RotateCw } from 'lucide-react'
import type { WalkPoint, WalkRoute } from './providers'
import { loadLeaflet } from './leafletRuntime'
import type { LeafletApi, LeafletMap } from './leafletRuntime'

type Props = {
  origin: WalkPoint | null
  destination: WalkPoint | null
  livePosition?: WalkPoint | null
  route?: WalkRoute | null
  routes?: WalkRoute[]
  selectedRouteId?: string | null
  onRouteSelect?: (routeId: string) => void
  trackPoints?: Array<[number, number]>
  center?: WalkPoint | null
  interactive?: boolean
  onMapSelect: (point: WalkPoint) => void
}

const fallbackCenter: WalkPoint = { label: '서울', lat: 37.5663, lon: 126.9779 }

export default function LeafletMapView({ origin, destination, livePosition = null, route = null, routes = [], selectedRouteId = null, onRouteSelect, trackPoints = [], center = null, interactive = true, onMapSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const leafletRef = useRef<LeafletApi | null>(null)
  const layerRef = useRef<ReturnType<LeafletApi['layerGroup']> | null>(null)
  const selectRef = useRef(onMapSelect)
  const interactiveRef = useRef(interactive)
  const routeSelectRef = useRef(onRouteSelect)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [ready, setReady] = useState(false)
  selectRef.current = onMapSelect
  interactiveRef.current = interactive
  routeSelectRef.current = onRouteSelect

  useEffect(() => {
    let cancelled = false
    setLoading(true); setError(''); setReady(false)
    loadLeaflet().then((leaflet) => {
      if (cancelled || !containerRef.current) return
      leafletRef.current = leaflet
      const initial = center ?? origin ?? fallbackCenter
      const map = leaflet.map(containerRef.current, { zoomControl: true, scrollWheelZoom: true }).setView([initial.lat, initial.lon], 14)
      leaflet.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>',
      }).addTo(map)
      const layers = leaflet.layerGroup().addTo(map) as ReturnType<LeafletApi['layerGroup']>
      mapRef.current = map; layerRef.current = layers
      map.on('click', (event) => {
        if (interactiveRef.current) selectRef.current({ label: `지도에서 선택 (${event.latlng.lat.toFixed(5)}, ${event.latlng.lng.toFixed(5)})`, lat: event.latlng.lat, lon: event.latlng.lng })
      })
      setLoading(false); setReady(true)
    }).catch((reason: unknown) => {
      if (cancelled) return
      setLoading(false); setReady(false); setError(reason instanceof Error ? reason.message : '지도를 불러오지 못했어요.')
    })
    return () => { cancelled = true; mapRef.current?.remove(); mapRef.current = null; layerRef.current = null }
  }, [retry])

  useEffect(() => {
    if (!ready || !mapRef.current || !leafletRef.current || !layerRef.current) return
    const leaflet = leafletRef.current
    const layer = layerRef.current
    layer.clearLayers()
    if (origin) layer.addLayer(makeMarker(leaflet, origin, origin.label === '현재 위치' ? '현재 위치' : '출발', origin.label === '현재 위치' ? 'current' : 'start'))
    if (destination) layer.addLayer(makeMarker(leaflet, destination, '목적지', 'end'))
    if (livePosition) layer.addLayer(makeMarker(leaflet, livePosition, '현재 위치', 'current'))
    const visibleRoutes = routes.length ? routes : route ? [route] : []
    const routeLines = visibleRoutes.filter((candidate) => candidate.points.length > 1).map((candidate) => {
      const selected = candidate.id === selectedRouteId || (!selectedRouteId && candidate.id === route?.id)
      const color = candidate.kind === 'green' ? '#6E8563' : candidate.kind === 'short' ? '#6886B1' : '#A98748'
      const line = leaflet.polyline(candidate.points, { color, weight: selected ? 8 : 5, opacity: selected ? 0.96 : 0.58, lineCap: 'round', lineJoin: 'round', interactive: true })
      line.on('click', (event) => {
        event.originalEvent?.stopPropagation()
        routeSelectRef.current?.(candidate.id)
      })
      layer.addLayer(line)
      return { candidate, line, selected }
    })
    const selectedLine = routeLines.find((item) => item.selected)?.line
    if (selectedLine) selectedLine.bringToFront()
    if (trackPoints.length > 1) layer.addLayer(leaflet.polyline(trackPoints, { color: '#607852', weight: 5, opacity: 0.9, lineCap: 'round', lineJoin: 'round' }))
    if (livePosition) mapRef.current.panTo([livePosition.lat, livePosition.lon])
    else if (selectedLine) {
      mapRef.current.fitBounds(selectedLine.getBounds(), { padding: [32, 32], maxZoom: 16 })
    } else if (routeLines.length) {
      mapRef.current.fitBounds(routeLines[0].line.getBounds(), { padding: [32, 32], maxZoom: 16 })
    } else if (center || destination || origin) {
      const point = center ?? destination ?? origin!
      mapRef.current.panTo([point.lat, point.lon])
    }
  }, [center, destination, livePosition, origin, ready, route, routes, selectedRouteId, trackPoints])

  useEffect(() => {
    if (!ready || !mapRef.current || !containerRef.current) return
    const map = mapRef.current
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [ready])

  return <div className="leaflet-map-wrap">
    <div ref={containerRef} className="leaflet-map" role="application" aria-label="확대, 축소, 이동할 수 있는 OpenStreetMap 지도" />
    {loading && <div className="leaflet-map-overlay" role="status"><LoaderCircle size={28} className="leaflet-spin" /><strong>OpenStreetMap을 불러오고 있어요</strong></div>}
    {error && <div className="leaflet-map-overlay leaflet-map-overlay--error" role="alert"><span className="leaflet-map-error-icon"><AlertCircle size={23} /></span><strong>{error}</strong><p>인터넷 연결을 확인한 뒤 다시 불러와 주세요.</p><button onClick={() => setRetry((value) => value + 1)}><RotateCw size={17} />지도 다시 불러오기</button></div>}
    {ready && <div className="leaflet-map-help"><MapPin size={15} />눌러 선택 중인 {origin && destination ? '위치' : origin || destination ? '다음 위치' : '출발지'} 지정</div>}
  </div>
}

function makeMarker(leaflet: LeafletApi, point: WalkPoint, label: string, variant: 'start' | 'end' | 'current') {
  const icon = leaflet.divIcon({ className: '', html: `<span class="leaflet-pin leaflet-pin--${variant}"><i></i><b>${escapeHtml(label)}</b></span>`, iconSize: [36, 42], iconAnchor: [18, 38] })
  return leaflet.marker([point.lat, point.lon], { icon, title: `${label}: ${point.label}`, alt: label })
}

function escapeHtml(value: string) { return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char) }

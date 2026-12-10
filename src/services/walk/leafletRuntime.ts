export type LeafletLatLng = { lat: number; lng: number }
export type LeafletLayerEvent = { originalEvent?: { stopPropagation(): void } }
export type LeafletLayerGroup = { clearLayers(): void; addLayer(layer: unknown): void; addTo(map: LeafletMap): unknown }
export type LeafletMap = {
  setView(center: [number, number], zoom: number): LeafletMap
  on(event: 'click', handler: (event: { latlng: LeafletLatLng }) => void): LeafletMap
  off(event: 'click', handler: (event: { latlng: LeafletLatLng }) => void): LeafletMap
  remove(): void
  invalidateSize(): void
  fitBounds(bounds: unknown, options?: { padding?: [number, number]; maxZoom?: number }): void
  panTo(point: [number, number]): void
}

type LeafletApi = {
  map(element: HTMLElement, options?: Record<string, unknown>): LeafletMap
  tileLayer(url: string, options: Record<string, unknown>): { addTo(map: LeafletMap): unknown }
  layerGroup(): LeafletLayerGroup
  marker(point: [number, number], options: { icon: unknown; title: string; alt: string }): unknown
  divIcon(options: { className: string; html: string; iconSize: [number, number]; iconAnchor: [number, number] }): unknown
  polyline(points: Array<[number, number]>, options: Record<string, unknown>): { addTo(map: LeafletMap): unknown; getBounds(): unknown; on(event: 'click', handler: (event: LeafletLayerEvent) => void): unknown; bringToFront(): unknown }
}

export type { LeafletApi }

declare global { interface Window { L?: LeafletApi } }

let leafletPromise: Promise<LeafletApi> | null = null
const leafletVersion = '1.9.4'

export function loadLeaflet(): Promise<LeafletApi> {
  if (window.L) return Promise.resolve(window.L)
  if (leafletPromise) return leafletPromise

  leafletPromise = new Promise((resolve, reject) => {
    const cssHref = `https://unpkg.com/leaflet@${leafletVersion}/dist/leaflet.css`
    if (!document.querySelector(`link[href="${cssHref}"]`)) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'; link.href = cssHref
      document.head.append(link)
    }

    const scriptSrc = `https://unpkg.com/leaflet@${leafletVersion}/dist/leaflet.js`
    const existingScript = document.querySelector<HTMLScriptElement>(`script[src="${scriptSrc}"]`)
    const script = existingScript ?? document.createElement('script')
    const finish = () => {
      if (window.L) resolve(window.L)
      else { leafletPromise = null; reject(new Error('Leaflet 지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.')) }
    }
    script.addEventListener('load', finish, { once: true })
    script.addEventListener('error', () => { leafletPromise = null; reject(new Error('Leaflet 지도 라이브러리를 불러오지 못했어요. 다시 시도해 주세요.')) }, { once: true })
    if (!existingScript) { script.src = scriptSrc; script.async = true; document.head.append(script) }
    else if (window.L) resolve(window.L)
  })
  return leafletPromise
}

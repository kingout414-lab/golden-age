export type WalkPoint = { label: string; lat: number; lon: number }
export type WeatherReading = { temperature: number; description: string; code: number; windSpeed: number; rainProbabilityNext6h?: number | null; forecastCodeNext6h?: number | null }
export type PlaceSearchResult = WalkPoint & { id: string; address: string; category: string; placeUrl: string }
export type WalkRouteKind = 'comfort' | 'green' | 'short'
export type WalkRoute = { id: string; kind: WalkRouteKind; title: string; description: string; label: string; distanceMeters: number; durationSeconds: number; points: Array<[number, number]>; directions: Array<{ guidance: string; distanceMeters: number; durationSeconds: number }>; placeNames: string[]; safetyData: string }

export interface WeatherProvider { current(point: WalkPoint): Promise<WeatherReading> }
export interface RoutingProvider { route(from: WalkPoint, to: WalkPoint): Promise<WalkRoute>; recommend(from: WalkPoint, to: WalkPoint): Promise<WalkRoute[]> }

export const openMeteoWeather: WeatherProvider = {
  async current(point) {
    const url = new URL('https://api.open-meteo.com/v1/forecast')
    url.search = new URLSearchParams({ latitude: String(point.lat), longitude: String(point.lon), current: 'temperature_2m,weather_code,wind_speed_10m', hourly: 'precipitation_probability,weather_code', forecast_days: '1', timezone: 'auto' }).toString()
    const response = await fetch(url)
    if (!response.ok) throw new Error('날씨 정보를 가져오지 못했어요.')
    const data = await response.json() as { current?: { time?: string; temperature_2m?: number; weather_code?: number; wind_speed_10m?: number }; hourly?: { time?: string[]; precipitation_probability?: Array<number | null>; weather_code?: Array<number | null> } }
    const current = data.current
    if (!current || current.temperature_2m == null || current.weather_code == null) throw new Error('날씨 응답을 확인할 수 없어요.')
    const currentIndex = current.time ? data.hourly?.time?.indexOf(current.time) ?? -1 : -1
    const nextHours = currentIndex >= 0 ? Array.from({ length: 6 }, (_, offset) => currentIndex + offset).filter((index) => index < (data.hourly?.time?.length ?? 0)) : []
    const rainValues = nextHours.map((index) => data.hourly?.precipitation_probability?.[index]).filter((value): value is number => typeof value === 'number')
    const weatherCodes = nextHours.map((index) => data.hourly?.weather_code?.[index]).filter((value): value is number => typeof value === 'number')
    const forecastCodeNext6h = weatherCodes.find((code) => [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) ?? null
    return { temperature: current.temperature_2m, description: describeWeather(current.weather_code), code: current.weather_code, windSpeed: current.wind_speed_10m ?? 0, rainProbabilityNext6h: rainValues.length ? Math.max(...rainValues) : null, forecastCodeNext6h }
  },
}

type OsrmRoute = { distance?: number; duration?: number; geometry?: { coordinates?: Array<[number, number]> }; legs?: Array<{ steps?: Array<{ distance?: number; duration?: number; name?: string; maneuver?: { type?: string; modifier?: string } }> }> }
type OsrmPayload = { code?: string; message?: string; routes?: OsrmRoute[]; waypoints?: Array<{ distance?: number }> }

let lastFootRequestAt = 0
async function waitForFootRateLimit() {
  const wait = Math.max(0, 1050 - (Date.now() - lastFootRequestAt))
  if (wait) await new Promise((resolve) => window.setTimeout(resolve, wait))
  lastFootRequestAt = Date.now()
}

async function getFootRoutes(points: WalkPoint[], alternatives: boolean): Promise<{ routes: WalkRoute[]; snapDistance?: number }> {
  await waitForFootRateLimit()
  const coordinates = points.map((point) => `${point.lon},${point.lat}`).join(';')
  const url = new URL(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coordinates}`)
  url.search = new URLSearchParams({ overview: 'full', geometries: 'geojson', steps: 'true', alternatives: alternatives ? '3' : 'false' }).toString()
  const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) })
  const payload = await response.json().catch(() => ({})) as OsrmPayload
  if (!response.ok || payload.code !== 'Ok' || !payload.routes?.length) throw new Error(payload.message || '보행 경로를 찾지 못했어요. 지도에서 가까운 두 장소를 다시 선택해 주세요.')
  const routes = payload.routes.map((route, index) => {
    const coordinates = (route.geometry?.coordinates ?? []).filter(([lon, lat]) => Number.isFinite(lat) && Number.isFinite(lon))
    const mapPoints = coordinates.map(([lon, lat]) => [lat, lon] as [number, number])
    if (mapPoints.length < 2) return null
    const steps = (route.legs ?? []).flatMap((leg) => leg.steps ?? [])
    const directions = steps.filter((step) => step.distance && step.distance > 0).map((step) => ({ guidance: describeManeuver(step.maneuver?.type, step.maneuver?.modifier, step.name), distanceMeters: step.distance ?? 0, durationSeconds: step.duration ?? 0 }))
    const placeNames = [...new Set(steps.map((step) => step.name?.trim()).filter((name): name is string => Boolean(name)))].slice(0, 4)
    return { id: `osrm-${index}`, kind: 'comfort' as WalkRouteKind, title: '도보 경로', description: 'OpenStreetMap 보행 네트워크를 따라가는 실제 보행 경로예요.', label: '도보 · OpenStreetMap', distanceMeters: route.distance ?? 0, durationSeconds: route.duration ?? 0, points: mapPoints, directions, placeNames, safetyData: '가로등·범죄·실시간 보행량 데이터 미연결 · 안전 평가 불가' }
  }).filter((route): route is WalkRoute => Boolean(route))
  return { routes, snapDistance: payload.waypoints?.[1]?.distance }
}

type GreenSpace = WalkPoint & { id: string; tags: Record<string, string> }
async function findNearbyGreenSpace(from: WalkPoint, to: WalkPoint): Promise<GreenSpace | null> {
  const lat = (from.lat + to.lat) / 2
  const lon = (from.lon + to.lon) / 2
  const query = `[out:json][timeout:15];(nwr(around:1200,${lat},${lon})["leisure"~"^(park|garden|recreation_ground)$"]["access"!="private"]["access"!="no"];nwr(around:1200,${lat},${lon})["natural"~"^(wood|grassland)$"]["access"!="private"]["access"!="no"];nwr(around:1200,${lat},${lon})["landuse"~"^(forest|meadow)$"]["access"!="private"]["access"!="no"]);out center 20;`
  const url = new URL('https://overpass-api.de/api/interpreter')
  url.searchParams.set('data', query)
  const response = await fetch(url, { headers: { Accept: 'application/json' }, referrerPolicy: 'origin', signal: AbortSignal.timeout(18000) })
  if (!response.ok) throw new Error(`OpenStreetMap 녹지 검색 오류 (${response.status})`)
  const payload = await response.json() as { elements?: Array<{ type?: string; id?: number; lat?: number; lon?: number; center?: { lat?: number; lon?: number }; tags?: Record<string, string> }> }
  const features = (payload.elements ?? []).map((item) => {
    const point = item.center ?? item
    const tags = item.tags ?? {}
    const label = tags['name:ko'] || tags.name || tags.leisure || tags.natural || tags.landuse
    if (!label || point.lat == null || point.lon == null) return null
    return { label, lat: point.lat, lon: point.lon, tags, id: `${item.type ?? 'osm'}-${item.id ?? ''}` }
  }).filter((feature): feature is GreenSpace => Boolean(feature))
  return features.sort((a, b) => haversineKm(a, { lat, lon }) - haversineKm(b, { lat, lon }))[0] ?? null
}

function routeViaGreenSpace(route: WalkRoute, green: GreenSpace): WalkRoute {
  return { ...route, id: 'green', kind: 'green', title: '여유로운 산책 코스', description: `${green.label} 주변 OSM 녹지 지점을 경유하도록 계산했어요.`, placeNames: [green.label, ...route.placeNames].slice(0, 4), label: '공원·녹지 경유 · OSM 도보망' }
}

/** FOSSGIS' public OSRM instance with its dedicated pedestrian profile. */
export const openStreetMapWalkingRoutes: RoutingProvider = {
  async route(from, to) {
    const { routes } = await getFootRoutes([from, to], false)
    return routes[0]
  },
  async recommend(from, to) {
    const [{ routes: baseRoutes }, greenSpace] = await Promise.all([
      getFootRoutes([from, to], true),
      findNearbyGreenSpace(from, to).catch(() => null),
    ])
    const recommendations: WalkRoute[] = []
    const sortedByDistance = [...baseRoutes].sort((a, b) => a.distanceMeters - b.distanceMeters)
    if (baseRoutes.length) {
      const comfort = baseRoutes.length > 1 ? [...baseRoutes].sort((a, b) => b.durationSeconds - a.durationSeconds)[0] : baseRoutes[0]
      recommendations.push({ ...comfort, id: 'comfort', kind: 'comfort', title: '편안한 산책 코스', description: 'OSRM 보행 후보 중 여유 시간을 두고 걸을 수 있는 경로예요.' })
      const short = sortedByDistance[0]
      if (short && short.id !== comfort.id) recommendations.push({ ...short, id: 'short', kind: 'short', title: '짧은 산책 코스', description: '반환된 보행 후보 중 거리가 가장 짧아요.' })
      else if (short && recommendations.length === 0) recommendations.push({ ...short, id: 'short', kind: 'short', title: '짧은 산책 코스', description: '반환된 보행 후보 중 거리가 가장 짧아요.' })
    }
    if (greenSpace) {
      try {
        const { routes: greenRoutes, snapDistance } = await getFootRoutes([from, greenSpace, to], false)
        const greenRoute = greenRoutes[0]
        const shortest = sortedByDistance[0]
        if (greenRoute && (snapDistance ?? 0) < 150 && (!shortest || greenRoute.distanceMeters <= shortest.distanceMeters * 1.8)) recommendations.unshift(routeViaGreenSpace(greenRoute, greenSpace))
      } catch { /* Keep the park option unavailable instead of drawing a made-up path. */ }
    }
    return recommendations
  },
}

type PhotonFeature = { type: 'Feature'; geometry?: { coordinates?: [number, number] }; properties?: Record<string, string | number | undefined> }
const photonCache = new Map<string, PlaceSearchResult[] | string>()
let lastPhotonRequestAt = 0

async function photonFetch(url: URL) {
  const wait = Math.max(0, 1000 - (Date.now() - lastPhotonRequestAt))
  if (wait) await new Promise((resolve) => window.setTimeout(resolve, wait))
  lastPhotonRequestAt = Date.now()
  let response: Response
  try {
    response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000) })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') throw new Error('Photon 장소 검색 응답 시간이 초과됐어요. 잠시 후 다시 시도해 주세요.')
    if (error instanceof TypeError) throw new Error('Photon 요청이 완료되지 않았어요. 인터넷 연결, 브라우저의 네트워크 제한, Photon 서버 상태를 확인해 주세요.')
    throw error
  }
  if (!response.ok) {
    const problem = await response.json().catch(() => ({})) as { message?: string; error?: string }
    const detail = problem.message || problem.error
    throw new Error(`Photon 장소 검색 오류 (${response.status})${detail ? `: ${detail}` : ''}`)
  }
  return response.json() as Promise<{ features?: PhotonFeature[] }>
}

export async function searchPlaces(query: string, center?: WalkPoint): Promise<PlaceSearchResult[]> {
  const key = `search:${query.trim().toLocaleLowerCase('ko-KR')}:${center ? `${center.lat.toFixed(2)},${center.lon.toFixed(2)}` : ''}`
  const cached = photonCache.get(key)
  if (Array.isArray(cached)) return cached
  const url = new URL('https://photon.komoot.io/api/')
  url.searchParams.set('q', query.trim()); url.searchParams.set('limit', '6')
  if (center) { url.searchParams.set('lat', String(center.lat)); url.searchParams.set('lon', String(center.lon)); url.searchParams.set('zoom', '12') }
  const data = await photonFetch(url)
  const results = (data.features ?? []).flatMap((feature, index) => {
    const coords = feature.geometry?.coordinates
    if (!coords || !coords.every(Number.isFinite)) return []
    const props = feature.properties ?? {}
    const label = String(props.name ?? props.street ?? props.city ?? query)
    const address = [props.housenumber, props.street, props.locality, props.district, props.city, props.state, props.postcode]
      .filter((value): value is string | number => (typeof value === 'string' || typeof value === 'number') && Boolean(value)).join(' ')
    return [{ id: String(props.osm_id ?? `${label}-${index}`), label, lat: coords[1], lon: coords[0], address, category: String(props.osm_value ?? ''), placeUrl: '' }]
  })
  photonCache.set(key, results)
  return results
}

export async function reversePlace(point: WalkPoint): Promise<string> {
  const key = `reverse:${point.lat.toFixed(5)},${point.lon.toFixed(5)}`
  const cached = photonCache.get(key)
  if (typeof cached === 'string') return cached
  const url = new URL('https://photon.komoot.io/reverse')
  url.searchParams.set('lat', String(point.lat)); url.searchParams.set('lon', String(point.lon))
  const data = await photonFetch(url)
  const props = data.features?.[0]?.properties ?? {}
  const label = [props.name, props.street, props.housenumber].filter((value): value is string | number => typeof value === 'string' || typeof value === 'number').join(' ')
  const result = label || `${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}`
  photonCache.set(key, result)
  return result
}

export function getBrowserLocation(): Promise<WalkPoint> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('이 브라우저에서는 현재 위치를 사용할 수 없어요.'))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ label: '현재 위치', lat: coords.latitude, lon: coords.longitude }),
      (error) => reject(new Error(error.code === error.PERMISSION_DENIED ? '위치 권한이 꺼져 있어요. 아래에서 위치를 직접 설정해 주세요.' : '위치를 확인하지 못했어요. 장소를 직접 검색해 주세요.')),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    )
  })
}

export const manualAreas: WalkPoint[] = [
  { label: '서울시청 주변 (위치 예시)', lat: 37.5663, lon: 126.9779 },
  { label: '부산시청 주변 (위치 예시)', lat: 35.1796, lon: 129.0756 },
  { label: '대구시청 주변 (위치 예시)', lat: 35.8714, lon: 128.6014 },
  { label: '광주시청 주변 (위치 예시)', lat: 35.1601, lon: 126.8514 },
  { label: '대전시청 주변 (위치 예시)', lat: 36.3504, lon: 127.3845 },
]

export function haversineKm(a: Pick<WalkPoint, 'lat' | 'lon'>, b: Pick<WalkPoint, 'lat' | 'lon'>) {
  const radians = (degrees: number) => degrees * Math.PI / 180
  const dLat = radians(b.lat - a.lat)
  const dLon = radians(b.lon - a.lon)
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
}

function describeManeuver(type = '', modifier = '', road = '') {
  const turns: Record<string, string> = { left: '왼쪽으로', right: '오른쪽으로', straight: '직진', slight_left: '왼쪽으로 살짝', slight_right: '오른쪽으로 살짝', uturn: '돌아서' }
  const action = type === 'depart' ? '출발하세요' : type === 'arrive' ? '목적지에 도착했어요' : `${turns[modifier] ?? '계속'} 이동하세요`
  return road ? `${road}에서 ${action}` : action
}

function describeWeather(code: number) {
  if (code === 0) return '맑음'
  if ([1, 2].includes(code)) return '대체로 맑음'
  if (code === 3) return '흐림'
  if ([45, 48].includes(code)) return '안개'
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return '비'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return '눈'
  if ([95, 96, 99].includes(code)) return '뇌우'
  return '날씨 확인'
}

export function weatherAdvice(weather: WeatherReading) {
  if ([95, 96, 99].includes(weather.code)) return '천둥·번개가 예상돼요. 산책을 미루고 실내 체조를 권해요.'
  if ((weather.rainProbabilityNext6h ?? 0) >= 60) return `다음 6시간 안에 비가 올 가능성이 높아요(${Math.round(weather.rainProbabilityNext6h!)}%). 실외 산책을 미루고 실내 체조를 권해요.`
  if ((weather.rainProbabilityNext6h ?? 0) >= 35) return `다음 6시간 안에 비가 올 수 있어요(${Math.round(weather.rainProbabilityNext6h!)}%). 외출 전 날씨를 다시 확인하고 미끄럼에 주의해 주세요.`
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(weather.code)) return '비나 이슬비가 오거나 올 수 있어요. 미끄러질 수 있으니 산책을 미루고 실내 체조를 권해요.'
  if ([45, 48].includes(weather.code)) return '안개로 시야가 흐릴 수 있어요. 산책을 미루거나 밝고 익숙한 길에서 천천히 걸어 주세요.'
  if ([71, 73, 75, 77, 85, 86].includes(weather.code)) return '눈이나 진눈깨비가 예상돼요. 길이 미끄러울 수 있어 외출을 미루는 편이 좋아요.'
  if (weather.temperature >= 33) return '폭염에 가까운 더위예요. 산책을 미루고 시원한 실내에서 쉬어 주세요.'
  if (weather.temperature >= 30) return '더운 날씨예요. 산책을 미루거나 가장 서늘한 시간에 짧게 걷고 물을 챙기세요.'
  if (weather.temperature <= 0) return '영하의 추위예요. 산책을 미루거나 따뜻한 옷을 입고 짧게 걸어 주세요.'
  if (weather.temperature <= 3) return '추운 날씨예요. 따뜻하게 입고 무리하지 말고, 실내 체조도 고려해 주세요.'
  if (weather.windSpeed >= 35) return '바람이 매우 강해요. 균형을 잃을 수 있으니 산책을 미루고 실내에서 활동해 주세요.'
  if (weather.windSpeed >= 25) return '바람이 강한 편이에요. 체감온도와 보행 상태를 살피고 짧게 걸어 주세요.'
  return '무리하지 말고 편안한 속도로 걸어 보세요. 날씨 정보만으로 안전을 보장할 수는 없어요.'
}

export function formatDistance(km: number) { return km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km` }

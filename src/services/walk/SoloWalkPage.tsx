import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import type { CSSProperties } from 'react'
import { AlertTriangle, ArrowLeft, Check, CloudSun, Footprints, LocateFixed, MapPin, Navigation, RotateCw, Search, ShieldCheck, Square, Timer, Wind, HeartPulse, Clock3, Phone, Trees } from 'lucide-react'
import { Card } from '../../components/Card'
import { clearLocalCatWalkContext, updateLocalCatWalkContext } from '../localCatReply'
import LeafletMapView from './LeafletMapView'
import { formatDistance, getBrowserLocation, haversineKm, manualAreas, openMeteoWeather, openStreetMapWalkingRoutes, reversePlace, searchPlaces as searchMapPlaces, weatherAdvice } from './providers'
import type { PlaceSearchResult, WalkRoute, WalkPoint, WeatherReading } from './providers'

type Props = { navigate: (path: string) => void }
type Endpoint = 'origin' | 'destination'
const formatDuration = (seconds: number) => `${Math.max(1, Math.round(seconds / 60))}분`
const routeColors = { comfort: '#A98748', green: '#6E8563', short: '#6886B1' } as const

export default function SoloWalkPage({ navigate }: Props) {
  const [origin, setOrigin] = useState<WalkPoint | null>(null)
  const [destination, setDestination] = useState<WalkPoint | null>(null)
  const [selectedEndpoint, setSelectedEndpoint] = useState<Endpoint>('origin')
  const [mapCenter, setMapCenter] = useState<WalkPoint | null>(null)
  const [searchText, setSearchText] = useState('')
  const [results, setResults] = useState<PlaceSearchResult[]>([])
  const [locationMessage, setLocationMessage] = useState('현재 위치를 사용하거나 지도에서 출발지를 선택해 주세요.')
  const [searchMessage, setSearchMessage] = useState('')
  const [manualAreaIndex, setManualAreaIndex] = useState('')
  const [loadingLocation, setLoadingLocation] = useState(false)
  const [loadingSearch, setLoadingSearch] = useState(false)
  const [weather, setWeather] = useState<WeatherReading | null>(null)
  const [weatherMessage, setWeatherMessage] = useState('출발지를 설정하면 날씨를 확인해요.')
  const [recommendations, setRecommendations] = useState<WalkRoute[]>([])
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null)
  const [routeCountMessage, setRouteCountMessage] = useState('')
  const [routeLoading, setRouteLoading] = useState(false)
  const [routeError, setRouteError] = useState('')
  const [running, setRunning] = useState(false)
  const [starting, setStarting] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [trackingError, setTrackingError] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [walkedKm, setWalkedKm] = useState(0)
  const [livePosition, setLivePosition] = useState<WalkPoint | null>(null)
  const [trackPoints, setTrackPoints] = useState<Array<[number, number]>>([])
  const watchIdRef = useRef<number | null>(null)
  const previousPointRef = useRef<WalkPoint | null>(null)
  const routeRequestRef = useRef(0)
  const route = recommendations.find((candidate) => candidate.id === selectedRouteId) ?? null
  const gpsReadyToStart = Boolean(origin && destination && route)

  useEffect(() => () => clearLocalCatWalkContext(), [])
  useEffect(() => {
    updateLocalCatWalkContext({ origin: origin?.label ?? null, destination: destination?.label ?? null, route, weather, walking: running, elapsedSeconds: elapsed, walkedKm })
  }, [destination, elapsed, origin, route, running, walkedKm, weather])

  useEffect(() => {
    if (!origin) { setWeather(null); setWeatherMessage('출발지를 설정하면 날씨를 확인해요.'); return }
    let cancelled = false
    setWeatherMessage('실시간 날씨를 확인하고 있어요…')
    openMeteoWeather.current(origin).then((reading) => {
      if (cancelled) return
      setWeather(reading); setWeatherMessage('Open-Meteo 실시간 관측·예보')
    }).catch(() => {
      if (cancelled) return
      setWeather(null); setWeatherMessage('날씨 API에 연결할 수 없어요. 산책 전 기상 상황을 직접 확인해 주세요.')
    })
    return () => { cancelled = true }
  }, [origin])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [running])

  useEffect(() => {
    if (!running) return
    if (!navigator.geolocation) { setTrackingError('이 브라우저는 GPS 위치 추적을 지원하지 않아 산책 기록을 시작할 수 없어요.'); setRunning(false); return }
    watchIdRef.current = navigator.geolocation.watchPosition(({ coords }) => {
      if (coords.accuracy > 100) { setTrackingError('GPS 위치가 아직 정확하지 않아요. 잠시 열린 곳에서 기다려 주세요.'); return }
      const point = { label: '현재 위치', lat: coords.latitude, lon: coords.longitude }
      const previous = previousPointRef.current
      if (previous) {
        const stepDistance = haversineKm(previous, point)
        if (stepDistance > 0 && stepDistance < .15) {
          setWalkedKm((distance) => distance + stepDistance)
          setTrackPoints((points) => [...points.slice(-499), [point.lat, point.lon]])
        }
      } else setTrackPoints((points) => [...points, [point.lat, point.lon]])
      previousPointRef.current = point
      setLivePosition(point); setTrackingError('')
    }, (error) => {
      const message = error.code === error.PERMISSION_DENIED ? '위치 권한이 해제되어 산책 기록을 멈췄어요.' : 'GPS 위치를 확인할 수 없어 산책 기록을 멈췄어요.'
      setTrackingError(message); setRunning(false)
    }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 })
    return () => {
      if (watchIdRef.current != null) navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
    }
  }, [running])

  useEffect(() => () => { routeRequestRef.current += 1 }, [])

  const requestRoute = async (from: WalkPoint, to: WalkPoint, reset = false) => {
    const requestId = ++routeRequestRef.current
    if (reset) { setRecommendations([]); setSelectedRouteId(null); setRouteCountMessage('') }
    setRouteLoading(true); setRouteError('')
    try {
      const result = await openStreetMapWalkingRoutes.recommend(from, to)
      if (requestId !== routeRequestRef.current) return
      setRecommendations(result)
      setSelectedRouteId(result[0]?.id ?? null)
      setRouteCountMessage(result.length < 3 ? `보행 경로 서버가 서로 다른 경로 ${result.length}개를 반환했어요. 없는 경로는 만들어 표시하지 않았습니다.` : '실제 보행 경로 후보 3개를 비교합니다.')
      if (!result.length) setRouteError('보행 경로 후보를 찾지 못했어요. 출발지와 목적지를 다시 확인해 주세요.')
    } catch (error) {
      if (requestId !== routeRequestRef.current) return
      setRouteError(error instanceof Error ? error.message : '도보 경로를 조회하지 못했어요.')
    } finally {
      if (requestId === routeRequestRef.current) setRouteLoading(false)
    }
  }

  const updateEndpoint = (point: WalkPoint, endpoint: Endpoint, message?: string) => {
    const nextOrigin = endpoint === 'origin' ? point : origin
    const nextDestination = endpoint === 'destination' ? point : destination
    if (endpoint === 'origin') { setOrigin(point); setManualAreaIndex('') }
    else setDestination(point)
    setMapCenter(point); setResults([]); setRouteError(''); setRecommendations([]); setSelectedRouteId(null); setRouteCountMessage('')
    setLocationMessage(message ?? (endpoint === 'origin' ? '출발지를 설정했어요.' : '목적지를 설정했어요.'))
    if (nextOrigin && nextDestination) void requestRoute(nextOrigin, nextDestination, true)
    else { routeRequestRef.current += 1; setRouteLoading(false) }
  }

  const useCurrentLocation = async () => {
    setLoadingLocation(true); setLocationMessage('현재 위치 접근 권한을 확인하고 있어요…')
    try {
      const point = await getBrowserLocation()
      updateEndpoint(point, 'origin', '현재 위치를 출발지로 설정했어요. 좌표는 지도, 보행 경로, 날씨 조회에 전달됩니다.')
    } catch (error) { setLocationMessage(error instanceof Error ? error.message : '현재 위치를 확인하지 못했어요.') }
    finally { setLoadingLocation(false) }
  }

  const handleSearchPlaces = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (searchText.trim().length < 2) { setSearchMessage('장소 이름을 두 글자 이상 입력해 주세요.'); return }
    setLoadingSearch(true); setSearchMessage('OpenStreetMap 장소를 검색하고 있어요…')
    try {
      const found = await searchMapPlaces(searchText.trim(), origin ?? undefined)
      setResults(found); setSearchMessage(found.length ? `OpenStreetMap 장소 검색 결과 ${found.length}곳이에요.` : '검색 결과가 없어요. 다른 장소 이름을 입력해 주세요.')
    } catch (error) { setResults([]); setSearchMessage(error instanceof Error ? error.message : '장소 검색에 실패했어요.') }
    finally { setLoadingSearch(false) }
  }

  const setManualArea = (event: ChangeEvent<HTMLSelectElement>) => {
    const index = event.target.value
    setManualAreaIndex(index)
    const point = manualAreas[Number(index)]
    if (point) updateEndpoint(point, 'origin', `${point.label}으로 설정했어요. 테스트 위치 예시입니다.`)
  }

  const selectOnMap = async (point: WalkPoint) => {
    const endpoint = selectedEndpoint
    setMapCenter(point); setLocationMessage('선택한 지점의 장소 정보를 확인하고 있어요…')
    try {
      const address = await reversePlace(point)
      updateEndpoint({ ...point, label: address }, endpoint, `${address}을(를) ${endpoint === 'origin' ? '출발지' : '목적지'}로 설정했어요.`)
    } catch {
      updateEndpoint(point, endpoint, `지도 좌표를 ${endpoint === 'origin' ? '출발지' : '목적지'}로 설정했어요. 주소 이름은 확인하지 못했습니다.`)
    }
  }

  const resetRoute = () => {
    routeRequestRef.current += 1
    setOrigin(null); setDestination(null); setRecommendations([]); setSelectedRouteId(null); setRouteCountMessage(''); setRouteError(''); setRouteLoading(false)
    setMapCenter(null); setResults([]); setSearchText(''); setManualAreaIndex(''); setSelectedEndpoint('origin')
    setLocationMessage('현재 위치를 사용하거나 지도에서 출발지를 선택해 주세요.')
  }

  const startWalk = async () => {
    if (!gpsReadyToStart || !origin) return
    setStarting(true); setTrackingError('')
    try {
      const point = await getBrowserLocation()
      const gap = haversineKm(point, origin)
      if (gap > .3) {
        setLivePosition(point); setMapCenter(point)
        setTrackingError(`현재 위치가 선택한 출발지에서 ${formatDistance(gap)} 떨어져 있어요. 현재 위치를 출발지로 다시 설정한 뒤 시작해 주세요.`)
        setStarting(false); return
      }
      setLivePosition(point); setMapCenter(point); previousPointRef.current = point; setTrackPoints([[point.lat, point.lon]])
      setElapsed(0); setWalkedKm(0); setCompleted(false); setRunning(true)
    } catch (error) {
      setTrackingError(error instanceof Error ? `GPS 위치 접근이 필요해요. ${error.message}` : 'GPS 위치 접근이 필요해 산책 기록을 시작할 수 없어요.')
    } finally { setStarting(false) }
  }

  const finishWalk = () => {
    setRunning(false); setCompleted(true)
    if (watchIdRef.current != null) navigator.geolocation?.clearWatch(watchIdRef.current)
    watchIdRef.current = null; previousPointRef.current = null
  }

  const timeLabel = `${Math.floor(elapsed / 60)}분 ${String(elapsed % 60).padStart(2, '0')}초`
  const localHour = new Date().getHours()
  const isNight = localHour < 6 || localHour >= 19

  return <div className="walk-prototype">
    <div className="walk-page-top"><button className="walk-back" onClick={() => navigate('/app/walk')}><ArrowLeft size={20} /> 산책 방식</button><span className="prototype-label">혼자하기</span></div>
    <header className="walk-intro"><span className="service-eyebrow">SAFE WALK, AT YOUR PACE</span><h1>안전 산책 준비</h1><p>출발지와 목적지를 정하고, 내 속도에 맞춰 걸어 보세요.</p></header>

    <div className="walk-solo-layout walk-solo-layout--leaflet">
      <section className="walk-map-column">
        <Card className="walk-location-card">
          <div className="walk-card-title"><span className="walk-round-icon"><LocateFixed size={22} /></span><div><h2>출발 위치</h2><p>{origin?.label ?? '아직 설정하지 않았어요'}</p></div></div>
          <button className="service-button" onClick={useCurrentLocation} disabled={loadingLocation || running}><LocateFixed size={19} />{loadingLocation ? '위치 확인 중…' : '현재 위치 사용'}</button>
          <label className="walk-field-label" htmlFor="manual-area">또는 테스트용 위치 예시</label>
          <select id="manual-area" value={manualAreaIndex} onChange={setManualArea}><option value="" disabled>시·도 중심 위치 예시 선택</option>{manualAreas.map((area, index) => <option key={area.label} value={index}>{area.label}</option>)}</select>
          <p className="walk-inline-note" role="status">{locationMessage}</p>
          <form className="walk-search-form" onSubmit={handleSearchPlaces}><label className="walk-field-label" htmlFor="place-search">장소 검색</label><div><input id="place-search" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="예: 서울숲, 주민센터" /><button aria-label="장소 검색" disabled={loadingSearch}><Search size={20} /></button></div></form>
          <p className="walk-provider-label">OpenStreetMap 데이터 기반 장소 검색 (Photon)</p>
          {searchMessage && <p className="walk-inline-note" role="status">{searchMessage}</p>}
          {results.length > 0 && <ul className="walk-search-results walk-place-search-results">{results.map((place) => <li key={place.id}><span><strong>{place.label}</strong><small>{place.address || place.category}</small><small>위도 {place.lat.toFixed(5)} · 경도 {place.lon.toFixed(5)}</small></span><div><button onClick={() => updateEndpoint(place, 'origin', `${place.label}을(를) 출발지로 설정했어요.`)}>출발</button><button onClick={() => updateEndpoint(place, 'destination', `${place.label}을(를) 목적지로 설정했어요.`)}>목적지</button></div></li>)}</ul>}
          {destination && <div className="walk-destination"><MapPin size={18} /><span><small>목적지</small>{destination.label}</span><button onClick={() => { setDestination(null); setRecommendations([]); setSelectedRouteId(null); setRouteCountMessage(''); setRouteError(''); setRouteLoading(false); routeRequestRef.current += 1 }}>지우기</button></div>}
        </Card>

        <Card className="walk-map-card walk-leaflet-card">
          <div className="walk-map-heading"><div><h2><Navigation size={20} /> 산책 지도</h2><p>지도를 드래그하거나 확대·축소할 수 있어요.</p></div><span className="leaflet-map-brand">OPENSTREETMAP</span></div>
          <div className="walk-endpoint-switch" role="group" aria-label="지도 선택 위치"><span>지도에서 선택할 위치</span><button className={selectedEndpoint === 'origin' ? 'is-selected' : ''} onClick={() => setSelectedEndpoint('origin')}>출발지</button><button className={selectedEndpoint === 'destination' ? 'is-selected' : ''} onClick={() => setSelectedEndpoint('destination')}>목적지</button></div>
          <LeafletMapView origin={origin} destination={destination} routes={recommendations} selectedRouteId={selectedRouteId} onRouteSelect={setSelectedRouteId} livePosition={running ? livePosition : null} trackPoints={running ? trackPoints : []} center={mapCenter} interactive={!running} onMapSelect={selectOnMap} />
          <p className="walk-map-attribution">지도·경로: © OpenStreetMap contributors · 도보 길찾기: OSRM 보행 프로필</p>
          {origin && destination && <div className="walk-route-toolbar"><div><strong>추천 도보 경로</strong><small>보행 네트워크에서 반환된 실제 후보만 표시합니다.</small></div>{routeLoading ? <span className="walk-route-loading"><RotateCw size={16} /> 경로 비교 중</span> : <button className="walk-outline-button" onClick={() => void requestRoute(origin, destination, true)}><RotateCw size={16} />다시 찾기</button>}</div>}
          {routeError && <div className="walk-route-error" role="alert"><AlertTriangle size={18} /><span>{routeError}</span><button onClick={() => origin && destination && void requestRoute(origin, destination, true)} disabled={routeLoading}><RotateCw size={16} />다시 시도</button></div>}
          {origin && destination && <>
            <div className="walk-recommendation-list" role="group" aria-label="산책 경로 추천">
              {recommendations.map((candidate) => <button key={candidate.id} type="button" className={`walk-recommendation-card${selectedRouteId === candidate.id ? ' is-selected' : ''}`} style={{ '--walk-route-color': routeColors[candidate.kind] } as CSSProperties} aria-pressed={selectedRouteId === candidate.id} onClick={() => setSelectedRouteId(candidate.id)}>
                <span className="walk-recommendation-card__top"><span className="walk-route-color-dot" /><strong>{candidate.title}</strong>{selectedRouteId === candidate.id && <span className="walk-route-selected-label">선택됨</span>}</span>
                <span className="walk-recommendation-card__stats"><span><Footprints size={17} />{formatDistance(candidate.distanceMeters / 1000)}</span><span><Timer size={17} />약 {formatDuration(candidate.durationSeconds)}</span></span>
                <span className="walk-recommendation-card__description">{candidate.description}</span>
                <span className="walk-recommendation-card__places"><MapPin size={15} />{candidate.placeNames.length ? `경로의 OSM 지명: ${candidate.placeNames.join(' · ')}` : '등록된 주요 장소 정보 없음'}</span>
                <span className="walk-recommendation-card__safety"><ShieldCheck size={15} />{candidate.safetyData}</span>
              </button>)}
              {!recommendations.some((candidate) => candidate.kind === 'green') && <div className="walk-recommendation-unavailable"><Trees size={20} /><div><strong>여유로운 산책 코스 · 공원 경유</strong><p>주변 공원·녹지와 이를 통과하는 실제 도보 경로를 확인하지 못해 추천하지 않았어요. 녹지 데이터가 없거나 경로 서버가 이용 불가할 수 있습니다.</p></div></div>}
              {!recommendations.some((candidate) => candidate.kind === 'short') && <div className="walk-recommendation-unavailable"><Footprints size={20} /><div><strong>짧은 산책 코스</strong><p>다른 대안 경로를 보행 경로 서버가 반환하지 않아 별도 코스를 표시하지 않았어요.</p></div></div>}
            </div>
            {routeCountMessage && <p className="walk-recommendation-count" role="status">{routeCountMessage}</p>}
          </>}
          <p className="walk-map-caveat"><ShieldCheck size={16} />경로는 OpenStreetMap 보행 데이터에 따라 표시돼요. 보행로 상태·조명·실시간 안전을 보장하지 않으며, 경로 요청 시 좌표가 공개 OSRM 서버로 전송됩니다.</p>
        </Card>

        {route && <Card className="walk-route-details-card"><div className="walk-route-details-heading"><div><span className="service-eyebrow">OPENSTREETMAP WALK ROUTE</span><h2>{route.title}</h2></div><button className="walk-outline-button" onClick={() => origin && destination && void requestRoute(origin, destination, true)} disabled={routeLoading}><RotateCw size={17} />경로 새로고침</button></div>
          <div className="walk-route-endpoints"><div><small>출발</small><strong>{origin?.label}</strong></div><div><small>목적지</small><strong>{destination?.label}</strong></div></div>
          <div className="walk-route-meta"><span><Footprints size={18} />{formatDistance(route.distanceMeters / 1000)}</span><span><Timer size={18} />약 {formatDuration(route.durationSeconds)}</span><span className="walk-route-mode-label">{route.label}</span></div>
          <p className="walk-route-feature">{route.description}</p>
          {route.directions.length > 0 && <ol className="walk-guidance-list">{route.directions.slice(0, 7).map((step, index) => <li key={`${route.id}-${index}`}><span>{index + 1}</span><div><strong>{step.guidance}</strong><small>{step.distanceMeters > 0 ? formatDistance(step.distanceMeters / 1000) : ''}{step.durationSeconds > 0 ? ` · 약 ${formatDuration(step.durationSeconds)}` : ''}</small></div></li>)}</ol>}
          <button className="walk-text-button walk-route-reset" onClick={resetRoute}>출발지와 목적지 다시 설정</button>
        </Card>}
      </section>

      <aside className="walk-side-column">
        <Card className="walk-weather-card"><div className="walk-side-title"><CloudSun size={22} /><h2>현재 날씨</h2></div>{weather ? <><div className="walk-temperature">{Math.round(weather.temperature)}<sup>°C</sup><span>{weather.description}</span></div><p className="walk-provider-label">{weatherMessage}</p>{weather.rainProbabilityNext6h != null && <p className="walk-weather-forecast">다음 6시간 비 가능성 최대 <strong>{Math.round(weather.rainProbabilityNext6h)}%</strong>{weather.forecastCodeNext6h != null ? ` · ${weatherAdvice({ ...weather, code: weather.forecastCodeNext6h })}` : ''}</p>}<p className="walk-weather-advice">{weatherAdvice(weather)}</p><small><Wind size={15} /> 바람 {Math.round(weather.windSpeed)} km/h</small></> : <p className="walk-provider-label">{weatherMessage}</p>}</Card>
        <Card className="walk-safety-card"><div className="walk-side-title"><ShieldCheck size={22} /><h2>안전 안내</h2></div>
          <div className={`walk-weather-status${weather ? '' : ' is-unavailable'}`}><CloudSun size={19} /><div><strong>{weather ? '실시간 날씨 안내' : '날씨 확인 필요'}</strong><p>{weather ? weatherAdvice(weather) : weatherMessage}</p></div></div>
          <div className="walk-safety-topic"><ShieldCheck size={18} /><div><strong>보행 안전</strong><p>밝고 사람이 많은 익숙한 공공 산책로를 이용해 주세요. 인적이 드문 골목과 차량이 많은 도로에서는 주의하고, 횡단보도에서는 신호를 확인해 주세요.</p></div></div>
          <div className="walk-safety-topic"><Clock3 size={18} /><div><strong>시간대 안전 · {isNight ? '현재 야간' : '현재 주간'}</strong><p>{isNight ? '야간에는 밝은 길을 이용하고, 가능하면 지인에게 산책 사실을 알려 주세요.' : '산책 전 휴대전화와 비상 연락 수단을 챙겨 주세요.'}</p></div></div>
          <div className="walk-safety-topic"><HeartPulse size={18} /><div><strong>건강 안전</strong><p>자신의 체력에 맞춰 천천히 걷고 물을 챙기세요. 중간에 쉬어 가고, 어지럽거나 아프면 산책을 멈추세요.</p></div></div>
          <div className="walk-data-badge">가로등·범죄·보행량 데이터 미연결 · 안전 평가 불가</div>
          <div className="walk-emergency"><strong>긴급 도움이 필요할 때</strong><div><a href="tel:112"><Phone size={17} />112 경찰</a><a href="tel:119"><Phone size={17} />119 구급</a></div><small>누르면 해당 번호로 전화 연결을 시도합니다.</small></div>
        </Card>
        {route && <Card className="walk-summary-card"><h2>산책 예상</h2><div><Footprints size={20} /><span>총 도보 거리<strong>{formatDistance(route.distanceMeters / 1000)}</strong></span></div><div><Timer size={20} /><span>예상 시간<strong>약 {formatDuration(route.durationSeconds)}</strong></span></div><p>OpenStreetMap 보행 길찾기 결과 · {route.label}</p></Card>}
      </aside>
    </div>

    <Card className="walk-tracking-card">
      {!running && !completed && <><div className="walk-track-copy"><span className="walk-round-icon"><Footprints size={22} /></span><div><h2>{route ? '준비되셨나요?' : '도보 경로를 먼저 설정해 주세요'}</h2><p>{route ? '시작 전에 GPS 위치 접근을 확인하고 이동을 기록해요.' : '출발지와 목적지를 선택하면 실제 도보 경로를 조회합니다.'}</p></div></div><button className="service-button" onClick={startWalk} disabled={!gpsReadyToStart || starting}><Navigation size={19} />{starting ? 'GPS 위치 확인 중…' : '산책 시작'}</button></>}
      {running && <><div className="walk-track-copy"><span className="walk-round-icon walk-round-icon--live"><Footprints size={22} /></span><div><h2>산책 중이에요</h2><p>GPS 위치를 따라 지도와 이동 거리를 기록하고 있어요.</p></div></div><div className="walk-live-stats"><span><Timer size={19} />{timeLabel}</span><span><Footprints size={19} />{formatDistance(walkedKm)}</span></div><button className="service-button service-button--stop" onClick={finishWalk}><Square size={17} fill="currentColor" />산책 종료</button></>}
      {completed && <div className="walk-complete"><span className="walk-complete-icon"><Check size={27} /></span><div><h2>오늘 산책을 마쳤어요</h2><p>{timeLabel} 동안 GPS로 {formatDistance(walkedKm)} 이동했어요.</p></div><button className="walk-outline-button" onClick={() => { setCompleted(false); setElapsed(0); setWalkedKm(0); setTrackPoints([]); setLivePosition(null) }}>다시 준비하기</button></div>}
      {trackingError && <p className="walk-tracking-error" role="alert">{trackingError}</p>}
    </Card>
    <p className="walk-privacy-note">GPS는 허용한 기기에서만 사용합니다. OpenStreetMap 지도 타일, Photon 장소 검색, OSRM 보행 경로, Open-Meteo 날씨 조회에 관련 좌표가 전달될 수 있어요. 산책 경로 이력은 자체 서버에 저장하지 않습니다.</p>
  </div>
}

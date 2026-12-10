import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import CatChatPanel from './CatChatPanel'
import type { PetReaction } from './CatChatPanel'

type Mood = 'sit' | 'walk' | 'groom' | 'sleep' | 'look' | 'stretch' | 'yawn' | 'think' | 'talk'
type Point = { x: number; y: number }
const petWidth = (screenWidth: number) => screenWidth <= 600 ? 88 : 112
const petHeight = (screenWidth: number) => screenWidth <= 600 ? 76 : 100
const RESTING_BEHAVIORS: Mood[] = ['sit', 'sit', 'groom', 'sleep', 'look', 'stretch', 'yawn']
const wait = (min: number, max: number) => min + Math.random() * (max - min)

export function CatCompanion() {
  const [position, setPosition] = useState<Point>(() => ({
    x: Math.max(12, window.innerWidth - petWidth(window.innerWidth) - 12),
    y: window.innerWidth <= 600 ? Math.min(220, Math.max(180, window.innerHeight * .22)) : Math.max(130, window.innerHeight - petHeight(window.innerWidth) - 125),
  }))
  const positionRef = useRef(position)
  positionRef.current = position
  const dragPointerRef = useRef<number | null>(null)
  const dragOffsetRef = useRef<Point>({ x: 0, y: 0 })
  const dragStartRef = useRef<Point>({ x: 0, y: 0 })
  const draggedRef = useRef(false)
  const [isDragging, setIsDragging] = useState(false)
  const [mood, setMood] = useState<Mood>('sit')
  const [facing, setFacing] = useState<1 | -1>(-1)
  const [travelTime, setTravelTime] = useState(2.5)
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [chatBusy, setChatBusy] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [screen, setScreen] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }))

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const onResize = () => {
      const width = window.innerWidth
      const height = window.innerHeight
      setScreen({ width, height })
      const widthOfPet = petWidth(width)
      const heightOfPet = petHeight(width)
      setPosition((current) => ({
        x: Math.max(10, Math.min(current.x, width - widthOfPet - 10)),
        y: Math.max(78, Math.min(current.y, height - heightOfPet - 82)),
      }))
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const findSafePoint = useCallback((current: Point): Point => {
    const margin = 12
    const headerBottom = document.querySelector<HTMLElement>('.service-header, .site-header')?.getBoundingClientRect().bottom ?? 0
    const top = Math.max(Math.min(92, screen.height * .15), headerBottom + 12)
    const widthOfPet = petWidth(screen.width)
    const heightOfPet = petHeight(screen.width)
    const bottom = Math.max(top + 35, screen.height - heightOfPet - 80)
    const right = Math.max(margin, screen.width - widthOfPet - margin)
    const protectedElements = Array.from(document.querySelectorAll<HTMLElement>('button, a, input, textarea, select, nav, header, h1, h2, h3, .cat-chat'))
      .filter((element) => !element.closest('.cat-companion'))
    const rects = protectedElements.map((element) => element.getBoundingClientRect()).filter((rect) => rect.width > 0 && rect.height > 0)
    const candidates: Point[] = []

    for (let attempt = 0; attempt < 46; attempt += 1) {
      const candidate = { x: margin + Math.random() * Math.max(1, right - margin), y: top + Math.random() * Math.max(1, bottom - top) }
      const overlapsControl = rects.some((rect) => candidate.x < rect.right + 10 && candidate.x + widthOfPet > rect.left - 10 && candidate.y < rect.bottom + 10 && candidate.y + heightOfPet > rect.top - 10)
      if (!overlapsControl) candidates.push(candidate)
    }

    if (!candidates.length) return current
    candidates.sort((a, b) => Math.hypot(b.x - current.x, b.y - current.y) - Math.hypot(a.x - current.x, a.y - current.y))
    const lowerBound = Math.min(180, Math.hypot(screen.width, screen.height) * .28)
    return candidates.find((candidate) => Math.hypot(candidate.x - current.x, candidate.y - current.y) >= lowerBound) ?? candidates[0]
  }, [screen.height, screen.width])

  useEffect(() => {
    if (isDragging) return
    if (chatBusy) return
    if (reducedMotion || isChatOpen) {
      setMood(isChatOpen ? 'look' : 'sit')
      return
    }

    let timer = 0
    let cancelled = false
    const scheduleNext = (delay: number) => {
      timer = window.setTimeout(() => {
        if (cancelled) return
        if (document.hidden) {
          scheduleNext(1600)
          return
        }

        const behavior = RESTING_BEHAVIORS[Math.floor(Math.random() * RESTING_BEHAVIORS.length)]
        if (behavior === 'sit') {
          setMood('sit')
          scheduleNext(wait(5500, 10000))
          return
        }

        if (behavior === 'look') setFacing(Math.random() > .5 ? 1 : -1)
        setMood(behavior)
        const duration = behavior === 'sleep' ? wait(4300, 7200) : wait(1700, 3300)
        timer = window.setTimeout(() => {
          if (cancelled) return
          setMood('sit')
          scheduleNext(wait(4700, 9000))
        }, duration)
      }, delay)
    }

    timer = window.setTimeout(() => {
      if (cancelled) return
      if (document.hidden) {
        scheduleNext(1600)
        return
      }
      if (Math.random() < .46) {
        const current = positionRef.current
        const target = findSafePoint(current)
        const direction = target.x >= current.x ? 1 : -1
        const duration = Math.max(1.9, Math.min(5, Math.hypot(target.x - current.x, target.y - current.y) / 115))
        setFacing(direction)
        setTravelTime(duration)
        setMood('walk')
        setPosition(target)
        timer = window.setTimeout(() => {
          if (cancelled) return
          setMood('sit')
          scheduleNext(wait(5000, 9000))
        }, duration * 1000)
      } else {
        scheduleNext(0)
      }
    }, wait(5200, 9800))

    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [chatBusy, findSafePoint, isChatOpen, isDragging, reducedMotion])

  const petStyle = useMemo(() => ({
    '--pet-x': `${position.x}px`, '--pet-y': `${position.y}px`, '--pet-face': facing, '--pet-travel': isDragging ? '0s' : `${travelTime}s`,
  }) as CSSProperties, [facing, isDragging, position, travelTime])
  const chatWidth = screen.width <= 600 ? screen.width - 20 : 390
  const chatHeight = Math.min(660, screen.height - 104)
  const chatPosition = {
    left: `${Math.max(10, Math.min(position.x > screen.width * .62 ? position.x - chatWidth + 110 : position.x + 60, screen.width - chatWidth - 10))}px`,
    top: `${Math.max(82, Math.min(position.y - 320, screen.height - chatHeight - 8))}px`,
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (isChatOpen || !event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragPointerRef.current = event.pointerId
    dragOffsetRef.current = { x: event.clientX - positionRef.current.x, y: event.clientY - positionRef.current.y }
    dragStartRef.current = { x: event.clientX, y: event.clientY }
    draggedRef.current = false
    setMood('look')
    setIsDragging(true)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragPointerRef.current !== event.pointerId) return
    event.preventDefault()
    const deltaX = event.clientX - dragStartRef.current.x
    const deltaY = event.clientY - dragStartRef.current.y
    if (Math.hypot(deltaX, deltaY) > 5) draggedRef.current = true
    const width = petWidth(window.innerWidth)
    const height = petHeight(window.innerWidth)
    const next = {
      x: Math.max(10, Math.min(event.clientX - dragOffsetRef.current.x, window.innerWidth - width - 10)),
      y: Math.max(78, Math.min(event.clientY - dragOffsetRef.current.y, window.innerHeight - height - 82)),
    }
    if (next.x !== positionRef.current.x) setFacing(next.x >= positionRef.current.x ? 1 : -1)
    positionRef.current = next
    setPosition(next)
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragPointerRef.current !== event.pointerId) return
    dragPointerRef.current = null
    setIsDragging(false)
    setMood('sit')
  }

  const reactToClick = () => {
    if (draggedRef.current) {
      draggedRef.current = false
      return
    }
    if (isChatOpen) return
    setMood('look')
    setIsChatOpen(true)
  }

  const reactToChat = (reaction: PetReaction) => {
    setMood(reaction)
    setChatBusy(reaction === 'think' || reaction === 'talk')
  }

  return <div className="cat-companion" aria-label="화면을 돌아다니는 반려묘 골든">
    <div className={`pet-actor pet-actor--${mood}`} style={petStyle}>
      <button className={`pet-touch-target${isDragging ? ' pet-touch-target--dragging' : ''}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onClick={reactToClick} aria-label="고양이 골든을 쓰다듬어요. 길게 눌러 이동할 수 있어요." title="골든을 잡아 끌어 이동하기">
        <CatArt mood={mood} held={isDragging} />
        <span className="sr-only">골든, 고양이. 클릭하면 기분 좋은 반응을 보여줘요.</span>
      </button>
      {mood === 'sleep' && <span className="pet-zs" aria-hidden="true">z z</span>}
    </div>
    {isChatOpen && <CatChatPanel style={chatPosition} avatar={<CatArt mood="sit" />} onClose={() => setIsChatOpen(false)} onReact={reactToChat} />}
  </div>
}

function CatArt({ mood, held = false }: { mood: Mood; held?: boolean }) {
  return <svg viewBox="0 0 160 140" aria-hidden="true" className={`cat-art cat-art--${mood}${held ? ' cat-art--held' : ''}`}>
    <ellipse className="cat-shadow" cx="80" cy="132" rx="37" ry="4.5" fill="#51443B" opacity=".12" />

    <g className="cat-tail">
      <path d="M49 103C31 121 11 113 15 96c2-10 12-15 20-7" fill="none" stroke="#59483D" strokeWidth="12" strokeLinecap="round" />
      <path d="M49 103C31 121 11 113 15 96c2-10 12-15 20-7" fill="none" stroke="#E6D4B2" strokeWidth="7" strokeLinecap="round" />
      <path d="M20 99q3-7 9-7" fill="none" stroke="#F3E8D2" strokeWidth="2" strokeLinecap="round" opacity=".9" />
    </g>

    <g className="cat-body">
      <g transform="translate(80 116) scale(.85) translate(-80 -116)">
      <path d="M43 81c2-20 17-31 37-31 22 0 38 14 40 37 2 23-11 36-32 36H66c-18 0-25-15-23-42Z" fill="#E6D4B2" stroke="#59483D" strokeWidth="3.4" strokeLinejoin="round" />
      <path d="M54 96c7-9 18-13 27-13 12 0 23 5 30 15-1 15-12 24-29 24-17 0-27-9-28-26Z" fill="#F3E8D2" stroke="#CDBB9C" strokeWidth="1.7" />
      <path d="M52 104c-2 11 4 19 14 19h10v-19m20 0v19h9c9 0 14-7 12-17" fill="#F3E8D2" stroke="#59483D" strokeWidth="3" strokeLinejoin="round" />
      <path d="M62 117q3 3 7 0m21 0q3 3 7 0m15-3q3 3 7 0" fill="none" stroke="#CDBB9C" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M49 79q8 11 18 12m48-13q-6 11-16 13" fill="none" stroke="#CDBB9C" strokeWidth="2" strokeLinecap="round" opacity=".9" />
      </g>
    </g>

    <g className="cat-legs">
      <path className="leg leg--back-a" d="M50 91q-8 10-3 24 2 6 12 6h8" fill="#E6D4B2" stroke="#59483D" strokeWidth="3.2" strokeLinejoin="round" />
      <path className="leg leg--back-b" d="M106 91q10 8 8 23-1 7-11 7h-8" fill="#E6D4B2" stroke="#59483D" strokeWidth="3.2" strokeLinejoin="round" />
      <path className="leg leg--front-a" d="M68 88q-5 13-4 31 0 6 8 6h8q5-1 4-7l-2-30" fill="#E8D8BC" stroke="#59483D" strokeWidth="3.2" strokeLinejoin="round" />
      <path className="leg leg--front-b" d="M87 88q-2 13-1 30 0 7 8 7h7q6-1 5-7l-4-31" fill="#F3E8D2" stroke="#59483D" strokeWidth="3.2" strokeLinejoin="round" />
    </g>

    <g className="cat-collar">
      <path d="M48 91q30 17 65-1l3 7q-36 20-70 1Z" fill="#CDBB9C" stroke="#59483D" strokeWidth="2.8" strokeLinejoin="round" />
      <circle cx="81" cy="108" r="7.5" fill="#BBA27A" stroke="#59483D" strokeWidth="2.3" />
      <path d="M81 103.5v9m-4.5-4.5h9" stroke="#F3E8D2" strokeWidth="1.5" strokeLinecap="round" />
    </g>

    <g className="cat-head">
      <g transform="translate(80 65) scale(.69) translate(-80 -65)">
      <path d="M35 45 32 15q0-5 5-2l26 18q16-6 33 0l25-18q5-3 5 3l-3 31c8 10 12 22 10 35-3 17-22 27-49 27H78c-27 0-47-10-49-28-1-13 1-25 6-36Z" fill="#F3E8D2" stroke="#59483D" strokeWidth="3.7" strokeLinejoin="round" />
      <g className="cat-ear cat-ear--left"><path d="m38 19 21 14-19 5Z" fill="#D8C3A6" stroke="#59483D" strokeWidth="2.1" strokeLinejoin="round" /><path d="m40 25 11 8" stroke="#E8D8BC" strokeWidth="2" strokeLinecap="round" /></g>
      <g className="cat-ear cat-ear--right"><path d="m116 19-21 14 20 5Z" fill="#D8C3A6" stroke="#59483D" strokeWidth="2.1" strokeLinejoin="round" /><path d="m114 25-11 8" stroke="#E8D8BC" strokeWidth="2" strokeLinecap="round" /></g>
      <g className="cat-open-eyes">
        <circle className="cat-eye cat-eye--left" cx="63" cy="64" r="2.7" fill="#59483D" />
        <circle className="cat-eye cat-eye--right" cx="99" cy="64" r="2.7" fill="#59483D" />
      </g>
      <path className="cat-eyes" d="M57 64q6 2 12 0m20 0q6 2 12 0" fill="none" stroke="#59483D" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="46" cy="75" rx="4" ry="2.2" fill="#D8C3A6" opacity=".7" /><ellipse cx="114" cy="75" rx="4" ry="2.2" fill="#D8C3A6" opacity=".7" />
      <path d="M78 73q2-3 5 0l-2.5 3Z" fill="#B98D7E" stroke="#59483D" strokeWidth="1.3" />
      <path className="cat-smile" d="M80.5 76q-2 6-7 3m7-3q2 6 7 3" fill="none" stroke="#59483D" strokeWidth="2" strokeLinecap="round" />
      <path d="m68 74-17-3m17 8-17 1m42-6 17-3m-17 8 17 1" fill="none" stroke="#745744" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M38 46q4-3 7-2m71 0q4-1 7 2" fill="none" stroke="#D0BC9B" strokeWidth="2" strokeLinecap="round" />
      </g>
    </g>

    <g className="cat-groom-paw">
      <path d="M103 84q5-7 11-3l5 10q1 5-5 7l-8-2q-6-3-3-12Z" fill="#F3E8D2" stroke="#59483D" strokeWidth="2.8" strokeLinejoin="round" />
      <path d="m109 92 2 1m4-2 1 2" stroke="#CDBB9C" strokeWidth="1.3" strokeLinecap="round" />
    </g>
    <path className="cat-groom-tongue" d="M78 74q2-4 5 0l-2.5 6Z" fill="#CDBB9C" stroke="#59483D" strokeWidth="1.1" />
    <path className="cat-yawn-mouth" d="M76 74q5-4 10 0 0 10-5 10t-5-10Z" fill="#A45E56" stroke="#59483D" strokeWidth="1.8" />

    <g className="cat-walk-pose">
      <path className="cat-walk-tail" d="M51 80C24 83 12 68 21 51c6-11 20-10 24 0" fill="none" stroke="#59483D" strokeWidth="12" strokeLinecap="round" />
      <path d="M51 80C24 83 12 68 21 51c6-11 20-10 24 0" fill="none" stroke="#E6D4B2" strokeWidth="7" strokeLinecap="round" />
      <g transform="translate(80 100) scale(.85) translate(-80 -100)">
        <path className="cat-walk-body" d="M40 72c6-19 22-27 47-27 23 0 40 12 43 31 4 21-13 31-40 31H67c-23 0-34-13-27-35Z" fill="#E6D4B2" stroke="#59483D" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M63 86c17-8 38-6 53 4-4 11-15 17-31 17-13 0-21-7-22-21Z" fill="#F3E8D2" />
      </g>
      <g className="cat-walk-legs" fill="none" stroke="#59483D" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round">
        <path className="walk-leg walk-leg--one" d="M59 90q-4 10-9 18-3 6 2 10l10 1" />
        <path className="walk-leg walk-leg--two" d="M77 94q3 9 1 15-1 7 6 8h9" />
        <path className="walk-leg walk-leg--three" d="M108 88q-1 11 4 18 3 6 9 3l6-5" />
        <path className="walk-leg walk-leg--four" d="M124 83q5 8 10 12 5 5 9 0l2-5" />
      </g>
      <g className="cat-walk-collar">
        <path d="M88 53q18 10 35 0l3 6q-19 12-41 1Z" fill="#CDBB9C" stroke="#59483D" strokeWidth="2.7" strokeLinejoin="round" />
        <circle cx="112" cy="64" r="5.5" fill="#BBA27A" stroke="#59483D" strokeWidth="1.8" />
        <path d="M112 61v6m-3-3h6" stroke="#F3E8D2" strokeWidth="1.2" strokeLinecap="round" />
      </g>
      <g className="cat-walk-head">
        <g transform="translate(82 75) scale(.69) translate(-82 -75)">
        <path d="M82 43 80 17q0-5 5-2l20 14q13-5 26 0l20-14q4-2 4 3l-3 29q8 10 4 23-5 17-26 19-23 2-36-11-12-12-12-25 0-5 0-10Z" fill="#F3E8D2" stroke="#59483D" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="m86 20 14 11-13 4Zm62 0-17 11 15 4Z" fill="#D8C3A6" stroke="#59483D" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="112" cy="51" r="2.8" fill="#59483D" />
        <path d="M134 58q3-3 6 0l-3 3Z" fill="#B98D7E" stroke="#59483D" strokeWidth="1.2" />
        <path d="M137 61q-3 5-8 2m8-2q2 4 6 2" fill="none" stroke="#59483D" strokeWidth="1.7" strokeLinecap="round" />
        <path d="m129 60-12 0m15 4-12 3m22-7 10-3m-10 8 10 1" fill="none" stroke="#745744" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      </g>
    </g>

    <g className="cat-sleep-pose">
      <path className="cat-sleep-tail" d="M42 100c-20 15-5 29 18 25 19-3 20-18 5-23" fill="none" stroke="#59483D" strokeWidth="12" strokeLinecap="round" />
      <path d="M42 100c-20 15-5 29 18 25 19-3 20-18 5-23" fill="none" stroke="#E6D4B2" strokeWidth="7" strokeLinecap="round" />
      <g transform="translate(82 108) scale(.85) translate(-82 -108)">
      <path className="cat-sleep-body" d="M36 94c-7-23 9-41 32-43 15-16 46-12 55 8 23 8 25 39 7 54-18 16-66 16-85 4-8-5-12-13-9-23Z" fill="#E6D4B2" stroke="#59483D" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M49 104q29 12 65-1" fill="none" stroke="#F3E8D2" strokeWidth="7" strokeLinecap="round" opacity=".9" />
      <path d="M52 95q27 12 58 0" fill="none" stroke="#CDBB9C" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="82" cy="99" r="4.5" fill="#BBA27A" stroke="#59483D" strokeWidth="1.8" />
      </g>
      <g className="cat-sleep-head">
      <g transform="translate(100 66) scale(.69) translate(-100 -66)">
      <path d="M69 61 66 37q0-4 4-2l18 12q13-5 24 0l17-12q4-2 4 2l-2 25q6 8 3 17c-3 14-15 20-34 20S68 91 66 77q-1-9 3-16Z" fill="#F3E8D2" stroke="#59483D" strokeWidth="3.4" strokeLinejoin="round" />
      <path d="m71 41 13 9-12 4Zm55 0-13 9 12 4Z" fill="#D8C3A6" stroke="#59483D" strokeWidth="1.7" />
      <path d="M75 69q5 5 10 0m14 0q5 5 10 0" fill="none" stroke="#59483D" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M93 76q2-3 5 0l-2.5 3Z" fill="#B98D7E" stroke="#59483D" strokeWidth="1.1" />
      <path d="M95.5 79q-2 4-6 2m6-2q2 4 6 2" fill="none" stroke="#59483D" strokeWidth="1.7" strokeLinecap="round" />
      <path d="m86 77-12-2m12 6-12 1m29-5 12-2m-12 6 12 1" fill="none" stroke="#745744" strokeWidth="1.3" strokeLinecap="round" />
      </g>
      </g>
    </g>
  </svg>
}

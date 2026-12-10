import { useEffect, useState } from 'react'
import { BookOpen, Cat, CircleHelp, Footprints, MapPin, RotateCcw, Settings, UsersRound, X, Dumbbell } from 'lucide-react'

const SIZE_KEY = 'golden-age-text-size-v1'
const sizes = [
  { id: 'small', label: '작게', scale: '90%', sample: '1rem' },
  { id: 'normal', label: '보통', scale: '100%', sample: '1.1rem' },
  { id: 'large', label: '크게', scale: '115%', sample: '1.2rem' },
  { id: 'xlarge', label: '매우 크게', scale: '130%', sample: '1.3rem' },
] as const
type SizeId = typeof sizes[number]['id']

const helpSections = [
  { icon: Footprints, title: '산책하기', lines: ['현재 위치 사용을 누르면 GPS 위치를 확인해요.', '장소를 검색하거나 지도에서 눌러 출발지와 목적지를 정해요.', '산책 시작을 누르고, 마치면 산책 종료를 눌러요.'] },
  { icon: UsersRound, title: '같이하기', lines: ['산책 시간과 대략적인 활동 지역이 맞는 이웃을 찾아보세요.', '모임 상세를 확인한 뒤 참여 신청을 누르면 돼요.', '내가 만든 모임과 참여 결과는 같이하기 화면에서 확인해요.'] },
  { icon: Dumbbell, title: '체조하기', lines: ['원하는 운동 프로그램을 선택해요.', '영상 재생 버튼을 누르면 연결된 YouTube 영상이 열려요.', '자세 인식을 원하면 카메라 시작을 누르고 권한을 허용해요.'] },
  { icon: Cat, title: 'AI 고양이', lines: ['화면의 고양이를 누르면 대화를 시작해요.', '산책·날씨·컨디션 같은 말을 입력하면 이 기기에서 상황에 맞는 답을 만들어요.', '추천 질문을 누르거나 글자를 입력해 보내세요. 마이크를 쓰면 음성이 브라우저 음성 인식 서비스에서 처리될 수 있어요.'] },
  { icon: MapPin, title: '위치 및 카메라 권한', lines: ['위치는 산책에서 현재 위치나 GPS 기록을 쓸 때 요청돼요.', '카메라는 체조 자세 인식을 사용할 때 요청돼요.', '허용하지 않아도 지도에서 장소를 고르고 체조 영상·글자 채팅을 이용할 수 있어요. GPS 기록과 자세 인식에는 권한이 필요해요.'] },
]

export default function SettingsHelp() {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'settings' | 'help'>('settings')
  const [size, setSize] = useState<SizeId>(() => {
    try { const stored = localStorage.getItem(SIZE_KEY); return sizes.some((item) => item.id === stored) ? stored as SizeId : 'normal' } catch { return 'normal' }
  })

  useEffect(() => {
    const selected = sizes.find((item) => item.id === size) ?? sizes[1]
    document.documentElement.style.setProperty('--text-scale', selected.scale)
    document.documentElement.dataset.textSize = selected.id
    try { localStorage.setItem(SIZE_KEY, selected.id) } catch { /* Page setting remains active until refresh. */ }
  }, [size])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  return <>
    <button className="settings-trigger" type="button" onClick={() => { setView('settings'); setOpen(true) }} aria-label="글자 크기와 도움말 설정" aria-haspopup="dialog"><Settings size={22} /><span>설정</span></button>
    {open && <div className="access-panel-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}>
      <section className="access-panel" role="dialog" aria-modal="true" aria-labelledby="access-panel-title">
        <header className="access-panel__header">
          {view === 'help' ? <button className="access-panel__icon" aria-label="설정으로 돌아가기" onClick={() => setView('settings')}><RotateCcw size={19} /></button> : <span className="access-panel__title-icon"><Settings size={21} /></span>}
          <div><h2 id="access-panel-title">{view === 'settings' ? '보기 설정' : '도움말'}</h2><p>{view === 'settings' ? '읽기 편한 크기를 골라 주세요.' : '필요한 기능을 쉽게 찾아보세요.'}</p></div>
          <button className="access-panel__icon access-panel__close" aria-label="닫기" onClick={() => setOpen(false)}><X size={22} /></button>
        </header>
        {view === 'settings' ? <div className="access-panel__content">
          <fieldset className="text-size-options"><legend>글자 크기</legend>{sizes.map((item) => <button key={item.id} type="button" className={size === item.id ? 'is-selected' : ''} aria-pressed={size === item.id} onClick={() => setSize(item.id)}><span>{item.label}</span><span className="text-size-sample" style={{ fontSize: item.sample }}>가</span></button>)}</fieldset>
          <button className="access-panel__reset" type="button" onClick={() => setSize('normal')}><RotateCcw size={18} />기본 크기로 초기화</button>
          <button className="access-panel__help-link" type="button" onClick={() => setView('help')}><span><BookOpen size={21} />도움말</span><CircleHelp size={19} /></button>
        </div> : <div className="access-panel__content access-help-list">{helpSections.map(({ icon: Icon, title, lines }) => <article className="access-help-card" key={title}><h3><Icon size={21} />{title}</h3><ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul></article>)}</div>}
      </section>
    </div>}
  </>
}

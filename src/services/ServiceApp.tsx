import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronRight, Dumbbell, Footprints, Heart, UsersRound } from 'lucide-react'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Card } from '../components/Card'
import SoloWalkPage from './walk/SoloWalkPage'
import TogetherWalkPage from './walk/TogetherWalkPage'
import ExercisePage from './exercise/ExercisePage'
import SettingsHelp from '../components/SettingsHelp'

type Props = { path: string; navigate: (path: string) => void }

function Brand({ onClick }: { onClick: () => void }) {
  return <button className="service-brand" onClick={onClick} aria-label="서비스 홈으로"><span className="brand-mark">G</span><span>GOLDEN AGE<small>WELLNESS, TOGETHER</small></span></button>
}

export default function ServiceApp({ path, navigate }: Props) {
  const section = path.split('/')[2] ?? 'home'
  const isWalk = section === 'walk'
  const isExercise = section === 'exercise'

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }) }, [path])

  return <div className="service-shell">
    <header className="service-header"><Brand onClick={() => navigate('/app')} /><div className="service-welcome"><span className="welcome-spark">✳</span><div><strong>오늘도 반가워요</strong><small>천천히, 편안한 하루 보내세요.</small></div></div><div className="service-date"><CalendarDays size={18} /><span>{new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long' }).format(new Date())}</span></div><SettingsHelp /></header>

    <main className="service-main" key={path}>
      {section === 'home' && <HomePage navigate={navigate} />}
      {section === 'walk' && <WalkPage navigate={navigate} path={path} />}
      {isExercise && <ExercisePage path={path} navigate={navigate} />}
    </main>

    <nav className="service-nav" aria-label="서비스 메뉴">
      <button className={!isWalk && !isExercise ? 'is-active' : isWalk ? 'is-active' : ''} aria-current={isWalk ? 'page' : undefined} onClick={() => navigate('/app/walk')}><Footprints size={25} strokeWidth={1.9} /><span>산책하기</span></button>
      <button className={isExercise ? 'is-active' : ''} aria-current={isExercise ? 'page' : undefined} onClick={() => navigate('/app/exercise')}><Dumbbell size={25} strokeWidth={1.9} /><span>체조하기</span></button>
    </nav>
  </div>
}

function PageHeading({ eyebrow, title, description, onBack }: { eyebrow: string; title: ReactNode; description: string; onBack?: () => void }) {
  return <div className="service-page-heading">{onBack && <button className="back-link" onClick={onBack}><ArrowLeft size={20} /> 이전으로</button>}<span className="service-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>
}

function HomePage({ navigate }: Pick<Props, 'navigate'>) {
  return <>
    <PageHeading eyebrow="YOUR DAY, YOUR PACE" title={<>오늘은 무엇을<br className="mobile-break" /> 해볼까요?</>} description="원하는 활동을 선택해 편안하게 시작해 보세요." />
    <div className="activity-grid">
      <button className="activity-card activity-card--walk" onClick={() => navigate('/app/walk')}><span className="activity-illustration activity-illustration--walk"><Footprints size={54} strokeWidth={1.45} /></span><span className="activity-copy"><strong>산책하기</strong><span>안전하고 즐거운 산책을<br className="desktop-break" /> 함께 준비해요.</span><i>산책 선택하기 <ArrowRight size={18} /></i></span><span className="activity-number">01</span></button>
      <button className="activity-card activity-card--exercise" onClick={() => navigate('/app/exercise')}><span className="activity-illustration activity-illustration--exercise"><Dumbbell size={53} strokeWidth={1.45} /></span><span className="activity-copy"><strong>체조하기</strong><span>집에서도 쉽게, 내 몸에<br className="desktop-break" /> 맞는 건강 습관을 만들어요.</span><i>체조 시작하기 <ArrowRight size={18} /></i></span><span className="activity-number">02</span></button>
    </div>
    <Card className="wellbeing-note"><span><Heart size={23} /></span><p><strong>오늘도 잘하고 계세요.</strong><small>작은 움직임 하나가 건강한 하루를 만듭니다.</small></p><Check size={20} /></Card>
  </>
}

function WalkPage({ navigate, path }: Props) {
  const mode = path.split('/')[3]
  if (mode === 'solo') return <SoloWalkPage navigate={navigate} />
  if (mode === 'together') return <TogetherWalkPage navigate={navigate} />
  return <>
    <PageHeading eyebrow="A WALK, AT YOUR PACE" title={<>어떤 산책이<br className="mobile-break" /> 좋으세요?</>} description="오늘 기분과 속도에 맞게 골라보세요." onBack={() => navigate('/app')} />
    <div className="walk-choice-grid">
      <button className="walk-choice" onClick={() => navigate('/app/walk/solo')}><span className="choice-icon choice-icon--solo"><Footprints size={34} /></span><span className="choice-copy"><strong>혼자하기</strong><small>나만의 속도로 여유롭게 걸어요.</small></span><ChevronRight size={24} /></button>
      <button className="walk-choice" onClick={() => navigate('/app/walk/together')}><span className="choice-icon choice-icon--group"><UsersRound size={34} /></span><span className="choice-copy"><strong>같이하기</strong><small>이웃과 함께 정다운 걸음을 나눠요.</small></span><ChevronRight size={24} /></button>
    </div>
  </>
}


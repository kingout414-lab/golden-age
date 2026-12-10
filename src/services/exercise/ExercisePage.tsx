import { useEffect, useState } from 'react'
import { Activity, Armchair, ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronRight, Clock3, Dumbbell, Pause, Play, Save, SkipBack, SkipForward, Sparkles, Timer, TriangleAlert } from 'lucide-react'
import { Card } from '../../components/Card'
import CameraPosePanel from './CameraPosePanel'
import ExerciseVideoPlayer from './ExerciseVideoPlayer'
import { exercisePrograms, getExerciseProgram } from './exercisePrograms'
import { exerciseVideos } from './exerciseVideos'
import type { ExerciseProgram } from './exercisePrograms'
import { saveExerciseRecord, setPendingWorkout, takePendingWorkout } from './exerciseHistory'
import type { ExerciseRecord } from './exerciseHistory'

type Props = { path: string; navigate: (path: string) => void }
type PendingWorkout = Omit<ExerciseRecord, 'id' | 'savedAt'>
const secondsLabel = (seconds: number) => `${Math.floor(seconds / 60)}분 ${String(seconds % 60).padStart(2, '0')}초`

export default function ExercisePage({ path, navigate }: Props) {
  const subPath = path.split('/')[3]
  if (subPath === 'complete') return <ExerciseCompletePage navigate={navigate} />
  const program = subPath ? getExerciseProgram(subPath) : undefined
  if (program) return <ExerciseSession key={program.id} program={program} navigate={navigate} />
  return <ExerciseProgramPage navigate={navigate} />
}

function ExerciseProgramPage({ navigate }: Pick<Props, 'navigate'>) {
  return <>
    <header className="exercise-page-heading"><span className="service-eyebrow">GENTLE MOVEMENT, EVERY DAY</span><h1>오늘의 체조를 시작해 볼까요?</h1><p>편안한 공간에서 내 몸에 맞춰 천천히 움직여요.</p></header>
    <div className="exercise-program-grid">{exercisePrograms.map((program, index) => <ProgramCard key={program.id} program={program} index={index} onClick={() => navigate(`/app/exercise/${program.id}`)} />)}</div>
    <Card className="exercise-safety-note"><span><TriangleAlert size={22} /></span><div><strong>편안하고 안전하게 운동해요</strong><p>통증, 어지러움, 숨이 차는 느낌이 있으면 바로 멈추고 쉬어 주세요. 의자 체조는 바퀴가 없는 튼튼한 의자를 사용해 주세요.</p></div></Card>
  </>
}

function ProgramCard({ program, index, onClick }: { program: ExerciseProgram; index: number; onClick: () => void }) {
  const Icon = [Sparkles, Armchair, Activity, Dumbbell][index]
  return <button className="exercise-program-card" onClick={onClick}>
    <span className={`exercise-program-icon exercise-program-icon--${program.id}`}><Icon size={31} strokeWidth={1.8} /></span>
    <span className="exercise-program-copy"><strong>{program.title}</strong><span>{program.description}</span><small>{program.focus}</small></span>
    <span className="exercise-program-meta"><span><Clock3 size={17} />약 {program.durationMinutes}분</span><span><Activity size={17} />난이도 {program.difficulty}</span></span>
    <span className="exercise-program-action">운동 시작하기 <ChevronRight size={19} /></span>
  </button>
}

function ExerciseSession({ program, navigate }: { program: ExerciseProgram; navigate: (path: string) => void }) {
  const [moveIndex, setMoveIndex] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [paused, setPaused] = useState(false)
  const move = program.moves[moveIndex]
  const progress = Math.min(100, Math.round(((moveIndex + 1) / program.moves.length) * 100))

  useEffect(() => {
    if (paused) return
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [paused])

  const complete = (completedMoves: number) => {
    const pending: PendingWorkout = { programId: program.id, programName: program.title, durationSeconds: elapsed, completedMoves }
    try { setPendingWorkout(pending) } catch { /* The completion page still opens if session storage is unavailable. */ }
    navigate('/app/exercise/complete')
  }

  const nextMove = () => moveIndex + 1 >= program.moves.length ? complete(program.moves.length) : setMoveIndex((index) => index + 1)

  return <div className="exercise-session">
    <div className="exercise-page-top"><button className="exercise-back-button" onClick={() => navigate('/app/exercise')}><ArrowLeft size={20} /> 프로그램 선택</button><span className="exercise-session-tag">{program.title}</span></div>
    <header className="exercise-session-heading"><span className="service-eyebrow">AT HOME, AT YOUR PACE</span><h1>{program.title}</h1><p>아픈 곳이 있으면 무리하지 말고 편안한 범위까지만 움직여요.</p></header>

    <div className="exercise-session-grid">
      <section className="exercise-session-camera">
        <CameraPosePanel />
      </section>

      <aside className="exercise-session-instructions">
        <Card className="exercise-timer-card"><span className="exercise-section-icon"><Timer size={22} /></span><div><small>운동 진행 시간</small><strong>{secondsLabel(elapsed)}</strong></div></Card>

        <Card className="exercise-move-card">
          <div className="exercise-move-overline"><span>현재 동작</span><strong>{moveIndex + 1} / {program.moves.length}</strong></div>
          <h2>{move.title}</h2><p>{move.description}</p>
          <div className="exercise-move-duration"><Timer size={19} /><span>이 동작은 약 {Math.ceil(move.durationSeconds / 60)}분</span><small>편안한 속도로 진행해요</small></div>
          <div className="exercise-progress-track" role="progressbar" aria-label="동작 진행" aria-valuenow={moveIndex + 1} aria-valuemin={1} aria-valuemax={program.moves.length}><span style={{ width: `${progress}%` }} /></div>
          <div className="exercise-player-controls"><button className="exercise-control-button" onClick={() => setMoveIndex((index) => Math.max(0, index - 1))} disabled={moveIndex === 0}><SkipBack size={20} />이전 동작</button><button className="exercise-button exercise-button--primary" onClick={() => setPaused((value) => !value)}>{paused ? <Play size={20} fill="currentColor" /> : <Pause size={20} fill="currentColor" />}{paused ? '계속하기' : '잠시 쉬기'}</button><button className="exercise-control-button" onClick={nextMove}>{moveIndex === program.moves.length - 1 ? <Check size={20} /> : <SkipForward size={20} />}{moveIndex === program.moves.length - 1 ? '운동 완료' : '다음 동작'}</button></div>
          <button className="exercise-end-button" onClick={() => complete(moveIndex)}>운동 종료</button>
        </Card>

        <ExerciseVideoPlayer video={exerciseVideos[program.id]} />

        <Card className="exercise-next-card"><span className="service-eyebrow">NEXT MOVE</span><h2>{program.moves[moveIndex + 1]?.title ?? '마지막 동작이에요'}</h2><p>{program.moves[moveIndex + 1]?.description ?? '편안한 호흡으로 마무리해 주세요.'}</p></Card>
        <Card className="exercise-safety-note exercise-safety-note--compact"><span><TriangleAlert size={21} /></span><div><strong>몸의 신호를 살펴 주세요</strong><p>통증이나 어지러움이 생기면 운동을 멈추고 쉬어 주세요. 이 기능은 진단을 제공하지 않습니다.</p></div></Card>
      </aside>
    </div>
  </div>
}

function ExerciseCompletePage({ navigate }: Pick<Props, 'navigate'>) {
  const [record] = useState<PendingWorkout | null>(() => takePendingWorkout())
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  const onSave = () => {
    if (!record || saved) return
    try {
      saveExerciseRecord(record)
      setSaved(true); setSaveError('')
    } catch { setSaveError('기록을 기기에 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.') }
  }

  return <div className="exercise-complete-page">
    <Card className="exercise-complete-card"><span className="exercise-complete-icon"><CheckCircle2 size={39} /></span><span className="service-eyebrow">A GENTLE MOMENT FOR YOU</span><h1>{record ? '오늘 체조를 마쳤어요' : '체조가 끝났어요'}</h1><p>{record ? '천천히 움직인 오늘의 나를 칭찬해 주세요.' : '원하는 체조 프로그램을 골라 시작해 보세요.'}</p>
      {record && <div className="exercise-complete-stats"><div><small>운동 프로그램</small><strong>{record.programName}</strong></div><div><small>운동 시간</small><strong>{secondsLabel(record.durationSeconds)}</strong></div><div><small>완료한 동작</small><strong>{record.completedMoves}개</strong></div></div>}
      {record && <div className="exercise-record-actions"><button className="exercise-button exercise-button--secondary" onClick={onSave} disabled={saved}>{saved ? <><Check size={19} />기록을 저장했어요</> : <><Save size={19} />이 기기에 운동 기록 저장</>}</button><small>저장한 기록은 이 브라우저에만 보관돼요.</small>{saveError && <p role="alert" className="exercise-camera-error">{saveError}</p>}</div>}
      <div className="exercise-complete-buttons"><button className="exercise-button exercise-button--primary" onClick={() => navigate('/app/exercise')}>다른 운동 고르기 <ArrowRight size={19} /></button><button className="exercise-control-button" onClick={() => navigate('/app')}>서비스 홈으로</button></div>
    </Card>
  </div>
}

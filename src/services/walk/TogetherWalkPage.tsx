import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, CalendarDays, Check, ChevronDown, ChevronRight, CircleAlert, MapPin, ShieldCheck, UserRound, UsersRound, X } from 'lucide-react'
import { Card } from '../../components/Card'
import { blockWalker, createGroup, demoUser, demoWalkers, getBlockedIds, getGroups, joinGroup, leaveGroup, saveReport } from './walkStore'
import type { WalkGroup } from './walkStore'

type Props = { navigate: (path: string) => void }
type ReportTarget = { id: string; name: string } | null

const dateInputValue = () => {
  const date = new Date(Date.now() + 86400000)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}
const dateLabel = (value: string) => new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(value))

export default function TogetherWalkPage({ navigate }: Props) {
  const [groups, setGroups] = useState<WalkGroup[]>(getGroups)
  const [blocked, setBlocked] = useState<string[]>(getBlockedIds)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [reportTarget, setReportTarget] = useState<ReportTarget>(null)
  const [reportReason, setReportReason] = useState('불편하거나 부적절한 내용')
  const [notice, setNotice] = useState('')
  const [groupName, setGroupName] = useState('')
  const [dateTime, setDateTime] = useState(dateInputValue)
  const [place, setPlace] = useState('')
  const [capacity, setCapacity] = useState('4')
  const [description, setDescription] = useState('')
  const [publicPlace, setPublicPlace] = useState(false)
  const [formError, setFormError] = useState('')
  const selected = groups.find((group) => group.id === selectedId) ?? null
  const joinedGroups = useMemo(() => groups.filter((group) => group.participants.includes(demoUser.nickname)), [groups])
  const visibleGroups = groups.filter((group) => !blocked.includes(`organizer:${group.organizer}`))
  const visibleWalkers = demoWalkers.filter((walker) => !blocked.includes(walker.id))

  const refreshGroups = () => setGroups(getGroups())
  const toggleParticipation = (group: WalkGroup) => {
    if (group.participants.includes(demoUser.nickname)) leaveGroup(group.id)
    else joinGroup(group.id)
    refreshGroups()
    setNotice(group.participants.includes(demoUser.nickname) ? '모임 참여를 취소했어요.' : '모임 참여를 신청했어요. 테스트 화면에 반영됐습니다.')
  }

  const submitGroup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!publicPlace) { setFormError('모두가 찾을 수 있는 공공장소인지 확인해 주세요.'); return }
    if (new Date(dateTime).getTime() < Date.now()) { setFormError('현재 이후의 날짜와 시간을 선택해 주세요.'); return }
    if (groupName.trim().length < 2 || place.trim().length < 2) { setFormError('모임 이름과 만남 장소를 입력해 주세요.'); return }
    const created = createGroup({ name: groupName.trim(), dateTime, meetingPlace: place.trim(), capacity: Number(capacity), description: description.trim(), })
    refreshGroups(); setSelectedId(created.id); setShowCreate(false); setNotice('산책 모임을 만들었어요. 이 기기의 테스트 데이터에 저장했습니다.')
    setGroupName(''); setPlace(''); setDescription(''); setCapacity('4'); setPublicPlace(false); setFormError('')
  }

  const block = (id: string, name: string) => {
    blockWalker(id); setBlocked(getBlockedIds()); setNotice(`${name}님을 이 기기에서 차단했어요. 서버 신고나 계정 차단은 아직 연결되지 않았습니다.`)
    if (selected?.organizer === name) setSelectedId(null)
  }

  const submitReport = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!reportTarget) return
    saveReport(reportTarget.id, reportReason)
    setNotice(`${reportTarget.name}님에 대한 신고를 이 기기에 기록했어요. 운영팀으로는 전송되지 않았습니다.`)
    setReportTarget(null)
  }

  return <div className="walk-prototype">
    <div className="walk-page-top"><button className="walk-back" onClick={() => navigate('/app/walk')}><ArrowLeft size={20} /> 산책 방식</button><span className="prototype-label prototype-label--group">같이하기</span></div>
    <header className="walk-intro"><span className="service-eyebrow">A FRIENDLY WALK, TOGETHER</span><h1>이웃과 함께 걸어요</h1><p>정확한 위치를 공개하지 않고, 공공장소에서 만나는 산책을 찾아보세요.</p></header>
    <div className="walk-account-banner"><span><UserRound size={20} /><strong>{demoUser.nickname}</strong></span><small>테스트 프로필 · 본인 인증 미연동</small></div>
    {notice && <div className="walk-notice" role="status"><Check size={18} />{notice}<button onClick={() => setNotice('')} aria-label="알림 닫기"><X size={17} /></button></div>}

    <div className="walk-together-grid">
      <section className="walk-groups-column">
        <div className="walk-section-title"><div><span className="service-eyebrow">COMMUNITY WALKS</span><h2>함께할 모임</h2></div><button className="walk-outline-button" onClick={() => setShowCreate((value) => !value)}>{showCreate ? <X size={18} /> : <UsersRound size={18} />}{showCreate ? '닫기' : '모임 만들기'}</button></div>
        <p className="walk-neighbor-intro">예시 모임과 새로 만든 모임은 테스트 데이터이며 이 기기에만 저장됩니다.</p>
        {showCreate && <Card className="walk-create-card"><div className="walk-create-title"><span className="walk-round-icon"><CalendarDays size={21} /></span><div><h3>새 산책 모임</h3><p>공공장소에서 편안하게 만날 모임을 만들어요.</p></div></div>
          <form className="walk-create-form" onSubmit={submitGroup}>
            <label>모임 이름<input value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="예: 공원 한 바퀴 천천히 걷기" required maxLength={50} /></label>
            <div className="walk-form-row"><label>날짜와 시간<input type="datetime-local" value={dateTime} min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)} onChange={(event) => setDateTime(event.target.value)} required /></label><label>모집 인원<select value={capacity} onChange={(event) => setCapacity(event.target.value)}>{[2, 3, 4, 5, 6, 8].map((number) => <option key={number} value={number}>{number}명</option>)}</select></label></div>
            <label>만남 장소<input value={place} onChange={(event) => setPlace(event.target.value)} placeholder="예: ○○공원 정문, 구청 앞 광장" required maxLength={80} /><small>집 주소 대신 공원·도서관·주민센터 등 공개된 장소를 권장해요.</small></label>
            <label>모임 설명<textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="걷는 속도, 예상 시간 등 함께 알 내용을 적어 주세요." rows={3} maxLength={180} /></label>
            <label className="walk-public-check"><input type="checkbox" checked={publicPlace} onChange={(event) => setPublicPlace(event.target.checked)} /> 만남 장소가 공개된 공공장소임을 확인했어요.</label>
            {formError && <p className="walk-form-error" role="alert">{formError}</p>}
            <button className="service-button" type="submit">모임 만들기</button>
          </form>
        </Card>}

        <div className="walk-group-list">{visibleGroups.map((group) => {
          const joined = group.participants.includes(demoUser.nickname)
          const full = group.participants.length >= group.capacity
          return <Card className={`walk-group-card${selectedId === group.id ? ' walk-group-card--selected' : ''}`} key={group.id}>
            <button className="walk-group-summary" onClick={() => setSelectedId(selectedId === group.id ? null : group.id)} aria-expanded={selectedId === group.id}>
              <span className="walk-group-icon"><UsersRound size={24} /></span><span className="walk-group-summary-copy"><strong>{group.name}</strong><small><CalendarDays size={15} />{dateLabel(group.dateTime)}</small><small><MapPin size={15} />{group.meetingPlace}</small></span><span className={`walk-group-status${full ? ' is-full' : ''}`}>{full ? '모집 마감' : `${group.capacity - group.participants.length}자리 남음`}</span><ChevronDown size={19} />
            </button>
            {selectedId === group.id && <div className="walk-group-detail"><p>{group.description || '천천히 걷는 산책 모임이에요.'}</p><div className="walk-group-detail-meta"><span><MapPin size={17} />공공장소 만남</span><span><UsersRound size={17} />{group.participants.length}/{group.capacity}명</span><span><UserRound size={17} />모임장 {group.organizer}</span></div><div className="walk-participants"><strong>참여자</strong>{group.participants.map((person) => <span key={person}>{person}{person === group.organizer && <small>모임장</small>}</span>)}</div><div className="walk-group-actions">{joined ? <button className="walk-outline-button" disabled={group.organizer === demoUser.nickname} onClick={() => toggleParticipation(group)}>{group.organizer === demoUser.nickname ? '내가 만든 모임' : '참여 취소'}</button> : <button className="service-button" disabled={full} onClick={() => toggleParticipation(group)}>{full ? '모집 마감' : '참여 신청'}</button>}{group.organizer !== demoUser.nickname && <><button className="walk-text-button" onClick={() => setReportTarget({ id: group.organizer, name: group.organizer })}>모임장 신고</button><button className="walk-text-button" onClick={() => block(`organizer:${group.organizer}`, group.organizer)}>차단</button></>}</div></div>}
          </Card>
        })}</div>
      </section>

      <aside className="walk-together-side">
        <Card className="walk-neighbors-card"><div className="walk-section-title walk-section-title--compact"><div><span className="service-eyebrow">NEARBY WALKERS</span><h2>주변 산책 이웃</h2></div><span className="walk-test-chip">테스트</span></div><p className="walk-neighbor-intro">아래 프로필은 예시예요. 실제 이용자나 실시간 위치가 아닙니다.</p>
          {visibleWalkers.length ? visibleWalkers.map((walker) => <div className="walk-neighbor" key={walker.id}><span className="walk-neighbor-avatar"><UserRound size={22} /></span><div><strong>{walker.nickname}</strong><small>{walker.preferredTime}</small><small>{walker.area}</small></div><div className="walk-neighbor-actions"><button onClick={() => setReportTarget({ id: walker.id, name: walker.nickname })} aria-label={`${walker.nickname} 신고`}>신고</button><button onClick={() => block(walker.id, walker.nickname)} aria-label={`${walker.nickname} 차단`}>차단</button></div></div>) : <p className="walk-empty-note">표시할 이웃이 없어요.</p>}
        </Card>

        <Card className="walk-my-groups-card"><div className="walk-side-title"><ShieldCheck size={22} /><h2>내 모임 관리</h2></div>{joinedGroups.length ? joinedGroups.map((group) => <button className="walk-my-group" key={group.id} onClick={() => { setSelectedId(group.id); document.querySelector('.walk-group-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}><span><strong>{group.name}</strong><small>{dateLabel(group.dateTime)}</small><small>{group.meetingPlace}</small></span><span className="walk-manage-count">{group.participants.length}/{group.capacity}</span><ChevronRight size={17} /></button>) : <p className="walk-empty-note">참여 중인 모임이 없어요.</p>}<p className="walk-privacy-note">모임의 참여자 이름은 이 기기의 테스트 데이터로만 보여요.</p></Card>

        <Card className="walk-trust-card"><div className="walk-side-title"><CircleAlert size={21} /><h2>안전하게 만나기</h2></div><ul><li>공원 정문, 도서관, 주민센터 같은 공공장소에서 만나요.</li><li>집 주소·전화번호·실시간 위치를 공개하지 마세요.</li><li>처음 만나는 모임은 지인에게 일정과 장소를 알려 주세요.</li></ul><p>신고·차단과 인증은 현재 이 기기에서만 동작하는 프로토타입입니다. 실제 운영 서버로 전송되지 않아요.</p></Card>
      </aside>
    </div>

    {reportTarget && <div className="walk-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setReportTarget(null) }}><section className="walk-report-modal" role="dialog" aria-modal="true" aria-labelledby="report-title"><button className="walk-modal-close" onClick={() => setReportTarget(null)} aria-label="신고 창 닫기"><X size={20} /></button><span className="walk-round-icon"><ShieldCheck size={22} /></span><h2 id="report-title">{reportTarget.name}님 신고</h2><p>신고 사유는 이 기기에만 저장되고, 운영팀으로 전송되지 않아요.</p><form onSubmit={submitReport}><label>신고 사유<select value={reportReason} onChange={(event) => setReportReason(event.target.value)}><option>불편하거나 부적절한 내용</option><option>안전하지 않은 만남 제안</option><option>개인정보 노출</option><option>기타</option></select></label><button className="service-button" type="submit">신고 기록</button><button className="walk-text-button" type="button" onClick={() => setReportTarget(null)}>돌아가기</button></form></section></div>}
  </div>
}

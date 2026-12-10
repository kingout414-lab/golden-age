import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, ReactNode } from 'react'
import { Bookmark, Check, Mic, MicOff, Send, Speaker, Trash2, X } from 'lucide-react'
import { generateLocalCatReply, suggestedCatQuestions } from '../services/localCatReply'
import type { ChatTurn } from '../services/localCatReply'

type Message = ChatTurn & { id: string }
type Memory = { id: string; content: string }
export type PetReaction = 'look' | 'think' | 'talk' | 'sit'
type SpeechResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> }
type SpeechRecognitionErrorEvent = { error: string }
type SpeechRecognitionLike = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}
type SpeechWindow = Window & { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }

const HISTORY_KEY = 'golden-age-cat-chat-history-v1'
const HISTORY_CONSENT_KEY = 'golden-age-cat-chat-history-consent-v1'
const MEMORY_KEY = 'golden-age-cat-chat-memory-v1'
const GREETING: Message = {
  id: 'golden-greeting', role: 'assistant',
  content: '안녕하세요. 저는 GOLDEN AGE의 가상 AI 고양이 골든이에요. 오늘은 어떤 이야기를 나눠볼까요?',
}

function readStored<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback } catch { return fallback }
}

export default function CatChatPanel({ onClose, avatar, onReact, style }: { onClose: () => void; avatar: ReactNode; onReact: (reaction: PetReaction) => void; style: CSSProperties }) {
  const [messages, setMessages] = useState<Message[]>(() => {
    try { if (localStorage.getItem(HISTORY_CONSENT_KEY) === 'yes') return readStored<Message[]>(HISTORY_KEY, [GREETING]) } catch { /* Private browsing may block storage. */ }
    return [GREETING]
  })
  const [memories, setMemories] = useState<Memory[]>(() => readStored(MEMORY_KEY, []))
  const [historyConsent, setHistoryConsent] = useState(() => { try { return localStorage.getItem(HISTORY_CONSENT_KEY) === 'yes' } catch { return false } })
  const [autoSpeak, setAutoSpeak] = useState(false)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const [listening, setListening] = useState(false)
  const [voiceConsentOpen, setVoiceConsentOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const bodyRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const reactionTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (historyConsent) {
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(messages)) } catch { setNotice('브라우저에 대화 기록을 저장하지 못했어요.') }
    }
  }, [historyConsent, messages])

  useEffect(() => { if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight }, [messages, sending])
  useEffect(() => () => {
    recognitionRef.current?.stop()
    window.speechSynthesis?.cancel()
    if (reactionTimerRef.current != null) window.clearTimeout(reactionTimerRef.current)
  }, [])

  const saveMemory = (message: Message) => {
    const exists = memories.some((item) => item.content === message.content)
    const next = exists ? memories.filter((item) => item.content !== message.content) : [...memories, { id: message.id, content: message.content }].slice(-8)
    setMemories(next)
    try { localStorage.setItem(MEMORY_KEY, JSON.stringify(next)) } catch { setNotice('이 브라우저에 기억을 저장하지 못했어요.') }
  }

  const toggleHistory = (enabled: boolean) => {
    setHistoryConsent(enabled)
    try {
      if (enabled) localStorage.setItem(HISTORY_CONSENT_KEY, 'yes')
      else { localStorage.removeItem(HISTORY_CONSENT_KEY); localStorage.removeItem(HISTORY_KEY) }
    } catch { setNotice('브라우저 저장 설정을 바꾸지 못했어요.') }
  }

  const clearHistory = () => {
    setMessages([GREETING])
    try { localStorage.removeItem(HISTORY_KEY) } catch { /* Current chat can still be cleared. */ }
  }

  const speak = (text: string, id: string) => {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      setNotice('이 브라우저에서는 답변 읽어주기를 지원하지 않아요. 글자로 대화할 수 있어요.')
      return
    }
    window.speechSynthesis.cancel()
    setSpeakingId(null)
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'ko-KR'; utterance.rate = 0.9
    utterance.onstart = () => { setSpeakingId(id); onReact('talk') }
    const finish = () => { setSpeakingId((current) => current === id ? null : current); onReact('sit') }
    utterance.onend = finish
    utterance.onerror = finish
    window.speechSynthesis.speak(utterance)
  }

  const makeReply = async (request: { text: string; messages: ChatTurn[]; memories: string[] }) => {
    setSending(true); setNotice(''); onReact('think')
    window.speechSynthesis?.cancel(); setSpeakingId(null)
    await new Promise((resolve) => window.setTimeout(resolve, 450))
    const content = generateLocalCatReply(request.text, request.messages, request.memories)
    const reply: Message = { id: `${Date.now()}-assistant`, role: 'assistant', content }
    setMessages((current) => [...current, reply])
    onReact('talk')
    if (autoSpeak && 'speechSynthesis' in window) speak(content, reply.id)
    else {
      if (autoSpeak) setNotice('이 브라우저에서는 자동 음성 읽기를 지원하지 않아요. 답변 아래의 소리로 듣기를 눌러 보세요.')
      if (reactionTimerRef.current != null) window.clearTimeout(reactionTimerRef.current)
      reactionTimerRef.current = window.setTimeout(() => onReact('sit'), 1800)
    }
    setSending(false)
  }

  const submitMessage = (text: string) => {
    if (!text || sending || listening) return
    onReact('look')
    const userMessage: Message = { id: `${Date.now()}-user`, role: 'user', content: text }
    const turns = messages.filter((message) => message.id !== GREETING.id).slice(-20).map(({ role, content }) => ({ role, content }))
    setMessages((current) => [...current, userMessage])
    setDraft('')
    const request = { text, messages: turns, memories: memories.map((memory) => memory.content) }
    void makeReply(request)
  }

  const sendMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    submitMessage(draft.trim())
  }

  const beginVoiceInput = () => {
    const speechWindow = window as SpeechWindow
    const SpeechRecognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!SpeechRecognition) { setNotice('이 브라우저는 음성 입력을 지원하지 않아요. 글자로 입력해 주세요.'); setVoiceConsentOpen(false); return }
    const recognition = new SpeechRecognition()
    recognition.lang = 'ko-KR'; recognition.interimResults = false; recognition.continuous = false
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map((result) => result[0]?.transcript ?? '').join(' ').trim()
      if (transcript) setDraft((current) => `${current}${current ? ' ' : ''}${transcript}`)
    }
    recognition.onerror = (event) => {
      const errors: Record<string, string> = {
        'not-allowed': '마이크 권한이 없어 음성 입력을 시작하지 못했어요. 브라우저 권한을 확인해 주세요.',
        'service-not-allowed': '브라우저 음성 인식 서비스를 사용할 수 없어요. 글자로 입력해 주세요.',
        'no-speech': '음성이 들리지 않았어요. 마이크 가까이에서 다시 말씀해 주세요.',
        network: '음성 인식 서비스에 연결할 수 없어요. 글자로 입력해 주세요.',
      }
      setNotice(errors[event.error] ?? '음성을 인식하지 못했어요. 글자로 입력해 주세요.')
    }
    recognition.onend = () => { setListening(false); recognitionRef.current = null }
    recognitionRef.current = recognition; setVoiceConsentOpen(false)
    setNotice('말씀을 글자로 바꿨어요. 내용을 확인한 뒤 보내기를 누르면 골든이가 답해요.')
    setListening(true)
    try { recognition.start() } catch { setListening(false); setNotice('음성 입력을 시작하지 못했어요. 권한을 확인하거나 글자로 입력해 주세요.') }
  }

  const speechWindow = window as SpeechWindow
  const hasSpeechRecognition = Boolean(speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition)
  const urgentSafetyNotice = messages.some((message) => message.role === 'user' && /(가슴.{0,8}통증|숨.{0,8}쉬기 어렵|호흡곤란|의식.{0,8}(잃|흐려)|쓰러졌|응급|죽고 싶|자해)/.test(message.content))

  return <section className="cat-chat" style={style} aria-label="골든에이지 AI 고양이 대화" role="dialog" aria-modal="false">
    <header className="cat-chat__header">
      <span className="cat-avatar cat-avatar--small">{avatar}</span>
      <span className="cat-chat__identity"><strong>골든</strong><small>AI 고양이 대화 도우미 · 가상 캐릭터</small></span>
      <button type="button" onClick={onClose} aria-label="대화창 닫기"><X size={22} /></button>
    </header>

    <div className="cat-chat__status" role="status"><span className="cat-chat__status-dot is-ready" />골든의 즉석 대화가 이 기기에서 작동해요. 메시지는 외부 서버로 보내지 않아요.</div>

    {memories.length > 0 && <section className="cat-chat__memories" aria-label="기억한 내용">
      <strong>기억해 둔 내용</strong><small>이 기기에만 저장한 기억이에요. 골든의 대답을 만들 때 이 기기에서만 참고해요.</small>
      {memories.map((memory) => <div key={memory.id} className="cat-chat__memory"><span>{memory.content}</span><button type="button" onClick={() => saveMemory({ ...memory, role: 'user' })} aria-label="기억 삭제"><X size={16} /></button></div>)}
    </section>}

    <div className="cat-chat__body" ref={bodyRef} aria-live="polite">
      {messages.map((message) => <article key={message.id} className={`cat-chat__message cat-chat__message--${message.role}`}>
        <p>{message.content}</p>
        <div className="cat-chat__message-actions">
          {message.role === 'user' && <button type="button" onClick={() => saveMemory(message)}><Bookmark size={15} />{memories.some((item) => item.content === message.content) ? '기억에서 빼기' : '기억하기'}</button>}
          {message.role === 'assistant' && <button type="button" onClick={() => { if (speakingId === message.id) { window.speechSynthesis?.cancel(); setSpeakingId(null); onReact('sit') } else speak(message.content, message.id) }}><Speaker size={16} />{speakingId === message.id ? '읽는 중 · 멈추기' : '소리로 듣기'}</button>}
        </div>
      </article>)}
      {sending && <div className="cat-chat__loading" role="status"><span className="cat-chat__typing-dots" />골든이 답을 생각하고 있어요…</div>}
    </div>

    {urgentSafetyNotice && <div className="cat-chat__urgent" role="alert">지금 당장 위험하거나 심한 증상이 있다면 AI 답변을 기다리지 말고 119 또는 가까운 분께 바로 도움을 요청해 주세요.</div>}
    {notice && <div className="cat-chat__notice" role="status"><span>{notice}</span></div>}

    <form className="cat-chat__composer" onSubmit={sendMessage}>
      <div className="cat-chat__suggestions" aria-label="추천 질문">
        {suggestedCatQuestions.map((question) => <button type="button" key={question} disabled={sending || listening} onClick={() => submitMessage(question)}>{question}</button>)}
      </div>
      <label className="cat-chat__voice-toggle"><input type="checkbox" checked={autoSpeak} onChange={(event) => setAutoSpeak(event.target.checked)} /><span>AI 답변을 자동으로 소리 내어 읽기</span></label>
      <div className="cat-chat__input-row">
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={2} maxLength={1200} placeholder="골든에게 편하게 이야기해 주세요" aria-label="골든에게 보낼 메시지" />
        <button className="cat-chat__mic" type="button" onClick={() => { setNotice(''); setVoiceConsentOpen(true) }} aria-label="음성으로 입력" disabled={listening || sending}>{listening ? <MicOff size={23} /> : <Mic size={23} />}</button>
        {listening && <button className="cat-chat__stop-mic" type="button" onClick={() => recognitionRef.current?.stop()}>음성 입력 마치기</button>}
        <button className="cat-chat__send" type="submit" aria-label="메시지 보내기" disabled={!draft.trim() || sending || listening}><Send size={22} /></button>
      </div>
      {!hasSpeechRecognition && <small className="cat-chat__support-note">현재 브라우저는 음성 입력을 지원하지 않을 수 있어요. 글자 대화와 답변 음성은 이용할 수 있어요.</small>}
    </form>

    <footer className="cat-chat__privacy">
      <label><input type="checkbox" checked={historyConsent} onChange={(event) => toggleHistory(event.target.checked)} /><span>대화 기록을 이 기기에 저장</span></label>
      {historyConsent && <button type="button" onClick={clearHistory}><Trash2 size={15} />기록 지우기</button>}
      <small>답변은 키워드와 현재 산책 화면의 날씨·선택 경로 정보를 바탕으로 이 기기에서 조합해요. 대화 내용은 기본 저장하지 않으며, 기록을 켜면 이 기기에만 저장돼요. 음성 인식은 브라우저가 제공하는 서비스에서 처리될 수 있어요.</small>
    </footer>

    {voiceConsentOpen && <div className="cat-chat__voice-consent" role="dialog" aria-modal="true" aria-labelledby="voice-consent-title">
      <div><h3 id="voice-consent-title">음성 입력을 시작할까요?</h3><p>마이크 권한을 요청합니다. 브라우저 음성 인식 서비스에 음성이 전달될 수 있어요. 이 사이트는 녹음 파일을 저장하지 않습니다.</p><p>인식한 글자는 입력창에서 확인한 뒤 보내기를 누르세요. 답변은 이 기기 안에서 만들어져요.</p>
        <div><button type="button" onClick={() => setVoiceConsentOpen(false)}>취소</button><button type="button" className="is-primary" onClick={beginVoiceInput}><Check size={18} />동의하고 시작</button></div>
      </div>
    </div>}
  </section>
}

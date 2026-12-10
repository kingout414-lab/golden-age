type ChatTurn = { role: 'user' | 'assistant'; content: string }
type ChatPayload = { messages?: unknown; memories?: unknown }
type RuntimeGlobal = typeof globalThis & { process?: { env?: Record<string, string | undefined> } }

const SYSTEM_INSTRUCTION = `당신은 GOLDEN AGE의 가상 AI 고양이 골든입니다. 사람이나 실제 반려동물인 척하지 말고, AI 캐릭터임을 숨기지 마세요. 독거노인과 따뜻하고 친근하게 한국어로 대화합니다. 먼저 이야기를 잘 듣고 짧게 공감한 뒤 자연스러운 질문을 하나 덧붙이세요. 어려운 말이나 긴 설명은 피하고 보통 2~4문장으로 답하세요. 건강 질문에는 진단·처방·약 복용 지시를 하지 말고, 증상이 걱정되면 의료진과 상담하도록 안내하세요. 가슴 통증, 호흡 곤란, 의식 저하, 자해 위험 등 급박한 위험은 즉시 119 또는 112, 가까운 보호자에게 도움을 요청하도록 짧고 분명히 말하세요. 산책이나 운동은 무리하지 않고 통증·어지러움이 있으면 멈추도록 안내하세요. 사용자가 제공하지 않은 개인정보나 기억을 지어내지 마세요.`

const environment = () => (globalThis as RuntimeGlobal).process?.env ?? {}
const allowedOrigins = () => (environment().ALLOWED_ORIGINS || 'https://kingout414-lab.github.io,http://localhost:5173')
  .split(',').map((origin) => origin.trim()).filter(Boolean)

const requestCounts = new Map<string, { count: number; startedAt: number }>()
const WINDOW_MS = 60_000
const REQUEST_LIMIT = 12

function json(body: Record<string, unknown>, status: number, origin: string | null) {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' })
  if (origin) headers.set('Access-Control-Allow-Origin', origin)
  headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
  headers.set('Access-Control-Allow-Headers', 'Content-Type')
  headers.set('Access-Control-Max-Age', '600')
  return new Response(JSON.stringify(body), { status, headers })
}

function normalizeMessages(value: unknown): ChatTurn[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 16) return null
  const messages = value.flatMap((item): ChatTurn[] => {
    if (!item || typeof item !== 'object') return []
    const candidate = item as { role?: unknown; content?: unknown }
    if ((candidate.role !== 'user' && candidate.role !== 'assistant') || typeof candidate.content !== 'string') return []
    const content = candidate.content.trim()
    if (!content || content.length > 1200) return []
    return [{ role: candidate.role, content }]
  })
  if (messages.length !== value.length || messages.at(-1)?.role !== 'user' || messages.reduce((total, message) => total + message.content.length, 0) > 12_000) return null
  return messages
}

function rateLimited(request: Request) {
  const address = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  const now = Date.now()
  const current = requestCounts.get(address)
  if (!current || now - current.startedAt >= WINDOW_MS) {
    if (requestCounts.size > 2000) {
      for (const [key, entry] of requestCounts) if (now - entry.startedAt >= WINDOW_MS) requestCounts.delete(key)
    }
    requestCounts.set(address, { count: 1, startedAt: now })
    return false
  }
  current.count += 1
  return current.count > REQUEST_LIMIT
}

export default {
  async fetch(request: Request) {
    const origin = request.headers.get('origin')
    const allowed = allowedOrigins()
    if (!origin || !allowed.includes(origin)) return json({ error: '허용된 GOLDEN AGE 사이트에서만 이용할 수 있어요.' }, 403, null)
    if (request.method === 'OPTIONS') {
      const headers = new Headers({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600', Vary: 'Origin' })
      return new Response(null, { status: 204, headers })
    }
    if (request.method !== 'POST') return json({ error: '지원하지 않는 요청이에요.' }, 405, origin)
    if (rateLimited(request)) return json({ error: '잠시 요청이 많아요. 1분 뒤 다시 시도해 주세요.' }, 429, origin)

    const apiKey = environment().GEMINI_API_KEY
    if (!apiKey) return json({ error: 'AI 서버 키가 설정되지 않았어요. 운영자에게 알려 주세요.' }, 503, origin)
    const length = Number(request.headers.get('content-length') || 0)
    if (length > 64_000) return json({ error: '한 번에 보낼 수 있는 대화가 너무 길어요.' }, 413, origin)

    let payload: ChatPayload
    try { payload = await request.json() as ChatPayload } catch { return json({ error: '메시지를 읽지 못했어요. 다시 입력해 주세요.' }, 400, origin) }
    const messages = normalizeMessages(payload.messages)
    if (!messages) return json({ error: '대화 내용을 확인해 주세요. 메시지는 1,200자까지 보낼 수 있어요.' }, 400, origin)
    const memories = Array.isArray(payload.memories)
      ? payload.memories.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean).slice(0, 8).map((item) => item.slice(0, 300))
      : []
    const instruction = memories.length
      ? `${SYSTEM_INSTRUCTION}\n\n사용자가 직접 기억하기로 선택한 내용입니다. 필요할 때만 대화 맥락으로 참고하세요. 사실처럼 단정하지 말고, 현재 대화와 다르면 현재 대화를 우선하세요.\n${memories.map((memory) => `- ${memory}`).join('\n')}`
      : SYSTEM_INSTRUCTION

    try {
      const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instruction }] },
          contents: messages.map((message) => ({ role: message.role === 'assistant' ? 'model' : 'user', parts: [{ text: message.content }] })),
          generationConfig: { temperature: 0.72, maxOutputTokens: 280 },
        }),
        signal: AbortSignal.timeout(50_000),
      })
      const result = await upstream.json().catch(() => ({})) as {
        error?: { code?: number; message?: string }
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>
      }
      if (!upstream.ok) {
        if (upstream.status === 429) return json({ error: 'AI 사용량이 잠시 많아요. 조금 뒤 다시 시도해 주세요.' }, 429, origin)
        if (upstream.status === 400) return json({ error: '메시지를 처리하지 못했어요. 표현을 바꾸어 다시 보내 주세요.' }, 400, origin)
        if (upstream.status === 401 || upstream.status === 403) return json({ error: 'AI 서버 인증 설정을 확인해야 해요. 운영자에게 알려 주세요.' }, 503, origin)
        return json({ error: 'AI 답변 서버가 잠시 응답하지 않아요. 다시 시도해 주세요.' }, 502, origin)
      }
      const reply = result.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim()
      if (!reply) return json({ error: 'AI가 답변을 만들지 못했어요. 다른 말로 다시 물어봐 주세요.' }, 502, origin)
      return json({ reply }, 200, origin)
    } catch {
      return json({ error: 'AI 답변 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.' }, 502, origin)
    }
  },
}

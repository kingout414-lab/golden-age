export type ChatTurn = { role: 'user' | 'assistant'; content: string }

const CHAT_API_URL = import.meta.env.VITE_CHAT_API_URL?.trim() ?? ''

export async function requestCatReply(messages: ChatTurn[], memories: string[]) {
  if (!CHAT_API_URL) throw new Error('AI 서버 주소가 아직 연결되지 않았어요. 운영자가 서버 주소를 설정해야 대화가 전송됩니다.')

  let response: Response
  try {
    response = await fetch(CHAT_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ messages: messages.slice(-16), memories: memories.slice(-8) }),
      signal: AbortSignal.timeout(65000),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') throw new Error('답변을 기다리는 시간이 길어졌어요. 다시 시도해 주세요.')
    throw new Error('AI 서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.')
  }

  const result = await response.json().catch(() => ({})) as { reply?: string; error?: string }
  if (!response.ok) throw new Error(result.error || (response.status === 429 ? '잠시 요청이 많아요. 조금 뒤 다시 시도해 주세요.' : '답변을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.'))
  if (!result.reply?.trim()) throw new Error('AI가 답변을 보내지 못했어요. 다시 시도해 주세요.')
  return result.reply.trim()
}

export function hasChatApi() { return Boolean(CHAT_API_URL) }

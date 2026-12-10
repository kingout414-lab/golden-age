import { weatherAdvice } from './walk/providers'
import type { WalkRoute, WeatherReading } from './walk/providers'

export type ChatTurn = { role: 'user' | 'assistant'; content: string }

type LocalWalkContext = {
  origin?: string | null
  destination?: string | null
  route?: { title: string; distanceMeters: number; durationSeconds: number } | null
  weather?: WeatherReading | null
  walking?: boolean
  elapsedSeconds?: number
  walkedKm?: number
}

const CONTEXT_KEY = 'golden-age-cat-walk-context-v1'
let replyCount = 0

export function updateLocalCatWalkContext(context: {
  origin: string | null
  destination: string | null
  route: WalkRoute | null
  weather: WeatherReading | null
  walking: boolean
  elapsedSeconds: number
  walkedKm: number
}) {
  const safeContext: LocalWalkContext = {
    ...context,
    route: context.route ? { title: context.route.title, distanceMeters: context.route.distanceMeters, durationSeconds: context.route.durationSeconds } : null,
  }
  try { sessionStorage.setItem(CONTEXT_KEY, JSON.stringify(safeContext)) } catch { /* Chat still works without page context. */ }
}

export function clearLocalCatWalkContext() {
  try { sessionStorage.removeItem(CONTEXT_KEY) } catch { /* Ignore unavailable storage. */ }
}

function currentWalkContext(): LocalWalkContext {
  try { return JSON.parse(sessionStorage.getItem(CONTEXT_KEY) ?? '{}') as LocalWalkContext } catch { return {} }
}

function distance(meters: number) { return meters >= 1000 ? `${(meters / 1000).toFixed(1)}km` : `${Math.round(meters)}m` }
function duration(seconds: number) { return `${Math.max(1, Math.round(seconds / 60))}분` }

function weatherText(weather?: WeatherReading | null) {
  if (!weather) return '아직 이 화면에서 확인된 실시간 날씨가 없어요. 산책 화면에서 출발지를 설정하면 날씨를 확인할 수 있어요.'
  return `현재 ${weather.description}, ${Math.round(weather.temperature)}도이고 바람은 시속 ${Math.round(weather.windSpeed)}km 정도예요. ${weatherAdvice(weather)}`
}

export function generateLocalCatReply(text: string, conversation: ChatTurn[], memories: string[] = []) {
  const input = text.toLocaleLowerCase()
  const context = currentWalkContext()
  const topics: string[] = []
  const lines: string[] = []
  const endings = [
    '천천히 해도 괜찮아요. 골든이가 여기서 같이 생각해 볼게요.',
    '서두르지 않아도 돼요. 오늘은 편한 속도로 가요.',
    '말해 줘서 고마워요. 지금 마음에 가장 가까운 건 어떤 쪽인가요?',
    '작은 것부터 하나씩 해 봐요. 제가 곁에서 응원할게요.',
  ]

  const asksWeather = /(날씨|비|비 와|기온|기온|춥|덥|바람|폭염|한파)/.test(input)
  const asksWalk = /(산책|걷|경로|코스|거리|도착|출발|시간)/.test(input)
  const asksSafety = /(안전|위험|조심|사고|길|야간|밤|횡단보도)/.test(input)
  const asksFeeling = /(외롭|외로움|심심|혼자|쓸쓸|우울|마음|기분|만나|친구|사람)/.test(input)
  const asksHealth = /(컨디션|건강|아프|통증|어지럽|힘들|피곤|몸|운동|체조|수분|물)/.test(input)
  const isGreeting = /(안녕|반가|고마워|고마워요|잘 지내|뭐 해)/.test(input)

  if (asksWalk) {
    topics.push('산책')
    if (context.walking) {
      lines.push(`지금 산책 중이시군요. ${Math.floor((context.elapsedSeconds ?? 0) / 60)}분 동안 걸었고 기록된 거리는 ${(context.walkedKm ?? 0).toFixed(2)}km예요. 숨이 차거나 불편하면 잠깐 쉬어 가요.`)
    } else if (context.route) {
      lines.push(`고른 코스는 ${context.route.title}, 약 ${distance(context.route.distanceMeters)}에 ${duration(context.route.durationSeconds)} 걸리는 경로예요${context.origin && context.destination ? ` (${context.origin}에서 ${context.destination})` : ''}. 실제 안전 점수는 연결된 데이터가 없어 평가할 수 없어요.`)
    } else {
      lines.push('산책 화면에서 출발지와 목적지를 정하면 실제 도보 경로와 예상 거리·시간을 확인할 수 있어요. 익숙한 공공 산책로를 천천히 걸어 보세요.')
    }
  }

  if (asksWeather) {
    topics.push('날씨')
    lines.push(weatherText(context.weather))
  }

  if (asksSafety) {
    topics.push('안전')
    lines.push('밝고 사람이 있는 익숙한 길을 고르고, 횡단보도에서는 신호를 확인해요. 실제 가로등·범죄·보행량 데이터가 연결되지 않아 길의 안전도를 점수로 판단할 수는 없어요.')
  }

  if (asksHealth) {
    topics.push('컨디션')
    lines.push(/(아프|통증|어지럽|숨.{0,5}차|가슴)/.test(input)
      ? '불편함이 있으면 산책이나 운동을 멈추고 앉아서 쉬어 주세요. 증상이 심하거나 계속되면 가까운 분이나 의료진에게 알리고, 응급 상황은 119에 연락해 주세요.'
      : '오늘 몸 상태에 맞춰 가볍게 움직이고 중간중간 물과 휴식을 챙겨요. 무리해서 목표를 채울 필요는 없어요.')
  }

  if (asksFeeling) {
    topics.push('마음과 만남')
    lines.push(/(만나|친구|사람)/.test(input)
      ? '누군가와 걷고 싶으시군요. 같이하기 화면에서 모임을 살펴보되, 첫 만남은 밝은 공공장소로 정하고 집 주소나 연락처 같은 정보는 공개하지 않는 게 좋아요.'
      : '혼자 있는 시간이 길면 마음이 허전할 수 있어요. 이렇게 이야기해 주셔서 고마워요. 오늘 안부를 나누고 싶은 분이 한 분 떠오르시나요?')
  }

  if (!lines.length && isGreeting) {
    topics.push('안부')
    lines.push('안녕하세요, 또 이야기 나눠서 반가워요. 오늘은 산책이나 체조를 해 보셨나요?')
  }

  if (!lines.length) {
    topics.push('일상')
    const recentUser = [...conversation].reverse().find((turn) => turn.role === 'user' && turn.content !== text)?.content
    const remembered = memories.length ? `전에 기억해 달라고 하신 내용도 있어요: “${memories[memories.length - 1].slice(0, 90)}”.` : ''
    lines.push(`${recentUser ? `아까 “${recentUser.slice(0, 55)}” 이야기를 나눴지요. ` : ''}${remembered}조금 더 들려주시면 골든이가 함께 생각해 볼게요. 요즘 가장 즐거운 순간은 언제인가요?`)
  }

  replyCount += 1
  const suffix = endings[replyCount % endings.length]
  return `야옹, ${lines.join(' ')} ${suffix}`
}

export const suggestedCatQuestions = [
  '오늘 산책 날씨 어때?',
  '내가 고른 산책 코스 알려줘',
  '안전하게 걸으려면 뭘 조심해야 해?',
  '오늘 조금 외로운 기분이야',
]

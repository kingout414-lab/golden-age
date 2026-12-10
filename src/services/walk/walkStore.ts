export type Walker = { id: string; nickname: string; preferredTime: string; area: string }
export type WalkGroup = { id: string; name: string; dateTime: string; meetingPlace: string; capacity: number; description: string; organizer: string; participants: string[] }
export type WalkUser = { id: string; nickname: string }
export interface AuthProvider { currentUser(): WalkUser | null }

export const demoAuthProvider: AuthProvider = { currentUser: () => ({ id: 'demo-me', nickname: '햇살친구' }) }
export const demoUser = demoAuthProvider.currentUser()!
export const demoWalkers: Walker[] = [
  { id: 'walker-1', nickname: '느린걸음', preferredTime: '평일 오전 9~11시', area: '종로구 일대 · 약 1km 범위' },
  { id: 'walker-2', nickname: '봄날산책', preferredTime: '평일 오후 2~4시', area: '중구 일대 · 약 2km 범위' },
  { id: 'walker-3', nickname: '초록우산', preferredTime: '주말 오전', area: '마포구 일대 · 약 1.5km 범위' },
]

const GROUPS_KEY = 'golden-age.walk.groups.v1'
const BLOCKS_KEY = 'golden-age.walk.blocks.v1'
const REPORTS_KEY = 'golden-age.walk.reports.v1'
const toLocalDateTime = (date: Date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 16)
}

function seedGroups(): WalkGroup[] {
  const tomorrow = new Date(Date.now() + 86400000)
  tomorrow.setHours(9, 30, 0, 0)
  const later = new Date(Date.now() + 2 * 86400000)
  later.setHours(14, 0, 0, 0)
  return [
    { id: 'demo-group-1', name: '햇살 좋은 공원 한 바퀴', dateTime: toLocalDateTime(tomorrow), meetingPlace: '종로구청 앞 광장', capacity: 4, description: '평평한 공원길을 천천히 걷고 차 한 잔 해요.', organizer: '느린걸음', participants: ['느린걸음', '초록우산'] },
    { id: 'demo-group-2', name: '오후의 가벼운 산책', dateTime: toLocalDateTime(later), meetingPlace: '중구 시민공원 정문', capacity: 3, description: '30분 정도 걷고 무리 없이 마무리합니다.', organizer: '봄날산책', participants: ['봄날산책'] },
  ]
}

export function getGroups(): WalkGroup[] {
  try {
    const value = localStorage.getItem(GROUPS_KEY)
    if (value) return JSON.parse(value) as WalkGroup[]
    const seed = seedGroups()
    localStorage.setItem(GROUPS_KEY, JSON.stringify(seed))
    return seed
  } catch { return seedGroups() }
}

function saveGroups(groups: WalkGroup[]) {
  try { localStorage.setItem(GROUPS_KEY, JSON.stringify(groups)) } catch { /* Current session still updates if storage is unavailable. */ }
}

export function createGroup(input: Omit<WalkGroup, 'id' | 'organizer' | 'participants'>): WalkGroup {
  const group = { ...input, id: `group-${Date.now()}`, organizer: demoUser.nickname, participants: [demoUser.nickname] }
  saveGroups([group, ...getGroups()])
  return group
}

export function joinGroup(id: string) {
  const groups = getGroups().map((group) => group.id === id && !group.participants.includes(demoUser.nickname) && group.participants.length < group.capacity
    ? { ...group, participants: [...group.participants, demoUser.nickname] } : group)
  saveGroups(groups)
  return groups.find((group) => group.id === id)
}

export function leaveGroup(id: string) {
  const groups = getGroups().map((group) => group.id === id ? { ...group, participants: group.participants.filter((name) => name !== demoUser.nickname) } : group)
  saveGroups(groups)
  return groups.find((group) => group.id === id)
}

export function getBlockedIds(): string[] {
  try { return JSON.parse(localStorage.getItem(BLOCKS_KEY) ?? '[]') as string[] } catch { return [] }
}
export function blockWalker(id: string) {
  try { localStorage.setItem(BLOCKS_KEY, JSON.stringify([...new Set([...getBlockedIds(), id])])) } catch { /* Session-level feedback still works. */ }
}
export function saveReport(target: string, reason: string) {
  try {
    const reports = JSON.parse(localStorage.getItem(REPORTS_KEY) ?? '[]') as Array<{ target: string; reason: string; createdAt: string }>
    localStorage.setItem(REPORTS_KEY, JSON.stringify([...reports, { target, reason, createdAt: new Date().toISOString() }]))
  } catch { /* Reports are a local prototype only; no server is connected. */ }
}

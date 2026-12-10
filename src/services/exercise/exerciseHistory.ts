export type ExerciseRecord = { id: string; programId: string; programName: string; durationSeconds: number; completedMoves: number; savedAt: string }
const storageKey = 'golden-age.exercise.history.v1'

export function saveExerciseRecord(record: Omit<ExerciseRecord, 'id' | 'savedAt'>) {
  const history = getExerciseHistory()
  const next: ExerciseRecord = { ...record, id: `${Date.now()}`, savedAt: new Date().toISOString() }
  localStorage.setItem(storageKey, JSON.stringify([next, ...history].slice(0, 40)))
  return next
}

export function getExerciseHistory(): ExerciseRecord[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(parsed) ? parsed as ExerciseRecord[] : []
  } catch { return [] }
}

export function setPendingWorkout(record: Omit<ExerciseRecord, 'id' | 'savedAt'>) {
  sessionStorage.setItem('golden-age.exercise.pending.v1', JSON.stringify(record))
}

export function takePendingWorkout(): Omit<ExerciseRecord, 'id' | 'savedAt'> | null {
  try {
    const value = sessionStorage.getItem('golden-age.exercise.pending.v1')
    sessionStorage.removeItem('golden-age.exercise.pending.v1')
    return value ? JSON.parse(value) as Omit<ExerciseRecord, 'id' | 'savedAt'> : null
  } catch { return null }
}

// Resumable in-progress practice state — which pass you're on, which
// questions are in it (the exact subset for a "retry missed" pass), and how
// far through it you got. Every answered question's attempt is already
// safely in Dexie the moment you tap Check; this only restores *where you
// were standing* so leaving mid-pass (even just to re-read the lesson)
// doesn't send you back to question 1. Kept in localStorage, not Dexie —
// it's resumability for this device's current pass, not study data, so it
// stays out of export/import.

const keyFor = (unitId: string) => `perfect-gmat:practice-progress:${unitId}`

export type PassMode = 'full' | 'retry'

export interface PassAnswer {
  questionId: string
  right: boolean
}

export interface PracticeProgressState {
  passMode: PassMode
  questionIds: string[]
  index: number
  passResults: PassAnswer[]
}

export function getPracticeProgress(unitId: string): PracticeProgressState | null {
  try {
    const raw = localStorage.getItem(keyFor(unitId))
    return raw ? (JSON.parse(raw) as PracticeProgressState) : null
  } catch {
    return null
  }
}

export function setPracticeProgress(unitId: string, state: PracticeProgressState): void {
  try {
    localStorage.setItem(keyFor(unitId), JSON.stringify(state))
  } catch {
    // Storage can be unavailable (private browsing quota) — losing
    // resumability isn't worth failing the practice session over.
  }
}

export function clearPracticeProgress(unitId: string): void {
  localStorage.removeItem(keyFor(unitId))
}

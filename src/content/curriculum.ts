import raw from './curriculum.json'
import type { Curriculum, Unit, Question } from './types'

// Statically imported -> bundled into the JS, so it's precached with the app
// shell automatically and needs no network fetch, ever.
export const curriculum = raw as Curriculum

/** Units in their authored order (the JSON is already sorted, but don't assume it). */
export function getUnits(): Unit[] {
  return [...curriculum.units].sort((a, b) => a.order - b.order)
}

export function getUnit(unitId: string): Unit | undefined {
  return curriculum.units.find((u) => u.id === unitId)
}

export function getNextUnit(unitId: string): Unit | undefined {
  const units = getUnits()
  const i = units.findIndex((u) => u.id === unitId)
  if (i === -1) return undefined
  return units[i + 1]
}

/** Distinct sections, in the order they first appear in the curriculum. */
export function getSections(): string[] {
  const seen: string[] = []
  for (const u of getUnits()) {
    if (!seen.includes(u.section)) seen.push(u.section)
  }
  return seen
}

export function getQuestion(unitId: string, questionId: string): Question | undefined {
  return getUnit(unitId)?.questions?.find((q) => q.id === questionId)
}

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

// Minimal, section-level fallback for logging a question under a unit whose
// content isn't authored yet (no questions to read a `type` off of). Once a
// unit is ready, its own first question's `type` is used instead — this
// never overrides real content.
const SECTION_TYPE_FALLBACK: Record<string, string> = {
  Quant: 'Problem Solving',
  Verbal: 'Critical Reasoning',
  'Data Insights': 'Data Sufficiency',
}

export function inferQuestionType(unit: Unit | undefined, section: string): string {
  if (unit?.questions && unit.questions.length > 0) {
    return unit.questions[0].type
  }
  return SECTION_TYPE_FALLBACK[section] ?? section
}

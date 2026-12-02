import { addDays, format, parse } from 'date-fns'

// The spaced-repetition ladder used for both missed practice questions and,
// later (M2), flashcards. Pure functions only — no DB, no Date.now() calls
// hidden inside; "today" is always passed in as a local YYYY-MM-DD string.

export type ReviewStage = 1 | 3 | 7 | 21 | 'solid'

const LADDER: ReviewStage[] = [1, 3, 7, 21, 'solid']
const YMD_FORMAT = 'yyyy-MM-dd'

export function parseYmd(ymd: string): Date {
  return parse(ymd, YMD_FORMAT, new Date())
}

export function formatYmd(date: Date): string {
  return format(date, YMD_FORMAT)
}

export function addDaysYmd(ymd: string, days: number): string {
  return formatYmd(addDays(parseYmd(ymd), days))
}

export interface ReviewState {
  stage: ReviewStage
  dueDate: string | null
}

/** A fresh review item for a question/card just missed: stage 1, due tomorrow. */
export function startReview(today: string): ReviewState {
  return { stage: 1, dueDate: addDaysYmd(today, 1) }
}

/**
 * Advance the ladder after a review session.
 * - hit: move up one rung (1 -> 3 -> 7 -> 21 -> solid, then stays solid)
 * - miss: drop straight back to day 1, regardless of current stage
 */
export function advanceReview(
  current: ReviewStage,
  result: 'hit' | 'miss',
  today: string,
): ReviewState {
  if (result === 'miss') {
    return { stage: 1, dueDate: addDaysYmd(today, 1) }
  }
  const i = LADDER.indexOf(current)
  const next = LADDER[Math.min(i + 1, LADDER.length - 1)]
  if (next === 'solid') {
    return { stage: 'solid', dueDate: null }
  }
  return { stage: next, dueDate: addDaysYmd(today, next) }
}

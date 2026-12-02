import { db } from '../db/schema'
import { getQuestion } from '../content/curriculum'
import type { Question } from '../content/types'
import { selectDueItems } from '../logic/dueQueue'
import { advanceReviewItem } from './reviewItems'
import { nowIso, todayYmd } from './time'
import type { Attempt, ReviewItem } from '../db/types'

export interface DueReviewEntry {
  item: ReviewItem
  attempt: Attempt
  /** Present only when this attempt came from a unit — logged (OG) attempts have no stored question. */
  question: Question | undefined
}

export async function getDueReviewItems(today: string = todayYmd()): Promise<DueReviewEntry[]> {
  const items = await db.reviewItems.where('kind').equals('question').toArray()
  const due = selectDueItems(items, today)
  const entries: DueReviewEntry[] = []
  for (const item of due) {
    const attempt = await db.attempts.get(item.attemptId)
    if (!attempt) continue
    const question = attempt.unitId ? getQuestion(attempt.unitId, attempt.questionId) : undefined
    entries.push({ item, attempt, question })
  }
  return entries
}

/**
 * Records a re-encounter of a due item as a fresh (never first-try) attempt,
 * then advances its review ladder. Used for both auto-graded curriculum
 * questions and self-reported logged (OG) questions — callers decide `result`.
 */
export async function recordReviewAnswer(
  entry: DueReviewEntry,
  sessionId: string,
  result: 'hit' | 'miss',
  seconds: number,
): Promise<void> {
  const now = nowIso()
  await db.attempts.add({
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    source: entry.attempt.source,
    questionRef: entry.attempt.questionRef,
    questionId: entry.attempt.questionId,
    unitId: entry.attempt.unitId,
    section: entry.attempt.section,
    questionType: entry.attempt.questionType,
    topic: entry.attempt.topic,
    difficulty: entry.attempt.difficulty,
    seconds,
    result: result === 'hit' ? 'right' : 'wrong',
    firstTry: false,
    missReason: null,
    takeaway: null,
    sessionId,
  })
  await advanceReviewItem(entry.item.id, result)
}

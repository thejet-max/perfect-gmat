import { db } from '../db/schema'
import { startReview } from '../logic/reviewLadder'
import { nowIso, todayYmd } from './time'
import type { Attempt, AttemptResult, MissReason } from '../db/types'

export interface LogEntryInput {
  source: string
  questionRef: string
  section: string
  questionType: string
  topic: string
  difficulty: string
  seconds: number
  result: AttemptResult
  missReason: MissReason
  takeaway: string | null
}

/**
 * Logs a question from your own study material (an Official Guide book,
 * say) — never curriculum content. `unitId`/`questionId` are left blank:
 * there's no curriculum question backing this attempt to look up.
 */
export async function logAttempt(input: LogEntryInput): Promise<string> {
  const now = nowIso()
  const id = crypto.randomUUID()
  const sessionId = await (async () => {
    // A single short-lived session per logged entry — logging one question
    // doesn't warrant tracking elapsed minutes the way a practice pass does.
    const sid = crypto.randomUUID()
    await db.sessions.add({
      id: sid,
      createdAt: now,
      updatedAt: now,
      startedAt: now,
      endedAt: now,
      kind: 'log',
      minutes: 0,
    })
    return sid
  })()

  await db.attempts.add({
    id,
    createdAt: now,
    updatedAt: now,
    source: input.source,
    questionRef: input.questionRef,
    questionId: '',
    unitId: '',
    section: input.section,
    questionType: input.questionType,
    topic: input.topic,
    difficulty: input.difficulty,
    seconds: input.seconds,
    result: input.result,
    firstTry: true,
    missReason: input.missReason,
    takeaway: input.takeaway,
    sessionId,
  })

  if (input.result === 'wrong' || input.result === 'guessed') {
    const { stage, dueDate } = startReview(todayYmd())
    await db.reviewItems.add({
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      attemptId: id,
      kind: 'question',
      stage,
      dueDate,
      lastResult: input.result,
    })
  }

  return id
}

export async function updateLoggedAttempt(
  id: string,
  patch: Partial<Omit<LogEntryInput, 'seconds'>> & { seconds?: number },
): Promise<void> {
  await db.attempts.update(id, { ...patch, updatedAt: nowIso() })
}

/** Deletes an attempt and any reviewItem it spawned. Works for logged or curriculum attempts alike. */
export async function deleteAttempt(id: string): Promise<void> {
  await db.transaction('rw', [db.attempts, db.reviewItems], async () => {
    await db.reviewItems.where('attemptId').equals(id).delete()
    await db.attempts.delete(id)
  })
}

export async function getAllAttempts(): Promise<Attempt[]> {
  return db.attempts.orderBy('createdAt').reverse().toArray()
}

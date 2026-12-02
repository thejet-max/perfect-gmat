import { db } from '../db/schema'
import { curriculum, getQuestion, getUnit } from '../content/curriculum'
import { startReview } from '../logic/reviewLadder'
import { evaluateMastery, type MasteryResult } from '../logic/mastery'
import { refreshAllUnitStatuses } from './unitProgress'
import { nowIso, todayYmd } from './time'

export interface RecordAttemptInput {
  unitId: string
  questionId: string
  sessionId: string
  seconds: number
  result: 'right' | 'wrong'
}

/** Records one practice attempt. firstTry is derived from attempt history, never passed in. */
export async function recordPracticeAttempt(
  input: RecordAttemptInput,
): Promise<{ firstTry: boolean }> {
  const question = getQuestion(input.unitId, input.questionId)
  if (!question) throw new Error(`Unknown question ${input.questionId}`)

  const priorCount = await db.attempts.where('questionId').equals(input.questionId).count()
  const firstTry = priorCount === 0
  const now = nowIso()
  const attemptId = crypto.randomUUID()

  await db.attempts.add({
    id: attemptId,
    createdAt: now,
    updatedAt: now,
    source: 'Perfect GMAT',
    questionRef: input.questionId,
    questionId: input.questionId,
    unitId: input.unitId,
    section: question.section,
    questionType: question.type,
    topic: question.topic,
    difficulty: question.difficulty,
    seconds: input.seconds,
    result: input.result,
    firstTry,
    missReason: null,
    takeaway: null,
    sessionId: input.sessionId,
  })

  if (input.result === 'wrong') {
    const { stage, dueDate } = startReview(todayYmd())
    await db.reviewItems.add({
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      attemptId,
      kind: 'question',
      stage,
      dueDate,
      lastResult: input.result,
    })
  }

  return { firstTry }
}

export interface MasteryCheckResult extends MasteryResult {
  justMastered: boolean
}

/** Re-evaluates mastery for a unit from its first-try attempt history and persists it. */
export async function checkAndApplyMastery(unitId: string): Promise<MasteryCheckResult> {
  const unit = getUnit(unitId)
  const total = unit?.questions?.length ?? 0

  const firstTryAttempts = await db.attempts
    .where('unitId')
    .equals(unitId)
    .and((a) => a.firstTry)
    .sortBy('createdAt')
  const results = firstTryAttempts.map((a) => a.result === 'right')

  const evalResult = evaluateMastery(total, results, curriculum.masteryRule)

  const row = await db.unitProgress.where('unitId').equals(unitId).first()
  const wasMastered = row?.masteredAt != null
  const now = nowIso()
  const justMastered = evalResult.mastered && !wasMastered

  if (row) {
    await db.unitProgress.update(row.id, {
      firstTryCorrect: evalResult.correct,
      firstTryTotal: results.length,
      ...(justMastered ? { masteredAt: now } : {}),
      updatedAt: now,
    })
  } else {
    await db.unitProgress.add({
      id: crypto.randomUUID(),
      unitId,
      status: 'open',
      lessonDoneAt: null,
      firstTryCorrect: evalResult.correct,
      firstTryTotal: results.length,
      masteredAt: evalResult.mastered ? now : null,
      createdAt: now,
      updatedAt: now,
    })
  }

  if (justMastered) {
    // Persists this unit's own status as 'mastered' and opens the next one.
    await refreshAllUnitStatuses()
  }

  return { ...evalResult, justMastered }
}

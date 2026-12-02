import { db } from '../db/schema'
import { advanceReview, type ReviewStage } from '../logic/reviewLadder'
import { nowIso, todayYmd } from './time'

/** Advances one reviewItem's ladder (question or card) after it's been reviewed. */
export async function advanceReviewItem(itemId: string, result: 'hit' | 'miss'): Promise<void> {
  const item = await db.reviewItems.get(itemId)
  if (!item) return
  const { stage, dueDate } = advanceReview(item.stage as ReviewStage, result, todayYmd())
  await db.reviewItems.update(itemId, {
    stage,
    dueDate,
    lastResult: result === 'hit' ? 'right' : 'wrong',
    updatedAt: nowIso(),
  })
}

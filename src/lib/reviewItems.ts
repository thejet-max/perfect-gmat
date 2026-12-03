import { db } from '../db/schema'
import { advanceReview, type ReviewStage } from '../logic/reviewLadder'
import type { ReviewItem } from '../db/types'
import { nowIso, todayYmd } from './time'

/**
 * Advances one reviewItem's ladder (question or card) after it's been
 * reviewed. Returns the item as it was beforehand so the caller can undo.
 */
export async function advanceReviewItem(
  itemId: string,
  result: 'hit' | 'miss',
): Promise<ReviewItem | undefined> {
  const item = await db.reviewItems.get(itemId)
  if (!item) return undefined
  const { stage, dueDate } = advanceReview(item.stage as ReviewStage, result, todayYmd())
  await db.reviewItems.update(itemId, {
    stage,
    dueDate,
    lastResult: result === 'hit' ? 'right' : 'wrong',
    updatedAt: nowIso(),
  })
  return item
}

/** Puts a reviewItem back exactly as a prior advanceReviewItem found it. */
export async function restoreReviewItem(snapshot: ReviewItem): Promise<void> {
  await db.reviewItems.put(snapshot)
}

import { db } from '../db/schema'
import { startReview } from '../logic/reviewLadder'
import { selectDueItems } from '../logic/dueQueue'
import { advanceReviewItem } from './reviewItems'
import { nowIso, todayYmd } from './time'
import type { Card, ReviewItem } from '../db/types'

export interface NewCardInput {
  front: string
  back: string
  deck: string
  sourceAttemptId?: string | null
}

/**
 * Creates a card and starts it in the review ladder at stage 1, due
 * tomorrow — same treatment as a freshly missed question. A reviewItem's
 * `attemptId` field holds the card's own id when `kind === 'card'` (the
 * schema gives reviewItems one generic reference field for both question and
 * card attempts; there's no separate `cardId` column).
 */
export async function createCard(input: NewCardInput): Promise<string> {
  const now = nowIso()
  const id = crypto.randomUUID()
  await db.cards.add({
    id,
    createdAt: now,
    updatedAt: now,
    front: input.front,
    back: input.back,
    deck: input.deck,
    sourceAttemptId: input.sourceAttemptId ?? null,
  })
  const { stage, dueDate } = startReview(todayYmd())
  await db.reviewItems.add({
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    attemptId: id,
    kind: 'card',
    stage,
    dueDate,
    lastResult: 'wrong',
  })
  return id
}

export interface DueCardEntry {
  item: ReviewItem
  card: Card
}

export async function getDueCards(today: string = todayYmd()): Promise<DueCardEntry[]> {
  const items = await db.reviewItems.where('kind').equals('card').toArray()
  const due = selectDueItems(items, today)
  const entries: DueCardEntry[] = []
  for (const item of due) {
    const card = await db.cards.get(item.attemptId)
    if (card) entries.push({ item, card })
  }
  return entries
}

export async function recordCardOutcome(itemId: string, result: 'hit' | 'miss'): Promise<void> {
  await advanceReviewItem(itemId, result)
}

export async function deleteCard(cardId: string): Promise<void> {
  await db.transaction('rw', [db.cards, db.reviewItems], async () => {
    await db.reviewItems
      .where('attemptId')
      .equals(cardId)
      .and((r) => r.kind === 'card')
      .delete()
    await db.cards.delete(cardId)
  })
}

export async function listAllCards(): Promise<Card[]> {
  return db.cards.orderBy('createdAt').reverse().toArray()
}

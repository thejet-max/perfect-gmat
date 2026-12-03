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

/** Returns the reviewItem as it was before grading, for undo. */
export async function recordCardOutcome(
  itemId: string,
  result: 'hit' | 'miss',
): Promise<ReviewItem | undefined> {
  return advanceReviewItem(itemId, result)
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

export interface DeckSummary {
  deck: string
  count: number
}

export async function listDecks(): Promise<DeckSummary[]> {
  const cards = await db.cards.toArray()
  const counts = new Map<string, number>()
  for (const c of cards) counts.set(c.deck, (counts.get(c.deck) ?? 0) + 1)
  return [...counts.entries()]
    .map(([deck, count]) => ({ deck, count }))
    .sort((a, b) => a.deck.localeCompare(b.deck))
}

export async function deckExists(deck: string): Promise<boolean> {
  return (await db.cards.where('deck').equals(deck).count()) > 0
}

/** All cards in a deck, oldest first — unlike getDueCards, not gated by dueDate: for studying ahead of schedule. */
export async function getCardsInDeck(deck: string): Promise<Card[]> {
  return db.cards.where('deck').equals(deck).sortBy('createdAt')
}

/** The reviewItem that tracks one card's ladder position (see createCard's note on the shared id field). */
export async function getCardReviewItemId(cardId: string): Promise<string | undefined> {
  const item = await db.reviewItems
    .where('attemptId')
    .equals(cardId)
    .and((r) => r.kind === 'card')
    .first()
  return item?.id
}

export async function createCardsBulk(inputs: NewCardInput[]): Promise<void> {
  for (const input of inputs) {
    await createCard(input)
  }
}

/**
 * Cards whose most recent grading was a miss — across every deck, so you can
 * study just your weak spots regardless of which deck they came from.
 * `lastResult` defaults to 'wrong' as a placeholder on a freshly created
 * card that's never actually been graded, so that alone isn't "missed" —
 * `updatedAt !== createdAt` confirms advanceReviewItem has actually run.
 */
export async function getMissedCards(): Promise<Card[]> {
  const items = await db.reviewItems
    .where('kind')
    .equals('card')
    .and((r) => r.lastResult === 'wrong' && r.updatedAt !== r.createdAt)
    .toArray()
  const cards = await Promise.all(items.map((i) => db.cards.get(i.attemptId)))
  return cards.filter((c): c is Card => !!c)
}

import type { ReviewItem } from '../db/types'

/**
 * Items due for review today or overdue, oldest due date first. `solid`
 * items have no dueDate and are never due again.
 */
export function selectDueItems<T extends Pick<ReviewItem, 'dueDate'>>(
  items: T[],
  today: string,
): T[] {
  return items
    .filter((item) => item.dueDate !== null && item.dueDate <= today)
    .sort((a, b) => (a.dueDate as string).localeCompare(b.dueDate as string))
}

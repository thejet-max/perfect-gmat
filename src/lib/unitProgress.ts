import { db } from '../db/schema'
import { getUnits } from '../content/curriculum'
import { computeUnitStatuses } from '../logic/progress'
import type { UnitProgress } from '../db/types'
import { nowIso } from './time'
import { clearPracticeProgress } from './practiceProgress'

export async function getMasteredUnitIds(): Promise<Set<string>> {
  // masteredAt is the source of truth; `status` is a cached field derived
  // from it by this module, never the other way around.
  const rows = await db.unitProgress.filter((r) => r.masteredAt !== null).toArray()
  return new Set(rows.map((r) => r.unitId))
}

export async function getUnitProgressRow(unitId: string): Promise<UnitProgress | undefined> {
  return db.unitProgress.where('unitId').equals(unitId).first()
}

/**
 * Recomputes locked/open/mastered for every unit from the current mastered
 * set and writes any rows that changed. Lazily creates a row the first time
 * a unit becomes open or mastered (a unit with no row yet is implicitly
 * 'locked', except the very first unit in the curriculum).
 */
export async function refreshAllUnitStatuses(): Promise<void> {
  const mastered = await getMasteredUnitIds()
  const statuses = computeUnitStatuses(getUnits(), mastered)
  const existingRows = await db.unitProgress.toArray()
  const byUnitId = new Map(existingRows.map((r) => [r.unitId, r]))
  const now = nowIso()

  await db.transaction('rw', db.unitProgress, async () => {
    for (const [unitId, status] of Object.entries(statuses)) {
      const row = byUnitId.get(unitId)
      if (row) {
        if (row.status !== status) {
          await db.unitProgress.update(row.id, { status, updatedAt: now })
        }
      } else if (status !== 'locked') {
        await db.unitProgress.add({
          id: crypto.randomUUID(),
          unitId,
          status,
          lessonDoneAt: null,
          firstTryCorrect: 0,
          firstTryTotal: 0,
          masteredAt: null,
          createdAt: now,
          updatedAt: now,
        })
      }
    }
  })
}

export async function markLessonDone(unitId: string): Promise<void> {
  const now = nowIso()
  const row = await getUnitProgressRow(unitId)
  if (row) {
    if (!row.lessonDoneAt) {
      await db.unitProgress.update(row.id, { lessonDoneAt: now, updatedAt: now })
    }
  } else {
    await db.unitProgress.add({
      id: crypto.randomUUID(),
      unitId,
      status: 'open',
      lessonDoneAt: now,
      firstTryCorrect: 0,
      firstTryTotal: 0,
      masteredAt: null,
      createdAt: now,
      updatedAt: now,
    })
  }
}

/**
 * Wipes a unit's own practice history (attempts + their reviewItems) and
 * resets its first-try tally so it can be taken fresh. Deliberately does
 * NOT re-lock any unit already opened/mastered downstream of it.
 */
export async function restartUnit(unitId: string): Promise<void> {
  clearPracticeProgress(unitId)
  await db.transaction('rw', [db.attempts, db.reviewItems, db.unitProgress], async () => {
    const attemptIds = await db.attempts.where('unitId').equals(unitId).primaryKeys()
    if (attemptIds.length > 0) {
      await db.reviewItems.where('attemptId').anyOf(attemptIds).delete()
    }
    await db.attempts.where('unitId').equals(unitId).delete()

    const row = await db.unitProgress.where('unitId').equals(unitId).first()
    const now = nowIso()
    if (row) {
      await db.unitProgress.update(row.id, {
        firstTryCorrect: 0,
        firstTryTotal: 0,
        masteredAt: null,
        status: row.masteredAt != null ? 'open' : row.status,
        updatedAt: now,
      })
    }
  })
}

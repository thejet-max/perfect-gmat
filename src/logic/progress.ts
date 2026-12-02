import type { Unit } from '../content/types'
import type { UnitStatus } from '../db/types'

/**
 * Pure derivation of every unit's lock status from the ordered unit list and
 * the set of unit ids already mastered. The very first unit (by `order`) is
 * always open; every other unit is open once the one immediately before it
 * (in order) is mastered, locked otherwise. This runs over *all* units,
 * "coming" ones included, so the chain advances even through content that
 * isn't written yet.
 */
export function computeUnitStatuses(
  units: Unit[],
  masteredUnitIds: ReadonlySet<string>,
): Record<string, UnitStatus> {
  const ordered = [...units].sort((a, b) => a.order - b.order)
  const result: Record<string, UnitStatus> = {}

  ordered.forEach((unit, i) => {
    if (masteredUnitIds.has(unit.id)) {
      result[unit.id] = 'mastered'
      return
    }
    if (i === 0) {
      result[unit.id] = 'open'
      return
    }
    const prev = ordered[i - 1]
    result[unit.id] = masteredUnitIds.has(prev.id) ? 'open' : 'locked'
  })

  return result
}

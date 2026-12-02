import { getUnits } from '../content/curriculum'
import { isReady, type ReadyUnit } from '../content/types'
import { getMasteredUnitIds } from './unitProgress'

/** Mastered units with authored content — the only valid drill pools (extra reps, no mastery stakes). */
export async function getDrillableUnits(): Promise<ReadyUnit[]> {
  const mastered = await getMasteredUnitIds()
  return getUnits().filter((u): u is ReadyUnit => isReady(u) && mastered.has(u.id))
}

// Recording a drill attempt reuses lib/practice's recordPracticeAttempt
// directly: it already derives `firstTry` from attempt history (always false
// here, since the unit's been fully attempted before) and writes to the same
// `attempts`/`reviewItems` tables. The only difference from Practice is the
// session's `kind` ('drill' vs 'learn') and that nothing calls
// checkAndApplyMastery afterward — a drill pass never changes mastery.

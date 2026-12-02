import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { getUnits } from '../content/curriculum'
import { isReady } from '../content/types'
import { computeUnitStatuses } from '../logic/progress'
import { sectionColorClasses } from '../components/sectionColors'
import type { UnitStatus } from '../db/types'

const STATUS_BADGE: Record<UnitStatus, string> = {
  locked: '🔒',
  open: '',
  mastered: '✅',
}

export function Learn() {
  const progressRows = useLiveQuery(() => db.unitProgress.toArray())
  const units = getUnits()

  const statuses = useMemo<Record<string, UnitStatus> | undefined>(() => {
    if (!progressRows) return undefined
    const mastered = new Set(
      progressRows.filter((r) => r.masteredAt != null).map((r) => r.unitId),
    )
    return computeUnitStatuses(units, mastered)
  }, [progressRows, units])

  const scoreByUnit = useMemo(() => {
    const map = new Map<string, { correct: number; total: number }>()
    for (const row of progressRows ?? []) {
      map.set(row.unitId, { correct: row.firstTryCorrect, total: row.firstTryTotal })
    }
    return map
  }, [progressRows])

  return (
    <div className="px-4 pt-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Perfect GMAT</h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            {units.filter((u) => isReady(u)).length} of {units.length} units ready
          </p>
        </div>
        <Link
          to="/drill"
          className="shrink-0 rounded-full border border-neutral-300 px-3 text-xs font-medium text-neutral-600 dark:border-neutral-700 dark:text-neutral-400"
          style={{ minHeight: 44, display: 'flex', alignItems: 'center' }}
        >
          Drill
        </Link>
      </div>

      <ul className="mt-5 flex flex-col gap-2">
        {units.map((unit) => {
          const status = statuses?.[unit.id] ?? 'locked'
          const content = isReady(unit)
          const score = scoreByUnit.get(unit.id)
          const interactive = content

          const row = (
            <div
              className={`flex min-h-[64px] items-center gap-3 rounded-2xl border border-neutral-200 px-4 py-3 dark:border-neutral-800 ${
                interactive ? 'active:bg-neutral-50 dark:active:bg-neutral-900' : 'opacity-60'
              }`}
            >
              <span
                className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${sectionColorClasses(unit.section)}`}
              >
                {unit.section}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{unit.title}</div>
                <div className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                  {unit.goal}
                </div>
              </div>
              <div className="shrink-0 text-right text-xs font-medium text-neutral-500 dark:text-neutral-400">
                {!content ? (
                  <span className="rounded-full bg-neutral-100 px-2 py-1 dark:bg-neutral-800">
                    Coming soon
                  </span>
                ) : status === 'mastered' ? (
                  <span>
                    {STATUS_BADGE.mastered} {score ? `${score.correct}/${score.total}` : ''}
                  </span>
                ) : status === 'locked' ? (
                  <span>{STATUS_BADGE.locked}</span>
                ) : (
                  <span className="text-indigo-600 dark:text-indigo-400">Open</span>
                )}
              </div>
            </div>
          )

          return (
            <li key={unit.id}>
              {interactive ? (
                <Link to={`/units/${unit.id}`} aria-label={unit.title}>
                  {row}
                </Link>
              ) : (
                row
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

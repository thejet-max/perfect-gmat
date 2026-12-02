import { useState } from 'react'
import { useParams, Navigate, Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { getUnit, getUnits } from '../content/curriculum'
import { isReady } from '../content/types'
import { computeUnitStatuses } from '../logic/progress'
import { restartUnit } from '../lib/unitProgress'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { LessonStep } from './unit/LessonStep'
import { ExamplesStep } from './unit/ExamplesStep'
import { PracticeStep } from './unit/PracticeStep'

type Step = 'lesson' | 'examples' | 'practice'
const STEPS: Step[] = ['lesson', 'examples', 'practice']

export function UnitPage() {
  const { unitId } = useParams<{ unitId: string }>()
  const [step, setStep] = useState<Step>('lesson')
  const [confirmRestart, setConfirmRestart] = useState(false)

  const progressRows = useLiveQuery(() => db.unitProgress.toArray())
  const attemptCount = useLiveQuery(
    () => (unitId ? db.attempts.where('unitId').equals(unitId).count() : Promise.resolve(0)),
    [unitId],
  )

  if (!unitId) return <Navigate to="/" replace />
  const unit = getUnit(unitId)
  if (!unit || !isReady(unit)) return <Navigate to="/" replace />

  const mastered = new Set(
    (progressRows ?? []).filter((r) => r.masteredAt != null).map((r) => r.unitId),
  )
  const status = computeUnitStatuses(getUnits(), mastered)[unit.id] ?? 'locked'

  async function handleRestart() {
    if (!unit) return
    await restartUnit(unit.id)
    setConfirmRestart(false)
    setStep('lesson')
  }

  return (
    <div className="px-4 pt-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to="/" className="text-sm text-indigo-600 dark:text-indigo-400">
            ← Units
          </Link>
          <h1 className="mt-1 text-xl font-bold">{unit.title}</h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">{unit.goal}</p>
        </div>
        {!!attemptCount && (
          <button
            type="button"
            onClick={() => setConfirmRestart(true)}
            className="shrink-0 rounded-full border border-neutral-300 px-3 text-xs font-medium text-neutral-600 dark:border-neutral-700 dark:text-neutral-400"
            style={{ minHeight: 44 }}
          >
            Restart unit
          </button>
        )}
      </div>

      <div className="mt-4 flex gap-1 rounded-xl bg-neutral-100 p-1 text-sm font-medium dark:bg-neutral-900">
        {STEPS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStep(s)}
            className={`flex-1 rounded-lg py-2 capitalize ${
              step === s
                ? 'bg-white shadow dark:bg-neutral-800'
                : 'text-neutral-500 dark:text-neutral-400'
            }`}
            style={{ minHeight: 44 }}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {step === 'lesson' && <LessonStep unit={unit} onContinue={() => setStep('examples')} />}
        {step === 'examples' && (
          <ExamplesStep unit={unit} onContinue={() => setStep('practice')} />
        )}
        {step === 'practice' && (
          <PracticeStep
            unit={unit}
            locked={status === 'locked'}
            onRereadLesson={() => setStep('lesson')}
          />
        )}
      </div>

      <ConfirmDialog
        open={confirmRestart}
        title={`Restart ${unit.title}?`}
        description="This deletes all practice history for this unit — attempts and review items — and lets you retake it fresh. Lesson and example progress is kept. This can't be undone."
        confirmLabel="Restart unit"
        danger
        onConfirm={() => void handleRestart()}
        onCancel={() => setConfirmRestart(false)}
      />
    </div>
  )
}

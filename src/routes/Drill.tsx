import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getDrillableUnits } from '../lib/drill'
import { recordPracticeAttempt } from '../lib/practice'
import { useSession } from '../lib/useSession'
import { QuestionCard } from '../components/QuestionCard'
import { sectionColorClasses } from '../components/sectionColors'
import type { ReadyUnit } from '../content/types'

export function Drill() {
  // Dexie tracks which tables getDrillableUnits() touches (unitProgress), so
  // this re-derives automatically whenever a unit is freshly mastered.
  const drillableUnits = useLiveQuery(() => getDrillableUnits(), [])

  const [selected, setSelected] = useState<ReadyUnit | null>(null)

  if (selected) {
    return <DrillSession unit={selected} onDone={() => setSelected(null)} />
  }

  return (
    <div className="px-4 pt-6">
      <h1 className="text-2xl font-bold">Drill</h1>
      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
        Extra reps on units you've already mastered — doesn't affect mastery or first-try stats.
      </p>

      {drillableUnits === undefined ? null : drillableUnits.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-neutral-200 p-5 text-center dark:border-neutral-800">
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Master a unit in Learn first — it'll show up here for extra practice.
          </p>
        </div>
      ) : (
        <ul className="mt-5 flex flex-col gap-2">
          {drillableUnits.map((unit) => (
            <li key={unit.id}>
              <button
                type="button"
                onClick={() => setSelected(unit)}
                className="flex min-h-[56px] w-full items-center gap-3 rounded-2xl border border-neutral-200 px-4 py-3 text-left dark:border-neutral-800"
              >
                <span
                  className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${sectionColorClasses(unit.section)}`}
                >
                  {unit.section}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{unit.title}</span>
                <span className="shrink-0 text-xs text-neutral-500 dark:text-neutral-400">
                  {unit.questions.length} questions
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function DrillSession({ unit, onDone }: { unit: ReadyUnit; onDone: () => void }) {
  const sessionId = useSession('drill')
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const [correctCount, setCorrectCount] = useState(0)
  const [done, setDone] = useState(false)
  const startRef = useRef(Date.now())

  const questions = useMemo(() => unit.questions, [unit])
  const question = questions[index]

  useEffect(() => {
    startRef.current = Date.now()
  }, [index])

  if (done) {
    return (
      <div className="px-4 pt-6">
        <div className="rounded-2xl border border-neutral-200 p-5 text-center dark:border-neutral-800">
          <div className="text-3xl">🔁</div>
          <h2 className="mt-2 text-lg font-semibold">
            {correctCount}/{questions.length} on this drill
          </h2>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            Doesn't change {unit.title}'s mastery — just extra reps.
          </p>
          <button
            type="button"
            onClick={onDone}
            className="mt-5 w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white"
            style={{ minHeight: 44 }}
          >
            Done
          </button>
        </div>
      </div>
    )
  }

  async function handlePrimary() {
    if (!checked) {
      if (!selected || !sessionId) return
      const seconds = Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
      const right = selected === question.answer
      await recordPracticeAttempt({
        unitId: unit.id,
        questionId: question.id,
        sessionId,
        seconds,
        result: right ? 'right' : 'wrong',
      })
      if (right) setCorrectCount((c) => c + 1)
      setChecked(true)
      return
    }
    if (index === questions.length - 1) {
      setDone(true)
      return
    }
    setIndex((i) => i + 1)
    setSelected(null)
    setChecked(false)
  }

  return (
    <div className="px-4 pt-6">
      <button type="button" onClick={onDone} className="text-sm text-indigo-600 dark:text-indigo-400">
        ← Drill
      </button>
      <h1 className="mt-1 text-xl font-bold">{unit.title}</h1>
      <div className="mt-4">
        <QuestionCard
          question={question}
          selected={selected}
          checked={checked}
          onSelect={setSelected}
          primaryLabel={checked ? (index === questions.length - 1 ? 'Finish' : 'Next') : 'Check'}
          onPrimary={() => void handlePrimary()}
          header={
            <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Drill · question {index + 1} of {questions.length}
            </div>
          }
        />
      </div>
    </div>
  )
}

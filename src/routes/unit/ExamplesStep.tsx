import { useState } from 'react'
import type { ReadyUnit } from '../../content/types'

interface Props {
  unit: ReadyUnit
  onContinue: () => void
}

export function ExamplesStep({ unit, onContinue }: Props) {
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)

  const examples = unit.examples
  const example = examples[index]
  const isLast = index === examples.length - 1
  const allStepsShown = revealed >= example.steps.length

  function goToExample(i: number) {
    setIndex(i)
    setRevealed(0)
    setShowAnswer(false)
  }

  function handlePrimary() {
    if (!allStepsShown) setRevealed((r) => r + 1)
    else if (!showAnswer) setShowAnswer(true)
    else if (!isLast) goToExample(index + 1)
    else onContinue()
  }

  const primaryLabel = !allStepsShown
    ? `Show step ${revealed + 1}`
    : !showAnswer
      ? 'Show answer'
      : isLast
        ? 'Continue to practice'
        : 'Next example'

  return (
    <div>
      <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
        Worked example {index + 1} of {examples.length}
      </div>
      <h2 className="mt-1 text-base font-semibold">{example.title}</h2>
      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{example.problem}</p>

      <ol className="mt-4 flex flex-col gap-2">
        {example.steps.slice(0, revealed).map((step, i) => (
          <li
            key={i}
            className="rounded-xl border border-neutral-200 px-3 py-2 text-sm dark:border-neutral-800"
          >
            <span className="font-semibold">Step {i + 1}. </span>
            {step}
          </li>
        ))}
      </ol>

      {showAnswer && (
        <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          Answer: {example.answer}
        </div>
      )}

      <div className="mt-5 flex flex-col gap-2">
        <button
          type="button"
          onClick={handlePrimary}
          className="w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white"
          style={{ minHeight: 44 }}
        >
          {primaryLabel}
        </button>

        {index > 0 && (
          <button
            type="button"
            onClick={() => goToExample(index - 1)}
            className="w-full rounded-xl py-2.5 text-sm font-medium text-neutral-500 dark:text-neutral-400"
            style={{ minHeight: 44 }}
          >
            Previous example
          </button>
        )}
      </div>
    </div>
  )
}

import type { ReactNode } from 'react'
import type { Question } from '../content/types'

interface Props {
  question: Question
  selected: string | null
  checked: boolean
  onSelect: (choiceId: string) => void
  primaryLabel: string
  onPrimary: () => void
  /** Small label above the prompt, e.g. "Practice · question 3 of 10". */
  header?: ReactNode
}

/**
 * The prompt/choices/check/explanation interaction shared by Practice,
 * Drill, and the Review queue's curriculum-sourced items.
 */
export function QuestionCard({
  question,
  selected,
  checked,
  onSelect,
  primaryLabel,
  onPrimary,
  header,
}: Props) {
  return (
    <div>
      {header}
      <p className="mt-2 whitespace-pre-line text-base leading-relaxed">{question.prompt}</p>

      <div className="mt-4 flex flex-col gap-2">
        {question.choices.map((choice) => {
          const isSelected = selected === choice.id
          const isCorrectChoice = choice.id === question.answer
          let classes = 'border-neutral-200 dark:border-neutral-800'
          if (checked) {
            if (isCorrectChoice) classes = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950'
            else if (isSelected) classes = 'border-red-500 bg-red-50 dark:bg-red-950'
          } else if (isSelected) {
            classes = 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950'
          }
          return (
            <button
              key={choice.id}
              type="button"
              disabled={checked}
              onClick={() => onSelect(choice.id)}
              className={`flex min-h-11 items-start gap-2 rounded-xl border px-3 py-2.5 text-left text-sm ${classes}`}
            >
              <span className="font-semibold">{choice.id}.</span>
              <span>{choice.text}</span>
            </button>
          )
        })}
      </div>

      {checked && (
        <div
          className={`mt-3 rounded-xl px-3 py-2 text-sm ${
            selected === question.answer
              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
              : 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-300'
          }`}
        >
          <div className="font-semibold">
            {selected === question.answer
              ? 'Correct'
              : `Incorrect — correct answer is ${question.answer}`}
          </div>
          <p className="mt-1 text-neutral-700 dark:text-neutral-300">{question.explanation}</p>
        </div>
      )}

      <button
        type="button"
        disabled={!checked && !selected}
        onClick={onPrimary}
        className="mt-5 w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white disabled:opacity-40"
        style={{ minHeight: 44 }}
      >
        {primaryLabel}
      </button>
    </div>
  )
}

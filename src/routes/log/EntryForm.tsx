import { useState, type ReactNode } from 'react'
import { getSections, getUnits, inferQuestionType } from '../../content/curriculum'
import type { LogFormState } from '../../lib/lastUsed'
import type { LogEntryInput } from '../../lib/log'

// Suggestions only (a <datalist>, not a rigid picklist) — the source field
// stays free text since curriculum.json doesn't define OG book names.
const SOURCE_SUGGESTIONS = [
  'OG 2026-2027',
  'OG Quant Review',
  'OG Verbal Review',
  'OG Data Insights Review',
  'Official Practice Exam 1',
  'Official Practice Exam 2',
  'Official Practice Exam 3',
  'Official Practice Exam 4',
  'Official Practice Exam 5',
  'Official Practice Exam 6',
]

const DIFFICULTIES = ['easy', 'medium', 'hard']
const RESULTS = ['right', 'wrong', 'guessed'] as const
const MISS_REASONS = ['concept', 'careless', 'timing', 'misread', 'trap'] as const

interface Props {
  initial: LogFormState
  submitLabel: string
  onSubmit: (input: LogEntryInput) => Promise<void>
  onChange?: (state: LogFormState) => void
  onCancel?: () => void
  onDelete?: () => void
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-11 flex-1 rounded-xl border px-3 py-2 text-sm font-medium capitalize ${
        active
          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
          : 'border-neutral-300 text-neutral-600 dark:border-neutral-700 dark:text-neutral-400'
      }`}
    >
      {children}
    </button>
  )
}

export function EntryForm({ initial, submitLabel, onSubmit, onChange, onCancel, onDelete }: Props) {
  const [state, setState] = useState<LogFormState>(initial)
  const [saving, setSaving] = useState(false)

  const sections = getSections()
  const units = getUnits().filter((u) => u.section === state.section)

  function update(patch: Partial<LogFormState>) {
    const next = { ...state, ...patch }
    setState(next)
    onChange?.(next)
  }

  function selectSection(section: string) {
    const firstUnit = getUnits().find((u) => u.section === section)
    update({ section, unitId: firstUnit?.id ?? '' })
  }

  async function handleSubmit() {
    if (!state.questionRef.trim() || !state.unitId) return
    setSaving(true)
    try {
      const unit = getUnits().find((u) => u.id === state.unitId)
      await onSubmit({
        source: state.source.trim() || 'Other',
        questionRef: state.questionRef.trim(),
        section: state.section,
        questionType: inferQuestionType(unit, state.section),
        topic: unit?.title ?? state.section,
        difficulty: state.difficulty,
        seconds: Number(state.seconds) || 0,
        result: state.result as LogEntryInput['result'],
        missReason:
          state.result === 'right' ? null : (state.missReason as LogEntryInput['missReason']),
        takeaway: state.takeaway.trim() || null,
      })
    } finally {
      setSaving(false)
    }
  }

  const needsMissReason = state.result !== 'right'

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label className="block text-sm font-medium" htmlFor="log-source">
          Source
        </label>
        <input
          id="log-source"
          list="log-source-suggestions"
          value={state.source}
          onChange={(e) => update({ source: e.target.value })}
          placeholder="OG 2026-2027"
          className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2.5 dark:border-neutral-700 dark:bg-neutral-900"
          style={{ minHeight: 44 }}
        />
        <datalist id="log-source-suggestions">
          {SOURCE_SUGGESTIONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>

      <div>
        <span className="block text-sm font-medium">Section</span>
        <div className="mt-1 flex gap-2">
          {sections.map((section) => (
            <Chip key={section} active={state.section === section} onClick={() => selectSection(section)}>
              {section}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium" htmlFor="log-topic">
          Topic
        </label>
        <select
          id="log-topic"
          value={state.unitId}
          onChange={(e) => update({ unitId: e.target.value })}
          className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2.5 dark:border-neutral-700 dark:bg-neutral-900"
          style={{ minHeight: 44 }}
        >
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.title}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium" htmlFor="log-ref">
          Question number
        </label>
        <input
          id="log-ref"
          value={state.questionRef}
          onChange={(e) => update({ questionRef: e.target.value })}
          placeholder="e.g. 47"
          autoFocus
          className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2.5 dark:border-neutral-700 dark:bg-neutral-900"
          style={{ minHeight: 44 }}
        />
      </div>

      <div>
        <span className="block text-sm font-medium">Difficulty</span>
        <div className="mt-1 flex gap-2">
          {DIFFICULTIES.map((d) => (
            <Chip key={d} active={state.difficulty === d} onClick={() => update({ difficulty: d })}>
              {d}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <span className="block text-sm font-medium">Result</span>
        <div className="mt-1 flex gap-2">
          {RESULTS.map((r) => (
            <Chip key={r} active={state.result === r} onClick={() => update({ result: r })}>
              {r}
            </Chip>
          ))}
        </div>
      </div>

      {needsMissReason && (
        <div>
          <span className="block text-sm font-medium">Miss reason</span>
          <div className="mt-1 flex flex-wrap gap-2">
            {MISS_REASONS.map((reason) => (
              <Chip
                key={reason}
                active={state.missReason === reason}
                onClick={() => update({ missReason: reason })}
              >
                {reason}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium" htmlFor="log-seconds">
          Seconds (optional)
        </label>
        <input
          id="log-seconds"
          type="number"
          min={0}
          value={state.seconds}
          onChange={(e) => update({ seconds: e.target.value })}
          className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2.5 dark:border-neutral-700 dark:bg-neutral-900"
          style={{ minHeight: 44 }}
        />
      </div>

      <div>
        <label className="block text-sm font-medium" htmlFor="log-takeaway">
          Takeaway (optional, 140 chars)
        </label>
        <textarea
          id="log-takeaway"
          value={state.takeaway}
          maxLength={140}
          rows={2}
          onChange={(e) => update({ takeaway: e.target.value })}
          className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2.5 dark:border-neutral-700 dark:bg-neutral-900"
        />
      </div>

      <div className="mt-2 flex flex-col gap-2">
        <button
          type="button"
          disabled={saving || !state.questionRef.trim()}
          onClick={() => void handleSubmit()}
          className="w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white disabled:opacity-50"
          style={{ minHeight: 44 }}
        >
          {submitLabel}
        </button>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="w-full rounded-xl border border-red-300 py-2.5 text-sm font-medium text-red-600 dark:border-red-900 dark:text-red-400"
            style={{ minHeight: 44 }}
          >
            Delete entry
          </button>
        )}
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="w-full rounded-xl py-2.5 text-sm font-medium text-neutral-500 dark:text-neutral-400"
            style={{ minHeight: 44 }}
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  )
}

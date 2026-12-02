import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/schema'
import { deleteAttempt, updateLoggedAttempt } from '../../lib/log'
import { createCard } from '../../lib/cards'
import { getSections, getUnits } from '../../content/curriculum'
import { EntryForm } from './EntryForm'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import type { LogFormState } from '../../lib/lastUsed'

const RESULT_BADGE: Record<string, string> = { right: '✓', wrong: '✗', guessed: '?' }
const RESULT_COLOR: Record<string, string> = {
  right: 'text-emerald-600 dark:text-emerald-400',
  wrong: 'text-red-600 dark:text-red-400',
  guessed: 'text-amber-600 dark:text-amber-400',
}

export function History() {
  const attempts = useLiveQuery(() => db.attempts.orderBy('createdAt').reverse().toArray())
  const [sectionFilter, setSectionFilter] = useState('all')
  const [resultFilter, setResultFilter] = useState('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [cardSaved, setCardSaved] = useState(false)

  const filtered = useMemo(() => {
    if (!attempts) return []
    return attempts.filter(
      (a) =>
        (sectionFilter === 'all' || a.section === sectionFilter) &&
        (resultFilter === 'all' || a.result === resultFilter),
    )
  }, [attempts, sectionFilter, resultFilter])

  if (!attempts) return null

  const open = openId ? attempts.find((a) => a.id === openId) : null

  if (open) {
    const isLogged = !open.unitId

    if (!isLogged) {
      return (
        <div className="px-4 pt-4">
          <button
            type="button"
            onClick={() => setOpenId(null)}
            className="text-sm text-indigo-600 dark:text-indigo-400"
          >
            ← History
          </button>
          <h1 className="mt-2 text-xl font-bold">
            {open.source} — {open.questionRef}
          </h1>
          <dl className="mt-4 flex flex-col gap-1 text-sm text-neutral-600 dark:text-neutral-400">
            <div>
              <dt className="inline font-medium">Topic: </dt>
              <dd className="inline">{open.topic}</dd>
            </div>
            <div>
              <dt className="inline font-medium">Result: </dt>
              <dd className={`inline capitalize ${RESULT_COLOR[open.result]}`}>{open.result}</dd>
            </div>
            <div>
              <dt className="inline font-medium">First try: </dt>
              <dd className="inline">{open.firstTry ? 'Yes' : 'No'}</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-neutral-500 dark:text-neutral-400">
            This came from a Learn unit, so it's read-only here — use "Restart unit" on the unit
            page to redo it.
          </p>
        </div>
      )
    }

    const initial: LogFormState = {
      source: open.source,
      section: open.section,
      unitId: getUnits().find((u) => u.title === open.topic)?.id ?? '',
      questionRef: open.questionRef,
      difficulty: open.difficulty,
      result: open.result,
      missReason: open.missReason,
      seconds: open.seconds ? String(open.seconds) : '',
      takeaway: open.takeaway ?? '',
    }

    return (
      <div className="px-4 pt-4">
        <button
          type="button"
          onClick={() => setOpenId(null)}
          className="text-sm text-indigo-600 dark:text-indigo-400"
        >
          ← History
        </button>
        <h1 className="mt-2 text-xl font-bold">Edit entry</h1>
        {cardSaved && (
          <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            Flashcard created — find it in Review.
          </div>
        )}
        <div className="mt-4">
          <EntryForm
            initial={initial}
            submitLabel="Save changes"
            onCancel={() => setOpenId(null)}
            onDelete={() => setConfirmDeleteId(open.id)}
            onSubmit={async (input) => {
              await updateLoggedAttempt(open.id, input)
              setOpenId(null)
            }}
          />
        </div>
        {open.takeaway && (
          <button
            type="button"
            onClick={() => {
              void createCard({
                front: `${open.topic} — ${open.source} ${open.questionRef}`,
                back: open.takeaway!,
                deck: open.topic,
                sourceAttemptId: open.id,
              }).then(() => setCardSaved(true))
            }}
            className="mt-3 w-full rounded-xl border border-neutral-300 py-2.5 text-sm font-medium text-neutral-700 dark:border-neutral-700 dark:text-neutral-300"
            style={{ minHeight: 44 }}
          >
            Make a flashcard from this takeaway
          </button>
        )}
        <ConfirmDialog
          open={confirmDeleteId === open.id}
          title="Delete this entry?"
          description="This removes the attempt and any review item it created. This can't be undone."
          confirmLabel="Delete"
          danger
          onConfirm={() => {
            void deleteAttempt(open.id).then(() => {
              setConfirmDeleteId(null)
              setOpenId(null)
            })
          }}
          onCancel={() => setConfirmDeleteId(null)}
        />
      </div>
    )
  }

  return (
    <div className="px-4 pt-4">
      <h1 className="text-2xl font-bold">History</h1>

      <div className="mt-3 flex gap-2">
        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
          className="min-h-11 flex-1 rounded-xl border border-neutral-300 px-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
        >
          <option value="all">All sections</option>
          {getSections().map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={resultFilter}
          onChange={(e) => setResultFilter(e.target.value)}
          className="min-h-11 flex-1 rounded-xl border border-neutral-300 px-2 text-sm capitalize dark:border-neutral-700 dark:bg-neutral-900"
        >
          <option value="all">All results</option>
          <option value="right">Right</option>
          <option value="wrong">Wrong</option>
          <option value="guessed">Guessed</option>
        </select>
      </div>
      <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
        {filtered.length} {filtered.length === 1 ? 'attempt' : 'attempts'}
      </p>

      <ul className="mt-3 flex flex-col gap-2">
        {filtered.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => setOpenId(a.id)}
              className="flex w-full min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-neutral-200 px-4 py-3 text-left dark:border-neutral-800"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">
                  {a.source} · {a.questionRef}
                </div>
                <div className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                  {a.topic}
                </div>
              </div>
              <span className={`shrink-0 text-lg font-bold ${RESULT_COLOR[a.result]}`}>
                {RESULT_BADGE[a.result]}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

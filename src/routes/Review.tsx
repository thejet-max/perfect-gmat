import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getDueReviewItems, recordReviewAnswer, type DueReviewEntry } from '../lib/review'
import { getDueCards, recordCardOutcome, createCard, type DueCardEntry } from '../lib/cards'
import { useSession } from '../lib/useSession'
import { todayYmd } from '../lib/time'
import { QuestionCard } from '../components/QuestionCard'

type Task = { type: 'question'; entry: DueReviewEntry } | { type: 'card'; entry: DueCardEntry }

const MISS_REASON_LABEL: Record<string, string> = {
  concept: 'Concept',
  careless: 'Careless',
  timing: 'Timing',
  misread: 'Misread',
  trap: 'Trap',
}

export function Review() {
  const sessionId = useSession('review')

  // Recomputes whenever reviewItems/attempts/cards change — answering an item
  // moves its dueDate forward, which drops it out of this list on its own.
  const tasks = useLiveQuery(async () => {
    const today = todayYmd()
    const [dueQuestions, dueCards] = await Promise.all([getDueReviewItems(today), getDueCards(today)])
    const questionTasks: Task[] = dueQuestions.map((entry) => ({ type: 'question', entry }))
    const cardTasks: Task[] = dueCards.map((entry) => ({ type: 'card', entry }))
    return [...questionTasks, ...cardTasks]
  }, [])

  const currentKey = tasks?.[0]?.entry.item.id ?? null

  const [selected, setSelected] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [showNewCard, setShowNewCard] = useState(false)
  const startRef = useRef(Date.now())

  useEffect(() => {
    setSelected(null)
    setChecked(false)
    setRevealed(false)
    startRef.current = Date.now()
  }, [currentKey])

  if (tasks === undefined) return null

  if (tasks.length === 0) {
    return (
      <div className="px-4 pt-6">
        <h1 className="text-2xl font-bold">Review</h1>
        <div className="mt-6 rounded-2xl border border-neutral-200 p-5 text-center dark:border-neutral-800">
          <div className="text-3xl">✅</div>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            All caught up — nothing due today.
          </p>
        </div>
        <NewCardToggle show={showNewCard} onToggle={setShowNewCard} />
      </div>
    )
  }

  async function handleCardPrimary(entry: DueCardEntry, result: 'hit' | 'miss') {
    await recordCardOutcome(entry.item.id, result)
  }

  async function handleLoggedPrimary(entry: DueReviewEntry, result: 'hit' | 'miss') {
    if (!sessionId) return
    const seconds = Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
    await recordReviewAnswer(entry, sessionId, result, seconds)
  }

  async function handleQuestionNext(entry: DueReviewEntry, right: boolean) {
    if (!sessionId) return
    const seconds = Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
    await recordReviewAnswer(entry, sessionId, right ? 'hit' : 'miss', seconds)
  }

  const task = tasks[0]

  return (
    <div className="px-4 pt-6">
      <h1 className="text-2xl font-bold">Review</h1>
      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
        {tasks.length} due today
      </p>

      <div className="mt-5">
        {task.type === 'card' ? (
          <CardFlip
            entry={task.entry}
            revealed={revealed}
            onReveal={() => setRevealed(true)}
            onAnswer={(result) => void handleCardPrimary(task.entry, result)}
          />
        ) : task.entry.question ? (
          <QuestionCard
            question={task.entry.question}
            selected={selected}
            checked={checked}
            onSelect={setSelected}
            primaryLabel={checked ? 'Next' : 'Check'}
            onPrimary={() => {
              if (!checked) {
                setChecked(true)
                return
              }
              void handleQuestionNext(task.entry, selected === task.entry.question!.answer)
            }}
            header={
              <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                Review question
              </div>
            }
          />
        ) : (
          <LoggedReminderCard
            entry={task.entry}
            onAnswer={(result) => void handleLoggedPrimary(task.entry, result)}
          />
        )}
      </div>

      <NewCardToggle show={showNewCard} onToggle={setShowNewCard} />
    </div>
  )
}

function NewCardToggle({ show, onToggle }: { show: boolean; onToggle: (show: boolean) => void }) {
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [deck, setDeck] = useState('General')
  const [saved, setSaved] = useState(false)

  if (!show) {
    return (
      <button
        type="button"
        onClick={() => onToggle(true)}
        className="mt-6 w-full rounded-xl border border-neutral-300 py-2.5 text-sm font-medium text-neutral-700 dark:border-neutral-700 dark:text-neutral-300"
        style={{ minHeight: 44 }}
      >
        + New card
      </button>
    )
  }

  return (
    <div className="mt-6 rounded-2xl border border-neutral-200 p-4 dark:border-neutral-800">
      <h2 className="text-sm font-semibold">New card</h2>
      {saved && (
        <p className="mt-2 text-sm text-emerald-600 dark:text-emerald-400">
          Saved — it's due tomorrow.
        </p>
      )}
      <div className="mt-3 flex flex-col gap-2">
        <input
          value={deck}
          onChange={(e) => setDeck(e.target.value)}
          placeholder="Deck (e.g. Formulas)"
          className="rounded-xl border border-neutral-300 px-3 py-2.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
          style={{ minHeight: 44 }}
        />
        <textarea
          value={front}
          onChange={(e) => setFront(e.target.value)}
          placeholder="Front"
          rows={2}
          className="rounded-xl border border-neutral-300 px-3 py-2.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
        />
        <textarea
          value={back}
          onChange={(e) => setBack(e.target.value)}
          placeholder="Back"
          rows={2}
          className="rounded-xl border border-neutral-300 px-3 py-2.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
        />
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!front.trim() || !back.trim()}
            onClick={() => {
              void createCard({ front: front.trim(), back: back.trim(), deck: deck.trim() || 'General' }).then(
                () => {
                  setFront('')
                  setBack('')
                  setSaved(true)
                  setTimeout(() => onToggle(false), 800)
                },
              )
            }}
            className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            style={{ minHeight: 44 }}
          >
            Save card
          </button>
          <button
            type="button"
            onClick={() => onToggle(false)}
            className="flex-1 rounded-xl py-2.5 text-sm font-medium text-neutral-500 dark:text-neutral-400"
            style={{ minHeight: 44 }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

function LoggedReminderCard({
  entry,
  onAnswer,
}: {
  entry: DueReviewEntry
  onAnswer: (result: 'hit' | 'miss') => void
}) {
  const { attempt } = entry
  return (
    <div className="rounded-2xl border border-neutral-200 p-5 dark:border-neutral-800">
      <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
        Go back to your book — no question text is stored here
      </div>
      <h2 className="mt-2 text-lg font-semibold">
        {attempt.source} — {attempt.questionRef}
      </h2>
      <dl className="mt-3 flex flex-col gap-1 text-sm text-neutral-600 dark:text-neutral-400">
        <div>
          <dt className="inline font-medium">Topic: </dt>
          <dd className="inline">{attempt.topic}</dd>
        </div>
        {attempt.missReason && (
          <div>
            <dt className="inline font-medium">Last miss: </dt>
            <dd className="inline">{MISS_REASON_LABEL[attempt.missReason] ?? attempt.missReason}</dd>
          </div>
        )}
        {attempt.takeaway && (
          <div>
            <dt className="inline font-medium">Your note: </dt>
            <dd className="inline">{attempt.takeaway}</dd>
          </div>
        )}
      </dl>
      <p className="mt-4 text-sm text-neutral-600 dark:text-neutral-400">
        Redo it, then tell us how it went.
      </p>
      <div className="mt-4 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => onAnswer('hit')}
          className="w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white"
          style={{ minHeight: 44 }}
        >
          Got it right
        </button>
        <button
          type="button"
          onClick={() => onAnswer('miss')}
          className="w-full rounded-xl border border-neutral-300 py-2.5 text-sm font-medium text-neutral-700 dark:border-neutral-700 dark:text-neutral-300"
          style={{ minHeight: 44 }}
        >
          Missed it again
        </button>
      </div>
    </div>
  )
}

function CardFlip({
  entry,
  revealed,
  onReveal,
  onAnswer,
}: {
  entry: DueCardEntry
  revealed: boolean
  onReveal: () => void
  onAnswer: (result: 'hit' | 'miss') => void
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 p-5 dark:border-neutral-800">
      <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
        {entry.card.deck}
      </div>
      <p className="mt-2 whitespace-pre-line text-base leading-relaxed">{entry.card.front}</p>
      {revealed && (
        <p className="mt-3 whitespace-pre-line rounded-xl bg-neutral-100 px-3 py-2 text-sm dark:bg-neutral-900">
          {entry.card.back}
        </p>
      )}
      <div className="mt-5 flex flex-col gap-2">
        {!revealed ? (
          <button
            type="button"
            onClick={onReveal}
            className="w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white"
            style={{ minHeight: 44 }}
          >
            Show answer
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onAnswer('hit')}
              className="w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white"
              style={{ minHeight: 44 }}
            >
              Got it
            </button>
            <button
              type="button"
              onClick={() => onAnswer('miss')}
              className="w-full rounded-xl border border-neutral-300 py-2.5 text-sm font-medium text-neutral-700 dark:border-neutral-700 dark:text-neutral-300"
              style={{ minHeight: 44 }}
            >
              Missed it
            </button>
          </>
        )}
      </div>
    </div>
  )
}

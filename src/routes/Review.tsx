import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getDueReviewItems, recordReviewAnswer, type DueReviewEntry } from '../lib/review'
import {
  getDueCards,
  recordCardOutcome,
  createCard,
  createCardsBulk,
  listDecks,
  deckExists,
  getCardsInDeck,
  getCardReviewItemId,
  type DueCardEntry,
} from '../lib/cards'
import { STARTER_DECKS } from '../lib/starterDecks'
import { useSession } from '../lib/useSession'
import { todayYmd } from '../lib/time'
import { QuestionCard } from '../components/QuestionCard'
import type { Card } from '../db/types'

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
  const [studyingDeck, setStudyingDeck] = useState<string | null>(null)
  const startRef = useRef(Date.now())

  useEffect(() => {
    setSelected(null)
    setChecked(false)
    setRevealed(false)
    startRef.current = Date.now()
  }, [currentKey])

  if (studyingDeck) {
    return <StudyDeckSession deck={studyingDeck} onDone={() => setStudyingDeck(null)} />
  }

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
        <StudyDecks onStudy={setStudyingDeck} />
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
            card={task.entry.card}
            deckLabel={task.entry.card.deck}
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

      <StudyDecks onStudy={setStudyingDeck} />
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
  card,
  deckLabel,
  revealed,
  onReveal,
  onAnswer,
}: {
  card: Card
  deckLabel: string
  revealed: boolean
  onReveal: () => void
  onAnswer: (result: 'hit' | 'miss') => void
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 p-5 dark:border-neutral-800">
      <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{deckLabel}</div>
      <p className="mt-2 whitespace-pre-line text-base leading-relaxed">{card.front}</p>
      {revealed && (
        <p className="mt-3 whitespace-pre-line rounded-xl bg-neutral-100 px-3 py-2 text-sm dark:bg-neutral-900">
          {card.back}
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

function StudyDecks({ onStudy }: { onStudy: (deck: string) => void }) {
  const decks = useLiveQuery(() => listDecks(), [])
  const missingStarters = useLiveQuery(async () => {
    const missing: typeof STARTER_DECKS = []
    for (const starter of STARTER_DECKS) {
      if (!(await deckExists(starter.name))) missing.push(starter)
    }
    return missing
  }, [])
  const [addingName, setAddingName] = useState<string | null>(null)

  async function addStarterDeck(starter: (typeof STARTER_DECKS)[number]) {
    setAddingName(starter.name)
    await createCardsBulk(starter.cards.map((c) => ({ ...c, deck: starter.name })))
    setAddingName(null)
    onStudy(starter.name) // jump straight into studying it — that's the point
  }

  const hasAnything = (decks && decks.length > 0) || (missingStarters && missingStarters.length > 0)
  if (!hasAnything) return null

  return (
    <div className="mt-6">
      <h2 className="text-sm font-semibold text-neutral-500 dark:text-neutral-400">Study a deck</h2>
      <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
        Not gated by the daily due date — study any deck whenever you want. Answers still advance
        each card's normal review schedule.
      </p>

      {decks && decks.length > 0 && (
        <ul className="mt-2 flex flex-col gap-2">
          {decks.map((d) => (
            <li key={d.deck}>
              <button
                type="button"
                onClick={() => onStudy(d.deck)}
                className="flex min-h-[52px] w-full items-center justify-between rounded-2xl border border-neutral-200 px-4 py-3 text-left dark:border-neutral-800"
              >
                <span className="font-medium">{d.deck}</span>
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  {d.count} {d.count === 1 ? 'card' : 'cards'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {missingStarters && missingStarters.length > 0 && (
        <div className="mt-2 flex flex-col gap-2">
          {missingStarters.map((starter) => (
            <button
              key={starter.name}
              type="button"
              disabled={addingName === starter.name}
              onClick={() => void addStarterDeck(starter)}
              className="w-full rounded-xl border border-dashed border-neutral-300 py-2.5 text-sm font-medium text-neutral-600 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-400"
              style={{ minHeight: 44 }}
            >
              {addingName === starter.name
                ? 'Adding…'
                : `+ Add starter deck: ${starter.name} (${starter.cards.length} cards)`}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function StudyDeckSession({ deck, onDone }: { deck: string; onDone: () => void }) {
  const entries = useLiveQuery(async () => {
    const cards = await getCardsInDeck(deck)
    const withItems = await Promise.all(
      cards.map(async (card) => ({ card, reviewItemId: await getCardReviewItemId(card.id) })),
    )
    return withItems.filter((e): e is { card: Card; reviewItemId: string } => !!e.reviewItemId)
  }, [deck])

  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [tally, setTally] = useState({ hit: 0, miss: 0 })

  if (entries === undefined) return null

  if (entries.length === 0) {
    return (
      <div className="px-4 pt-6">
        <button
          type="button"
          onClick={onDone}
          className="text-sm text-indigo-600 dark:text-indigo-400"
        >
          ← Review
        </button>
        <p className="mt-4 text-sm text-neutral-600 dark:text-neutral-400">This deck has no cards.</p>
      </div>
    )
  }

  if (index >= entries.length) {
    return (
      <div className="px-4 pt-6">
        <div className="rounded-2xl border border-neutral-200 p-5 text-center dark:border-neutral-800">
          <div className="text-3xl">📚</div>
          <h2 className="mt-2 text-lg font-semibold">
            {tally.hit}/{tally.hit + tally.miss} on this study pass
          </h2>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            Studying ahead of schedule still moves each card along its review ladder.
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

  const { card, reviewItemId } = entries[index]

  async function handleAnswer(result: 'hit' | 'miss') {
    await recordCardOutcome(reviewItemId, result)
    setTally((t) => (result === 'hit' ? { ...t, hit: t.hit + 1 } : { ...t, miss: t.miss + 1 }))
    setRevealed(false)
    setIndex((i) => i + 1)
  }

  return (
    <div className="px-4 pt-6">
      <button type="button" onClick={onDone} className="text-sm text-indigo-600 dark:text-indigo-400">
        ← Review
      </button>
      <h1 className="mt-1 text-xl font-bold">{deck}</h1>
      <p className="text-sm text-neutral-500 dark:text-neutral-400">
        Card {index + 1} of {entries.length}
      </p>
      <div className="mt-4">
        <CardFlip
          card={card}
          deckLabel={deck}
          revealed={revealed}
          onReveal={() => setRevealed(true)}
          onAnswer={(result) => void handleAnswer(result)}
        />
      </div>
    </div>
  )
}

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
  getMissedCards,
  type DueCardEntry,
} from '../lib/cards'
import { STARTER_DECKS } from '../lib/starterDecks'
import { shuffle } from '../logic/shuffle'
import { useSession } from '../lib/useSession'
import { todayYmd } from '../lib/time'
import { QuestionCard } from '../components/QuestionCard'
import { FlashCard } from '../components/FlashCard'
import { restoreReviewItem } from '../lib/reviewItems'
import type { Card, ReviewItem } from '../db/types'

interface StudyStep {
  result: 'hit' | 'miss'
  snapshot: ReviewItem | undefined
}

const undoButtonClass =
  'rounded-full border border-neutral-300 px-3 text-sm font-medium text-neutral-700 disabled:opacity-30 dark:border-neutral-700 dark:text-neutral-300'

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
  const [showNewCard, setShowNewCard] = useState(false)
  const [lastCardSnapshot, setLastCardSnapshot] = useState<ReviewItem | null>(null)
  const [studySession, setStudySession] = useState<{ title: string; cards: Card[] } | null>(null)
  const startRef = useRef(Date.now())

  useEffect(() => {
    setSelected(null)
    setChecked(false)
    startRef.current = Date.now()
  }, [currentKey])

  if (studySession) {
    return (
      <StudySession
        title={studySession.title}
        cards={studySession.cards}
        onDone={() => setStudySession(null)}
      />
    )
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
          {lastCardSnapshot && (
            <button
              type="button"
              onClick={() => void handleUndoCard()}
              className={`mt-3 ${undoButtonClass}`}
              style={{ minHeight: 44 }}
            >
              ↶ Undo last card
            </button>
          )}
        </div>
        <StudyDecks onStudy={(title, cards) => setStudySession({ title, cards })} />
        <NewCardToggle show={showNewCard} onToggle={setShowNewCard} />
      </div>
    )
  }

  async function handleCardPrimary(entry: DueCardEntry, result: 'hit' | 'miss') {
    const snapshot = await recordCardOutcome(entry.item.id, result)
    setLastCardSnapshot(snapshot ?? null)
  }

  async function handleUndoCard() {
    if (!lastCardSnapshot) return
    await restoreReviewItem(lastCardSnapshot)
    setLastCardSnapshot(null)
  }

  async function handleLoggedPrimary(entry: DueReviewEntry, result: 'hit' | 'miss') {
    if (!sessionId) return
    const seconds = Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
    setLastCardSnapshot(null)
    await recordReviewAnswer(entry, sessionId, result, seconds)
  }

  async function handleQuestionNext(entry: DueReviewEntry, right: boolean) {
    if (!sessionId) return
    const seconds = Math.max(1, Math.round((Date.now() - startRef.current) / 1000))
    setLastCardSnapshot(null)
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
        {lastCardSnapshot && (
          <div className="mb-3 flex justify-end">
            <button
              type="button"
              onClick={() => void handleUndoCard()}
              className={undoButtonClass}
              style={{ minHeight: 44 }}
            >
              ↶ Undo last card
            </button>
          </div>
        )}
        {task.type === 'card' ? (
          <FlashCard
            key={task.entry.item.id}
            card={task.entry.card}
            deckLabel={task.entry.card.deck}
            peek={tasks.length > 1}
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

      <StudyDecks onStudy={(title, cards) => setStudySession({ title, cards })} />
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

function StudyDecks({ onStudy }: { onStudy: (title: string, cards: Card[]) => void }) {
  const decks = useLiveQuery(() => listDecks(), [])
  const missedCards = useLiveQuery(() => getMissedCards(), [])
  const missingStarters = useLiveQuery(async () => {
    const missing: typeof STARTER_DECKS = []
    for (const starter of STARTER_DECKS) {
      if (!(await deckExists(starter.name))) missing.push(starter)
    }
    return missing
  }, [])
  const [addingName, setAddingName] = useState<string | null>(null)
  const [shuffleOn, setShuffleOn] = useState(false)

  function order(cards: Card[]): Card[] {
    return shuffleOn ? shuffle(cards) : cards
  }

  async function startDeck(deckName: string) {
    onStudy(deckName, order(await getCardsInDeck(deckName)))
  }

  function startMissed() {
    if (missedCards) onStudy('Missed cards', order(missedCards))
  }

  async function addStarterDeck(starter: (typeof STARTER_DECKS)[number]) {
    setAddingName(starter.name)
    await createCardsBulk(starter.cards.map((c) => ({ ...c, deck: starter.name })))
    const freshCards = await getCardsInDeck(starter.name)
    setAddingName(null)
    onStudy(starter.name, order(freshCards)) // jump straight into studying it — that's the point
  }

  const hasAnything =
    (decks && decks.length > 0) ||
    (missingStarters && missingStarters.length > 0) ||
    (missedCards && missedCards.length > 0)
  if (!hasAnything) return null

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-neutral-500 dark:text-neutral-400">Study a deck</h2>
        <label className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
          <input
            type="checkbox"
            checked={shuffleOn}
            onChange={(e) => setShuffleOn(e.target.checked)}
            className="h-4 w-4"
          />
          Shuffle
        </label>
      </div>
      <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
        Not gated by the daily due date — study any deck whenever you want. Answers still advance
        each card's normal review schedule.
      </p>

      {missedCards && missedCards.length > 0 && (
        <button
          type="button"
          onClick={startMissed}
          className="mt-2 flex min-h-[52px] w-full items-center justify-between rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-left dark:border-amber-900 dark:bg-amber-950"
        >
          <span className="font-medium text-amber-800 dark:text-amber-300">⚠️ Missed cards</span>
          <span className="text-xs text-amber-700 dark:text-amber-400">
            {missedCards.length} {missedCards.length === 1 ? 'card' : 'cards'}
          </span>
        </button>
      )}

      {decks && decks.length > 0 && (
        <ul className="mt-2 flex flex-col gap-2">
          {decks.map((d) => (
            <li key={d.deck}>
              <button
                type="button"
                onClick={() => void startDeck(d.deck)}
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

/**
 * A study pass over a fixed, already-resolved list of cards (a deck, the
 * missed-cards view, or a "study missed again" retry) — resolved once by
 * the caller, not a live query, so the order stays stable while you're
 * mid-pass even though grading mutates reviewItems under the hood.
 */
function StudySession({
  title,
  cards,
  onDone,
}: {
  title: string
  cards: Card[]
  onDone: () => void
}) {
  const [activeTitle, setActiveTitle] = useState(title)
  const [activeCards, setActiveCards] = useState(cards)
  const [index, setIndex] = useState(0)
  const [tally, setTally] = useState({ hit: 0, miss: 0 })
  const [missed, setMissed] = useState<Card[]>([])
  const [history, setHistory] = useState<StudyStep[]>([])

  if (activeCards.length === 0) {
    return (
      <div className="px-4 pt-6">
        <button type="button" onClick={onDone} className="text-sm text-indigo-600 dark:text-indigo-400">
          ← Review
        </button>
        <p className="mt-4 text-sm text-neutral-600 dark:text-neutral-400">No cards to study.</p>
      </div>
    )
  }

  function studyAgain(nextTitle: string, nextCards: Card[]) {
    setActiveTitle(nextTitle)
    setActiveCards(nextCards)
    setIndex(0)
    setTally({ hit: 0, miss: 0 })
    setMissed([])
    setHistory([])
  }

  async function handleUndo() {
    const last = history[history.length - 1]
    if (!last) return
    if (last.snapshot) await restoreReviewItem(last.snapshot)
    setTally((t) =>
      last.result === 'hit' ? { ...t, hit: t.hit - 1 } : { ...t, miss: t.miss - 1 },
    )
    if (last.result === 'miss') setMissed((m) => m.slice(0, -1))
    setHistory((h) => h.slice(0, -1))
    setIndex((i) => i - 1)
  }

  if (index >= activeCards.length) {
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
          <div className="mt-5 flex flex-col gap-2">
            {missed.length > 0 && (
              <button
                type="button"
                onClick={() => studyAgain(`${activeTitle} — missed`, missed)}
                className="w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white"
                style={{ minHeight: 44 }}
              >
                Study missed again ({missed.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleUndo()}
              className="w-full rounded-xl border border-neutral-300 py-2.5 text-sm font-medium text-neutral-700 dark:border-neutral-700 dark:text-neutral-300"
              style={{ minHeight: 44 }}
            >
              ↶ Undo last card
            </button>
            <button
              type="button"
              onClick={onDone}
              className={
                missed.length > 0
                  ? 'w-full rounded-xl py-2.5 text-sm font-medium text-neutral-500 dark:text-neutral-400'
                  : 'w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white'
              }
              style={{ minHeight: 44 }}
            >
              Done
            </button>
          </div>
        </div>
      </div>
    )
  }

  const card = activeCards[index]

  async function handleAnswer(result: 'hit' | 'miss') {
    const reviewItemId = await getCardReviewItemId(card.id)
    const snapshot = reviewItemId ? await recordCardOutcome(reviewItemId, result) : undefined
    setHistory((h) => [...h, { result, snapshot }])
    setTally((t) => (result === 'hit' ? { ...t, hit: t.hit + 1 } : { ...t, miss: t.miss + 1 }))
    if (result === 'miss') setMissed((m) => [...m, card])
    setIndex((i) => i + 1)
  }

  return (
    <div className="px-4 pt-6">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onDone} className="text-sm text-indigo-600 dark:text-indigo-400">
          ← Review
        </button>
        <button
          type="button"
          onClick={() => void handleUndo()}
          disabled={history.length === 0}
          className={undoButtonClass}
          style={{ minHeight: 44 }}
        >
          ↶ Undo
        </button>
      </div>
      <h1 className="mt-1 text-xl font-bold">{activeTitle}</h1>
      <div className="mt-3 flex items-center justify-between text-sm font-semibold">
        <span className="rounded-full border border-orange-500 px-3 py-0.5 text-orange-600 dark:text-orange-400">
          {tally.miss}
        </span>
        <span className="text-neutral-500 dark:text-neutral-400">
          {index + 1} / {activeCards.length}
        </span>
        <span className="rounded-full border border-emerald-500 px-3 py-0.5 text-emerald-600 dark:text-emerald-400">
          {tally.hit}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
        <div
          className="h-full rounded-full bg-neutral-900 transition-[width] dark:bg-neutral-100"
          style={{ width: `${(index / activeCards.length) * 100}%` }}
        />
      </div>
      <div className="mt-4">
        <FlashCard
          key={`${activeTitle}-${index}`}
          card={card}
          deckLabel={activeTitle}
          peek={index + 1 < activeCards.length}
          onAnswer={(result) => void handleAnswer(result)}
        />
      </div>
    </div>
  )
}

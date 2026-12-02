import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ReadyUnit } from '../../content/types'
import { getNextUnit } from '../../content/curriculum'
import { checkAndApplyMastery, recordPracticeAttempt, type MasteryCheckResult } from '../../lib/practice'
import { startSession, endSession } from '../../lib/sessions'
import {
  getPracticeProgress,
  setPracticeProgress,
  clearPracticeProgress,
  type PassMode,
  type PassAnswer,
} from '../../lib/practiceProgress'
import { QuestionCard } from '../../components/QuestionCard'

interface Props {
  unit: ReadyUnit
  locked: boolean
  onRereadLesson: () => void
}

export function PracticeStep({ unit, locked, onRereadLesson }: Props) {
  const navigate = useNavigate()
  const questions = unit.questions
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions])
  const nextUnit = useMemo(() => getNextUnit(unit.id), [unit.id])

  // Resume an in-progress pass (which questions, how far in) if one was left
  // mid-way — leaving to re-read the lesson, or just closing the app,
  // shouldn't send you back to question 1. Only "Restart unit" clears this.
  const resumed = useMemo(() => getPracticeProgress(unit.id), [unit.id])

  const [passMode, setPassMode] = useState<PassMode>(resumed?.passMode ?? 'full')
  const [questionIds, setQuestionIds] = useState<string[]>(
    () => resumed?.questionIds ?? questions.map((q) => q.id),
  )
  const [index, setIndex] = useState(resumed?.index ?? 0)
  const [selected, setSelected] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [passResults, setPassResults] = useState<PassAnswer[]>(resumed?.passResults ?? [])
  const [finalResult, setFinalResult] = useState<MasteryCheckResult | null>(null)
  const questionStartRef = useRef<number>(Date.now())

  // Persists the in-progress pass on every change so it survives navigating
  // away and back. Cleared once the pass is finished (see handleNext) or the
  // unit is restarted (see lib/unitProgress.ts's restartUnit).
  useEffect(() => {
    if (locked) return
    setPracticeProgress(unit.id, { passMode, questionIds, index, passResults })
  }, [unit.id, locked, passMode, questionIds, index, passResults])

  // Tracks whichever session is currently "live" so a true unmount can close
  // it. A session still being created when cleanup fires gets closed the
  // moment it's created instead, via its own per-call `cancelled` flag below
  // — a *shared* ref for that would be masked by React StrictMode's
  // double-invoked effects (the second mount resets a shared flag before the
  // first generation's promise resolves), so each call gets its own closure.
  const sessionIdRef = useRef<string | null>(null)

  function beginSession(cancelled: { current: boolean }) {
    void startSession('learn').then((id) => {
      if (cancelled.current) {
        void endSession(id)
        return
      }
      sessionIdRef.current = id
      setSessionId(id)
    })
  }

  useEffect(() => {
    if (locked) return
    const cancelled = { current: false }
    beginSession(cancelled)
    return () => {
      cancelled.current = true
      if (sessionIdRef.current) {
        void endSession(sessionIdRef.current)
        sessionIdRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked])

  useEffect(() => {
    questionStartRef.current = Date.now()
  }, [index, passMode])

  if (locked) {
    return (
      <div className="rounded-2xl border border-neutral-200 p-5 text-center dark:border-neutral-800">
        <div className="text-3xl">🔒</div>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
          Master the unit before this one to unlock practice here. You can still read the lesson
          and worked examples.
        </p>
      </div>
    )
  }

  function startRetryMissed(missedIds: string[]) {
    setPassMode('retry')
    setQuestionIds(missedIds)
    setIndex(0)
    setSelected(null)
    setChecked(false)
    setPassResults([])
    setFinalResult(null)
    beginSession({ current: false })
  }

  if (finalResult) {
    if (passMode === 'retry') {
      const right = passResults.filter((r) => r.right).length
      const total = passResults.length
      const stillMissed = passResults.filter((r) => !r.right).map((r) => r.questionId)
      return (
        <div className="rounded-2xl border border-neutral-200 p-5 text-center dark:border-neutral-800">
          <div className="text-3xl">🔁</div>
          <h2 className="mt-2 text-lg font-semibold">
            {right} of {total} on this retry
          </h2>
          <div className="mt-5 flex flex-col gap-2">
            {stillMissed.length > 0 && (
              <button
                type="button"
                onClick={() => startRetryMissed(stillMissed)}
                className="w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white"
                style={{ minHeight: 44 }}
              >
                Retry missed again
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full rounded-xl py-2.5 text-sm font-medium text-neutral-500 dark:text-neutral-400"
              style={{ minHeight: 44 }}
            >
              Back to units
            </button>
          </div>
        </div>
      )
    }

    const { mastered, correct, consideredOutOf } = finalResult
    const missedIds = passResults.filter((r) => !r.right).map((r) => r.questionId)

    if (mastered) {
      return (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center dark:border-emerald-900 dark:bg-emerald-950">
          <div className="text-4xl">🎉</div>
          <h2 className="mt-2 text-lg font-semibold text-emerald-800 dark:text-emerald-300">
            Mastered! {correct}/{consideredOutOf} on the first try
          </h2>
          <p className="mt-2 text-sm text-emerald-800/80 dark:text-emerald-300/80">
            {nextUnit ? `${nextUnit.title} is now open. ` : ''}
            For extra reinforcement, try 10–15 Official Guide questions on {unit.title.toLowerCase()}.
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-5 w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white"
            style={{ minHeight: 44 }}
          >
            Back to units
          </button>
        </div>
      )
    }

    return (
      <div className="rounded-2xl border border-neutral-200 p-5 text-center dark:border-neutral-800">
        <h2 className="text-lg font-semibold">
          {correct}/{consideredOutOf} on the first try
        </h2>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
          Not mastered yet. Reread the lesson, then retry the questions you missed.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onRereadLesson}
            className="w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white"
            style={{ minHeight: 44 }}
          >
            Reread the lesson
          </button>
          {missedIds.length > 0 && (
            <button
              type="button"
              onClick={() => startRetryMissed(missedIds)}
              className="w-full rounded-xl py-2.5 text-sm font-medium text-neutral-500 dark:text-neutral-400"
              style={{ minHeight: 44 }}
            >
              Retry missed questions
            </button>
          )}
        </div>
      </div>
    )
  }

  const currentQuestionId = questionIds[index]
  const question = byId.get(currentQuestionId)
  if (!question) return null
  const isLastInPass = index === questionIds.length - 1

  async function handleCheck() {
    if (!selected || !sessionId) return
    const seconds = Math.max(1, Math.round((Date.now() - questionStartRef.current) / 1000))
    const right = selected === question!.answer
    await recordPracticeAttempt({
      unitId: unit.id,
      questionId: question!.id,
      sessionId,
      seconds,
      result: right ? 'right' : 'wrong',
    })
    setPassResults((prev) => [...prev, { questionId: question!.id, right }])
    setChecked(true)
  }

  async function handleNext() {
    if (!isLastInPass) {
      setIndex((i) => i + 1)
      setSelected(null)
      setChecked(false)
      return
    }
    if (sessionId) await endSession(sessionId)
    const mastery = await checkAndApplyMastery(unit.id)
    clearPracticeProgress(unit.id)
    setFinalResult(mastery)
  }

  return (
    <QuestionCard
      question={question}
      selected={selected}
      checked={checked}
      onSelect={setSelected}
      primaryLabel={checked ? (isLastInPass ? 'Finish' : 'Next') : 'Check'}
      onPrimary={() => void (checked ? handleNext() : handleCheck())}
      header={
        <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {passMode === 'retry' ? 'Retry missed' : 'Practice'} · question {index + 1} of{' '}
          {questionIds.length}
        </div>
      }
    />
  )
}

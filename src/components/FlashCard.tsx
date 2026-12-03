import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { Card } from '../db/types'

interface Props {
  card: Card
  deckLabel: string
  revealed: boolean
  onReveal: () => void
  onAnswer: (result: 'hit' | 'miss') => void
}

const SWIPE_THRESHOLD = 90 // px drag distance that commits the swipe
const MAX_ROTATE = 10 // degrees of tilt at a full-width drag
const FLY_OUT_DISTANCE = 700
const FLY_OUT_MS = 180

/**
 * A flashcard you can grade by dragging — right for "got it", left for
 * "missed it" — once it's flipped. Pointer events cover touch, mouse and
 * pen in one handler, so this works the same on an iPhone and in a desktop
 * browser. Tapping the explicit buttons still works too; the swipe is an
 * addition, not the only way in.
 */
export function FlashCard({ card, deckLabel, revealed, onReveal, onAnswer }: Props) {
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [flyDirection, setFlyDirection] = useState<'hit' | 'miss' | null>(null)
  const startXRef = useRef(0)
  const pointerIdRef = useRef<number | null>(null)
  const flyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Fresh card: reset any leftover drag/fly state from the previous card.
  useEffect(() => {
    setDragX(0)
    setDragging(false)
    setFlyDirection(null)
  }, [card.id])

  useEffect(() => {
    return () => {
      if (flyTimeoutRef.current) clearTimeout(flyTimeoutRef.current)
    }
  }, [])

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!revealed || flyDirection) return
    // A pointerdown that starts on (or inside) one of the Got it/Missed it
    // buttons bubbles up here too. Capturing the pointer on this root div in
    // that case breaks the browser's click-event synthesis on the button
    // underneath — so leave button presses alone and only start a drag when
    // the gesture begins on the card body itself.
    if (e.target instanceof HTMLElement && e.target.closest('button')) return
    pointerIdRef.current = e.pointerId
    startXRef.current = e.clientX
    setDragging(true)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    // Gate on the ref, not the `dragging` state: the ref updates
    // synchronously in handlePointerDown, while `dragging` only takes effect
    // after the next render. On fast input, a pointermove can arrive before
    // that render happens — checking state here would silently drop it.
    if (pointerIdRef.current !== e.pointerId) return
    setDragX(e.clientX - startXRef.current)
  }

  function commitSwipe(result: 'hit' | 'miss') {
    setDragging(false)
    setFlyDirection(result)
    setDragX(result === 'hit' ? FLY_OUT_DISTANCE : -FLY_OUT_DISTANCE)
    flyTimeoutRef.current = setTimeout(() => onAnswer(result), FLY_OUT_MS)
  }

  function finishDrag(e: ReactPointerEvent<HTMLDivElement>) {
    if (pointerIdRef.current !== e.pointerId) return
    pointerIdRef.current = null
    setDragging(false)
    if (dragX > SWIPE_THRESHOLD) commitSwipe('hit')
    else if (dragX < -SWIPE_THRESHOLD) commitSwipe('miss')
    else setDragX(0)
  }

  const rotate = Math.max(-MAX_ROTATE, Math.min(MAX_ROTATE, dragX / 12))
  const hitOpacity = Math.min(1, Math.max(0, dragX / SWIPE_THRESHOLD))
  const missOpacity = Math.min(1, Math.max(0, -dragX / SWIPE_THRESHOLD))

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      style={{
        transform: `translateX(${dragX}px) rotate(${rotate}deg)`,
        transition: dragging ? 'none' : `transform ${flyDirection ? FLY_OUT_MS : 250}ms ease`,
        touchAction: revealed ? 'pan-y' : 'auto',
      }}
      className="relative select-none rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-950"
    >
      {revealed && (
        <>
          <div
            className="pointer-events-none absolute left-4 top-4 rounded-lg border-2 border-emerald-500 px-2 py-1 text-xs font-bold tracking-wide text-emerald-500"
            style={{ opacity: hitOpacity }}
          >
            GOT IT
          </div>
          <div
            className="pointer-events-none absolute right-4 top-4 rounded-lg border-2 border-red-500 px-2 py-1 text-xs font-bold tracking-wide text-red-500"
            style={{ opacity: missOpacity }}
          >
            MISSED
          </div>
        </>
      )}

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
            <p className="text-center text-xs text-neutral-400 dark:text-neutral-500">
              Swipe right for got it, left for missed
            </p>
            <button
              type="button"
              onClick={() => commitSwipe('hit')}
              className="w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white"
              style={{ minHeight: 44 }}
            >
              Got it
            </button>
            <button
              type="button"
              onClick={() => commitSwipe('miss')}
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

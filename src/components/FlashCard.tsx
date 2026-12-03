import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { Card } from '../db/types'

interface Props {
  card: Card
  deckLabel: string
  /** Draw a second card peeking out from behind, hinting there's more to come. */
  peek?: boolean
  onAnswer: (result: 'hit' | 'miss') => void
}

const SWIPE_THRESHOLD = 90 // px of horizontal drag that commits the swipe
const TAP_SLOP = 8 // px of movement still counted as a tap, not a drag
const MAX_ROTATE = 12 // degrees of tilt at a full drag
const FLY_OUT_DISTANCE = 700
const FLY_OUT_MS = 180

/**
 * A Quizlet-style flashcard. Tap the card to flip it over; drag the card
 * itself right for "got it" or left for "missed" — from either side, no need
 * to flip first. The card follows your finger, tints green/orange as you
 * approach the threshold, and flies off when released past it. The buttons
 * underneath do the same thing for one-handed or mouse-less use.
 *
 * Pointer events cover touch, mouse and pen in one handler. Gesture state
 * lives in refs (not React state) because a fast pointermove can arrive
 * before the render that would make state visible.
 */
export function FlashCard({ card, deckLabel, peek = false, onAnswer }: Props) {
  const [flipped, setFlipped] = useState(false)
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [flyDirection, setFlyDirection] = useState<'hit' | 'miss' | null>(null)
  const pointerIdRef = useRef<number | null>(null)
  const startXRef = useRef(0)
  const startYRef = useRef(0)
  const dragXRef = useRef(0)
  const flyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (flyTimeoutRef.current) clearTimeout(flyTimeoutRef.current)
    }
  }, [])

  function updateDrag(x: number) {
    dragXRef.current = x
    setDragX(x)
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (flyDirection) return
    pointerIdRef.current = e.pointerId
    startXRef.current = e.clientX
    startYRef.current = e.clientY
    setDragging(true)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (pointerIdRef.current !== e.pointerId) return
    updateDrag(e.clientX - startXRef.current)
  }

  function commitSwipe(result: 'hit' | 'miss') {
    if (flyDirection) return
    setDragging(false)
    setFlyDirection(result)
    updateDrag(result === 'hit' ? FLY_OUT_DISTANCE : -FLY_OUT_DISTANCE)
    flyTimeoutRef.current = setTimeout(() => onAnswer(result), FLY_OUT_MS)
  }

  function finishDrag(e: ReactPointerEvent<HTMLDivElement>) {
    if (pointerIdRef.current !== e.pointerId) return
    pointerIdRef.current = null
    setDragging(false)
    const dx = dragXRef.current
    const dy = e.clientY - startYRef.current
    // pointercancel means the browser took over (e.g. a vertical scroll) —
    // never treat that as a tap or a swipe.
    if (e.type === 'pointercancel') {
      updateDrag(0)
      return
    }
    if (dx > SWIPE_THRESHOLD) commitSwipe('hit')
    else if (dx < -SWIPE_THRESHOLD) commitSwipe('miss')
    else {
      updateDrag(0)
      if (Math.abs(dx) < TAP_SLOP && Math.abs(dy) < TAP_SLOP) setFlipped((f) => !f)
    }
  }

  const rotate = Math.max(-MAX_ROTATE, Math.min(MAX_ROTATE, dragX / 10))
  const hitStrength = Math.min(1, Math.max(0, dragX / SWIPE_THRESHOLD))
  const missStrength = Math.min(1, Math.max(0, -dragX / SWIPE_THRESHOLD))

  const faceClass =
    'absolute inset-0 flex flex-col rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-950'
  const faceStyle = { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' } as const

  return (
    <div className="overflow-x-clip">
      <div className={`relative h-72 ${peek ? 'mb-3' : ''}`}>
        {peek && (
          <div
            aria-hidden
            className="absolute inset-0 rounded-2xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900"
            style={{ transform: 'translateY(10px) scale(0.95)' }}
          />
        )}

        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          role="button"
          aria-label="Flashcard — tap to flip, swipe right if you got it, left if you missed it"
          style={{
            transform: `translateX(${dragX}px) rotate(${rotate}deg)`,
            transition: dragging ? 'none' : `transform ${flyDirection ? FLY_OUT_MS : 250}ms ease`,
            touchAction: 'pan-y',
            perspective: 1000,
            cursor: 'grab',
          }}
          className="absolute inset-0 select-none"
        >
          <div
            className="absolute inset-0"
            style={{
              transformStyle: 'preserve-3d',
              transition: 'transform 400ms cubic-bezier(0.4, 0, 0.2, 1)',
              transform: `rotateY(${flipped ? 180 : 0}deg)`,
            }}
          >
            <div className={faceClass} style={faceStyle}>
              <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                {deckLabel}
              </div>
              <div className="flex flex-1 items-center justify-center overflow-y-auto py-2">
                <p className="whitespace-pre-line text-center text-xl font-medium leading-relaxed">
                  {card.front}
                </p>
              </div>
              <div className="text-center text-xs text-neutral-400 dark:text-neutral-500">
                Tap to flip
              </div>
            </div>
            <div className={faceClass} style={{ ...faceStyle, transform: 'rotateY(180deg)' }}>
              <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                Answer
              </div>
              <div className="flex flex-1 items-center justify-center overflow-y-auto py-2">
                <p className="whitespace-pre-line text-center text-xl font-medium leading-relaxed">
                  {card.back}
                </p>
              </div>
              <div className="text-center text-xs text-neutral-400 dark:text-neutral-500">
                Tap to flip back
              </div>
            </div>
          </div>

          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-emerald-500 bg-emerald-500/20"
            style={{ opacity: hitStrength, transform: 'translateZ(1px)' }}
          >
            <span className="absolute left-4 top-4 rounded-lg border-2 border-emerald-500 px-2 py-1 text-sm font-bold tracking-wide text-emerald-600 dark:text-emerald-400">
              GOT IT
            </span>
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-orange-500 bg-orange-500/20"
            style={{ opacity: missStrength, transform: 'translateZ(1px)' }}
          >
            <span className="absolute right-4 top-4 rounded-lg border-2 border-orange-500 px-2 py-1 text-sm font-bold tracking-wide text-orange-600 dark:text-orange-400">
              MISSED
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-center gap-6">
        <button
          type="button"
          onClick={() => commitSwipe('miss')}
          aria-label="Missed it"
          className="flex items-center justify-center rounded-full border-2 border-orange-500 text-2xl text-orange-600 dark:text-orange-400"
          style={{ width: 56, height: 56 }}
        >
          ✕
        </button>
        <p className="max-w-[10rem] text-center text-xs text-neutral-400 dark:text-neutral-500">
          Swipe the card right if you got it, left if you missed it
        </p>
        <button
          type="button"
          onClick={() => commitSwipe('hit')}
          aria-label="Got it"
          className="flex items-center justify-center rounded-full border-2 border-emerald-500 text-2xl text-emerald-600 dark:text-emerald-400"
          style={{ width: 56, height: 56 }}
        >
          ✓
        </button>
      </div>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { ReadyUnit } from '../../content/types'
import { markLessonDone } from '../../lib/unitProgress'

interface Props {
  unit: ReadyUnit
  onContinue: () => void
}

export function LessonStep({ unit, onContinue }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [reachedEnd, setReachedEnd] = useState(false)

  function markRead() {
    setReachedEnd(true)
    void markLessonDone(unit.id)
  }

  function handleScroll() {
    const el = containerRef.current
    if (!el || reachedEnd) return
    const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 24
    if (atEnd) markRead()
  }

  useEffect(() => {
    // A lesson short enough to never need scrolling still counts as read.
    const el = containerRef.current
    if (el && el.scrollHeight <= el.clientHeight + 24) {
      markRead()
    }
    // Only on mount / when the unit changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit.id])

  return (
    <div>
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="lesson-prose max-h-[65vh] overflow-y-auto pr-1"
      >
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            table: ({ children }) => (
              <div className="table-scroll">
                <table>{children}</table>
              </div>
            ),
          }}
        >
          {unit.lesson}
        </ReactMarkdown>
      </div>
      <button
        type="button"
        onClick={onContinue}
        className="mt-5 w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white"
        style={{ minHeight: 44 }}
      >
        Continue to examples
      </button>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { startSession, endSession } from './sessions'
import type { SessionKind } from '../db/types'

/**
 * Starts a session of `kind` while `active` is true and ends it on
 * true-unmount (or when `active` becomes false). Guards the same
 * create-then-immediately-unmount race PracticeStep does: a per-invocation
 * `cancelled` closure, not a shared ref, so React StrictMode's double-invoked
 * effects can't mask one generation's cleanup with another's mount.
 */
export function useSession(kind: SessionKind, active = true): string | null {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const sessionIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (!active) return
    const cancelled = { current: false }
    void startSession(kind).then((id) => {
      if (cancelled.current) {
        void endSession(id)
        return
      }
      sessionIdRef.current = id
      setSessionId(id)
    })
    return () => {
      cancelled.current = true
      if (sessionIdRef.current) {
        void endSession(sessionIdRef.current)
        sessionIdRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, active])

  return sessionId
}

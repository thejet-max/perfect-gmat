import { db } from '../db/schema'
import type { SessionKind } from '../db/types'
import { nowIso } from './time'

export async function startSession(kind: SessionKind): Promise<string> {
  const id = crypto.randomUUID()
  const now = nowIso()
  await db.sessions.add({
    id,
    createdAt: now,
    updatedAt: now,
    startedAt: now,
    endedAt: null,
    kind,
    minutes: null,
  })
  return id
}

export async function endSession(id: string): Promise<void> {
  const row = await db.sessions.get(id)
  if (!row || row.endedAt) return
  const now = nowIso()
  const minutes = Math.max(0, (Date.parse(now) - Date.parse(row.startedAt)) / 60_000)
  await db.sessions.update(id, { endedAt: now, minutes, updatedAt: now })
}

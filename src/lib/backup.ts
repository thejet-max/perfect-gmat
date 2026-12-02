import { db, DEFAULT_SETTINGS, SETTINGS_ID } from '../db/schema'
import type {
  Attempt,
  Card,
  ExamScore,
  ReviewItem,
  Session,
  Settings,
  UnitProgress,
} from '../db/types'

export interface BackupFile {
  app: 'perfect-gmat'
  schemaVersion: 1
  exportedAt: string
  data: {
    attempts: Attempt[]
    unitProgress: UnitProgress[]
    reviewItems: ReviewItem[]
    cards: Card[]
    sessions: Session[]
    examScores: ExamScore[]
    settings: Settings[]
  }
}

export async function exportAll(): Promise<BackupFile> {
  const [attempts, unitProgress, reviewItems, cards, sessions, examScores, settings] =
    await Promise.all([
      db.attempts.toArray(),
      db.unitProgress.toArray(),
      db.reviewItems.toArray(),
      db.cards.toArray(),
      db.sessions.toArray(),
      db.examScores.toArray(),
      db.settings.toArray(),
    ])

  const file: BackupFile = {
    app: 'perfect-gmat',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: { attempts, unitProgress, reviewItems, cards, sessions, examScores, settings },
  }

  // Exporting *is* the backup; stamp it so the "backup is stale" banner clears.
  await db.settings.update(SETTINGS_ID, { lastBackupAt: file.exportedAt })

  return file
}

export function downloadBackup(file: BackupFile): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const date = file.exportedAt.slice(0, 10)
  a.href = url
  a.download = `perfect-gmat-backup-${date}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export class InvalidBackupError extends Error {}

export function parseBackup(json: string): BackupFile {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new InvalidBackupError('That file is not valid JSON.')
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    (parsed as Record<string, unknown>).app !== 'perfect-gmat' ||
    typeof (parsed as Record<string, unknown>).data !== 'object'
  ) {
    throw new InvalidBackupError('That file is not a Perfect GMAT backup.')
  }
  return parsed as BackupFile
}

/** Replaces ALL local data with the contents of the backup. Irreversible. */
export async function importAll(file: BackupFile): Promise<void> {
  await db.transaction(
    'rw',
    [db.attempts, db.unitProgress, db.reviewItems, db.cards, db.sessions, db.examScores, db.settings],
    async () => {
      await Promise.all([
        db.attempts.clear(),
        db.unitProgress.clear(),
        db.reviewItems.clear(),
        db.cards.clear(),
        db.sessions.clear(),
        db.examScores.clear(),
        db.settings.clear(),
      ])
      await Promise.all([
        db.attempts.bulkAdd(file.data.attempts ?? []),
        db.unitProgress.bulkAdd(file.data.unitProgress ?? []),
        db.reviewItems.bulkAdd(file.data.reviewItems ?? []),
        db.cards.bulkAdd(file.data.cards ?? []),
        db.sessions.bulkAdd(file.data.sessions ?? []),
        db.examScores.bulkAdd(file.data.examScores ?? []),
      ])
      const settingsRow = file.data.settings?.[0]
      await db.settings.put(settingsRow ?? DEFAULT_SETTINGS)
    },
  )
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

export function isBackupStale(lastBackupAt: string | null, now: Date = new Date()): boolean {
  if (!lastBackupAt) return true
  return now.getTime() - new Date(lastBackupAt).getTime() > SEVEN_DAYS_MS
}

import Dexie, { type EntityTable } from 'dexie'
import { getSections } from '../content/curriculum'
import type {
  Attempt,
  Card,
  ExamScore,
  ReviewItem,
  Session,
  Settings,
  UnitProgress,
} from './types'

export class PerfectGmatDB extends Dexie {
  attempts!: EntityTable<Attempt, 'id'>
  unitProgress!: EntityTable<UnitProgress, 'id'>
  reviewItems!: EntityTable<ReviewItem, 'id'>
  cards!: EntityTable<Card, 'id'>
  sessions!: EntityTable<Session, 'id'>
  examScores!: EntityTable<ExamScore, 'id'>
  settings!: EntityTable<Settings, 'id'>

  constructor() {
    super('perfect-gmat')
    this.version(1).stores({
      attempts: 'id, unitId, questionId, section, topic, result, sessionId, createdAt',
      unitProgress: 'id, &unitId, status',
      reviewItems: 'id, attemptId, kind, stage, dueDate',
      cards: 'id, deck, sourceAttemptId',
      sessions: 'id, kind, startedAt',
      examScores: 'id, date, examNumber',
      settings: 'id',
    })
    // v2: cards needed a createdAt index to list them newest-first.
    this.version(2).stores({
      cards: 'id, deck, sourceAttemptId, createdAt',
    })
  }
}

export const db = new PerfectGmatDB()

const SETTINGS_ID = 'settings' as const

export const DEFAULT_SETTINGS: Settings = {
  id: SETTINGS_ID,
  testDate: '2027-05-15',
  weeklyGoalHours: 10,
  sectionOrder: getSections(),
  lastBackupAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

/** Ensures the single settings row exists. Call once at app startup. */
export async function ensureSettings(): Promise<void> {
  const existing = await db.settings.get(SETTINGS_ID)
  if (!existing) {
    await db.settings.put(DEFAULT_SETTINGS)
  }
}

export { SETTINGS_ID }

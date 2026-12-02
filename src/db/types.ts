export interface Base {
  id: string
  createdAt: string // ISO timestamp
  updatedAt: string // ISO timestamp
}

export type AttemptResult = 'right' | 'wrong' | 'guessed'
export type MissReason = 'concept' | 'careless' | 'timing' | 'misread' | 'trap' | null

export interface Attempt extends Base {
  source: string
  questionRef: string
  questionId: string
  unitId: string
  section: string
  questionType: string
  topic: string
  difficulty: string
  seconds: number
  result: AttemptResult
  firstTry: boolean
  missReason: MissReason
  takeaway: string | null
  sessionId: string
}

export type UnitStatus = 'locked' | 'open' | 'mastered'

export interface UnitProgress extends Base {
  unitId: string
  status: UnitStatus
  lessonDoneAt: string | null
  firstTryCorrect: number
  firstTryTotal: number
  masteredAt: string | null
}

export type ReviewStage = 1 | 3 | 7 | 21 | 'solid'

export interface ReviewItem extends Base {
  attemptId: string
  kind: 'question' | 'card'
  stage: ReviewStage
  dueDate: string | null // YYYY-MM-DD; null once 'solid'
  lastResult: AttemptResult
}

export interface Card extends Base {
  front: string
  back: string
  deck: string
  sourceAttemptId: string | null
}

export type SessionKind = 'learn' | 'log' | 'review' | 'drill' | 'cards' | 'math' | 'exam'

export interface Session extends Base {
  startedAt: string
  endedAt: string | null
  kind: SessionKind
  minutes: number | null
}

export interface ExamScore extends Base {
  date: string // YYYY-MM-DD
  examNumber: number
  total: number
  quant: number
  verbal: number
  dataInsights: number
}

export interface Settings extends Base {
  id: 'settings'
  testDate: string // YYYY-MM-DD
  weeklyGoalHours: number
  sectionOrder: string[]
  lastBackupAt: string | null
}

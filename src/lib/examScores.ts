import { db } from '../db/schema'
import { nowIso } from './time'
import type { ExamScore } from '../db/types'

export interface ExamScoreInput {
  date: string
  examNumber: number
  total: number
  quant: number
  verbal: number
  dataInsights: number
}

export async function addExamScore(input: ExamScoreInput): Promise<string> {
  const now = nowIso()
  const id = crypto.randomUUID()
  await db.examScores.add({ id, createdAt: now, updatedAt: now, ...input })
  return id
}

export async function updateExamScore(id: string, patch: Partial<ExamScoreInput>): Promise<void> {
  await db.examScores.update(id, { ...patch, updatedAt: nowIso() })
}

export async function deleteExamScore(id: string): Promise<void> {
  await db.examScores.delete(id)
}

export async function listExamScores(): Promise<ExamScore[]> {
  return db.examScores.orderBy('examNumber').toArray()
}

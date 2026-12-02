// Mirrors the shape of curriculum.json exactly. Nothing about units, sections,
// topics or counts is hard-coded anywhere else in the app — this is the contract.

export type UnitStatusInContent = 'ready' | 'coming'

export interface Choice {
  id: string
  text: string
}

export interface Example {
  title: string
  problem: string
  steps: string[]
  answer: string
}

export interface Question {
  id: string
  unitId: string
  section: string
  type: string
  topic: string
  difficulty: string
  prompt: string
  choices: Choice[]
  answer: string
  explanation: string
}

export interface Unit {
  id: string
  order: number
  section: string
  title: string
  goal: string
  status: UnitStatusInContent
  lesson?: string
  examples?: Example[]
  questions?: Question[]
}

export interface MasteryRule {
  firstTryCorrect: number
  outOf: number
  text: string
}

export interface Curriculum {
  schemaVersion: number
  title: string
  source: string
  generated: string
  masteryRule: MasteryRule
  dsChoices: Choice[]
  units: Unit[]
}

/** A unit whose content is actually present (status === 'ready'). */
export type ReadyUnit = Unit & Required<Pick<Unit, 'lesson' | 'examples' | 'questions'>>

export function isReady(unit: Unit): unit is ReadyUnit {
  return unit.status === 'ready' && !!unit.lesson && !!unit.questions
}

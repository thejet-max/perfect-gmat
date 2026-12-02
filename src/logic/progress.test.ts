import { describe, expect, it } from 'vitest'
import { computeUnitStatuses } from './progress'
import type { Unit } from '../content/types'

function unit(id: string, order: number, status: 'ready' | 'coming' = 'ready'): Unit {
  return { id, order, section: 'Quant', title: id, goal: '', status }
}

describe('computeUnitStatuses', () => {
  it('opens only the first unit when nothing is mastered', () => {
    const units = [unit('A', 1), unit('B', 2), unit('C', 3)]
    const result = computeUnitStatuses(units, new Set())
    expect(result).toEqual({ A: 'open', B: 'locked', C: 'locked' })
  })

  it('opens the next unit once the previous one is mastered', () => {
    const units = [unit('A', 1), unit('B', 2), unit('C', 3)]
    const result = computeUnitStatuses(units, new Set(['A']))
    expect(result).toEqual({ A: 'mastered', B: 'open', C: 'locked' })
  })

  it('cascades through consecutive mastered units', () => {
    const units = [unit('A', 1), unit('B', 2), unit('C', 3), unit('D', 4)]
    const result = computeUnitStatuses(units, new Set(['A', 'B']))
    expect(result).toEqual({ A: 'mastered', B: 'mastered', C: 'open', D: 'locked' })
  })

  it('is driven by `order`, not array position', () => {
    const units = [unit('B', 2), unit('A', 1), unit('C', 3)]
    const result = computeUnitStatuses(units, new Set())
    expect(result).toEqual({ A: 'open', B: 'locked', C: 'locked' })
  })

  it('advances the chain across "coming" units with no content', () => {
    const units = [unit('A', 1), unit('B', 2, 'coming'), unit('C', 3)]
    const result = computeUnitStatuses(units, new Set(['A']))
    expect(result).toEqual({ A: 'mastered', B: 'open', C: 'locked' })
  })
})

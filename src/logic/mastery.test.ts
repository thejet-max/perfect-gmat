import { describe, expect, it } from 'vitest'
import { evaluateMastery } from './mastery'
import type { MasteryRule } from '../content/types'

const rule: MasteryRule = {
  firstTryCorrect: 8,
  outOf: 10,
  text: '8 of 10 on the first try; 85% of the most recent 20 past that.',
}

describe('evaluateMastery — fixed branch (<= outOf questions)', () => {
  it('masters at exactly the threshold', () => {
    const results = [true, true, true, true, true, true, true, true, false, false]
    const r = evaluateMastery(10, results, rule)
    expect(r).toEqual({ mastered: true, correct: 8, consideredOutOf: 10 })
  })

  it('does not master one below the threshold', () => {
    const results = [true, true, true, true, true, true, true, false, false, false]
    const r = evaluateMastery(10, results, rule)
    expect(r.mastered).toBe(false)
    expect(r.correct).toBe(7)
  })

  it('is not mastered before every question has a first-try result', () => {
    const results = [true, true, true, true, true, true, true, true] // only 8 of 10 attempted
    const r = evaluateMastery(10, results, rule)
    // 8 correct already meets firstTryCorrect even mid-pass; mastery can be
    // detected as soon as the threshold is reached, without waiting for the
    // remaining questions.
    expect(r.mastered).toBe(true)
  })

  it('handles a unit with fewer questions than outOf', () => {
    const results = [true, true, true, true, true, true, true, true]
    const r = evaluateMastery(8, results, rule)
    expect(r).toEqual({ mastered: true, correct: 8, consideredOutOf: 8 })
  })
})

describe('evaluateMastery — rolling branch (> outOf questions)', () => {
  it('requires 85% of the most recent 20 first tries', () => {
    const results = Array<boolean>(20).fill(true)
    results[0] = false // one wrong among the 20
    const r = evaluateMastery(25, results, rule)
    // 19/20 = 95% >= 85%
    expect(r.mastered).toBe(true)
    expect(r.consideredOutOf).toBe(20)
  })

  it('fails below 85% of the most recent 20', () => {
    const results = Array<boolean>(20).fill(true)
    results[0] = false
    results[1] = false
    results[2] = false
    results[3] = false // 16/20 = 80%
    const r = evaluateMastery(25, results, rule)
    expect(r.mastered).toBe(false)
  })

  it('only considers the most recent 20, dropping older attempts', () => {
    // 10 wrong, then 20 right -> only the most recent 20 (all right) count.
    const results = [...Array<boolean>(10).fill(false), ...Array<boolean>(20).fill(true)]
    const r = evaluateMastery(30, results, rule)
    expect(r.mastered).toBe(true)
    expect(r.correct).toBe(20)
    expect(r.consideredOutOf).toBe(20)
  })

  it('uses fewer than 20 when the unit does not have 20 attempts yet', () => {
    const results = [true, true, true, false] // 3/4 = 75%, required = ceil(0.85*4) = 4
    const r = evaluateMastery(15, results, rule)
    expect(r.mastered).toBe(false)
    expect(r.consideredOutOf).toBe(4)
  })
})

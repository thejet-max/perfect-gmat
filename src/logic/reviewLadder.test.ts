import { describe, expect, it } from 'vitest'
import { addDaysYmd, advanceReview, startReview } from './reviewLadder'

describe('addDaysYmd', () => {
  it('adds days within a month', () => {
    expect(addDaysYmd('2027-01-01', 1)).toBe('2027-01-02')
  })

  it('rolls over a month boundary', () => {
    expect(addDaysYmd('2027-01-31', 1)).toBe('2027-02-01')
  })

  it('rolls over a year boundary', () => {
    expect(addDaysYmd('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('startReview', () => {
  it('starts at stage 1, due tomorrow', () => {
    expect(startReview('2027-01-01')).toEqual({ stage: 1, dueDate: '2027-01-02' })
  })
})

describe('advanceReview', () => {
  it('climbs the ladder on hits: 1 -> 3 -> 7 -> 21 -> solid', () => {
    let state = startReview('2027-01-01') // stage 1, due 01-02
    state = advanceReview(state.stage, 'hit', '2027-01-02')
    expect(state).toEqual({ stage: 3, dueDate: '2027-01-05' })

    state = advanceReview(state.stage, 'hit', '2027-01-05')
    expect(state).toEqual({ stage: 7, dueDate: '2027-01-12' })

    state = advanceReview(state.stage, 'hit', '2027-01-12')
    expect(state).toEqual({ stage: 21, dueDate: '2027-02-02' })

    state = advanceReview(state.stage, 'hit', '2027-02-02')
    expect(state).toEqual({ stage: 'solid', dueDate: null })
  })

  it('stays solid on further hits', () => {
    expect(advanceReview('solid', 'hit', '2027-01-01')).toEqual({
      stage: 'solid',
      dueDate: null,
    })
  })

  it('drops any stage back to 1 on a miss', () => {
    expect(advanceReview(21, 'miss', '2027-01-01')).toEqual({
      stage: 1,
      dueDate: '2027-01-02',
    })
    expect(advanceReview('solid', 'miss', '2027-01-01')).toEqual({
      stage: 1,
      dueDate: '2027-01-02',
    })
  })
})

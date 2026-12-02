import { describe, expect, it } from 'vitest'
import { selectDueItems } from './dueQueue'

describe('selectDueItems', () => {
  it('includes items due exactly today and overdue items, excludes future and solid', () => {
    const items = [
      { id: 'a', dueDate: '2027-01-01' }, // overdue
      { id: 'b', dueDate: '2027-01-05' }, // due today
      { id: 'c', dueDate: '2027-01-10' }, // future
      { id: 'd', dueDate: null }, // solid, never due
    ]
    const result = selectDueItems(items, '2027-01-05')
    expect(result.map((r) => r.id)).toEqual(['a', 'b'])
  })

  it('sorts oldest due date first', () => {
    const items = [
      { id: 'later', dueDate: '2027-01-03' },
      { id: 'earliest', dueDate: '2027-01-01' },
      { id: 'middle', dueDate: '2027-01-02' },
    ]
    const result = selectDueItems(items, '2027-01-05')
    expect(result.map((r) => r.id)).toEqual(['earliest', 'middle', 'later'])
  })

  it('returns an empty array when nothing is due', () => {
    const items = [{ id: 'a', dueDate: '2027-02-01' }]
    expect(selectDueItems(items, '2027-01-01')).toEqual([])
  })
})

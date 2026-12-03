import { describe, expect, it } from 'vitest'
import { shuffle } from './shuffle'

describe('shuffle', () => {
  it('returns an array with the same elements (a permutation)', () => {
    const input = [1, 2, 3, 4, 5]
    const result = shuffle(input)
    expect(result).toHaveLength(input.length)
    expect([...result].sort()).toEqual([...input].sort())
  })

  it('does not mutate the input array', () => {
    const input = [1, 2, 3, 4, 5]
    const copy = [...input]
    shuffle(input)
    expect(input).toEqual(copy)
  })

  it('handles empty and single-element arrays', () => {
    expect(shuffle([])).toEqual([])
    expect(shuffle([1])).toEqual([1])
  })

  it('eventually produces a different order over many runs (not a no-op)', () => {
    const input = Array.from({ length: 20 }, (_, i) => i)
    const anyDifferent = Array.from({ length: 20 }, () => shuffle(input)).some(
      (result) => result.join(',') !== input.join(','),
    )
    expect(anyDifferent).toBe(true)
  })
})

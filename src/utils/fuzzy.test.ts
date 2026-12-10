import { describe, expect, it } from 'vitest'
import { fuzzyFilter, fuzzyMatch } from './fuzzy'

// These cases mirror TypoTolerantSearchIntegrationTest on the backend: the
// browser filters and the database filters must agree about what "close" means.
describe('fuzzyMatch', () => {
  it('always accepts a plain substring, ignoring case', () => {
    expect(fuzzyMatch('Priya Nair', 'priya')).toBe(true)
    expect(fuzzyMatch('Priya Nair', 'NAIR')).toBe(true)
    expect(fuzzyMatch('E1001', '100')).toBe(true)
  })

  it('tolerates typos in longer words', () => {
    expect(fuzzyMatch('Priya Nair', 'priay')).toBe(true) // swapped letters
    expect(fuzzyMatch('Priya Nair', 'prya')).toBe(true) // missing letter
    expect(fuzzyMatch('Anirudh Sharma', 'anirdu')).toBe(true) // two slips in a 6-letter word
    expect(fuzzyMatch('Anirudh Sharma', 'anirud sharm')).toBe(true) // half-typed words
  })

  it('lets words be typed in any order', () => {
    expect(fuzzyMatch('Priya Nair', 'nair priya')).toBe(true)
  })

  it('rejects unrelated text and typos in very short words', () => {
    expect(fuzzyMatch('Priya Nair', 'kumar')).toBe(false)
    expect(fuzzyMatch('Ravi Kumar', 'rvx')).toBe(false)
    expect(fuzzyMatch('Priya Nair', 'priya zzzzz')).toBe(false) // every typed word must match
  })

  it('treats a blank query as "match everything" and a missing value as no match', () => {
    expect(fuzzyMatch('anything', '')).toBe(true)
    expect(fuzzyMatch('anything', '   ')).toBe(true)
    expect(fuzzyMatch(null, 'x')).toBe(false)
    expect(fuzzyMatch(undefined, 'x')).toBe(false)
  })
})

describe('fuzzyFilter', () => {
  const people = [
    { name: 'Priya Nair', code: 'E1001' },
    { name: 'Ravi Kumar', code: 'E1002' },
    { name: 'Meera Pillai', code: 'E1003' },
  ]

  it('returns everything for an empty query', () => {
    expect(fuzzyFilter(people, '', (p) => [p.name])).toHaveLength(3)
  })

  it('matches on any of the given fields', () => {
    const staff = [
      { name: 'Priya Nair', dept: 'Finance' },
      { name: 'Ravi Kumar', dept: 'Engineering' },
    ]
    expect(fuzzyFilter(staff, 'engineering', (p) => [p.name, p.dept]).map((p) => p.name)).toEqual(['Ravi Kumar'])
    expect(fuzzyFilter(staff, 'ravi', (p) => [p.name, p.dept]).map((p) => p.name)).toEqual(['Ravi Kumar'])
  })

  it('treats a one-character slip in a code as a typo, so near codes also show', () => {
    // E1002 is one edit away from E1001 and E1003 — the same tolerance the search boxes give names.
    expect(fuzzyFilter(people, 'E1002', (p) => [p.code])).toHaveLength(3)
  })

  it('finds a person despite a typo', () => {
    expect(fuzzyFilter(people, 'merea', (p) => [p.name]).map((p) => p.name)).toEqual(['Meera Pillai'])
  })
})

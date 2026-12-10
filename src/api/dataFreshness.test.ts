import { beforeEach, describe, expect, it } from 'vitest'
import { clearDataAsOf, getDataAsOf, recordDataAsOf, subscribeDataAsOf } from './dataFreshness'

describe('dashboard data freshness', () => {
  beforeEach(() => clearDataAsOf())

  it('shows the oldest time among the cards, so it never overstates freshness', () => {
    recordDataAsOf('a', '2026-10-19T10:00:30Z')
    recordDataAsOf('b', '2026-10-19T10:00:10Z')
    recordDataAsOf('c', '2026-10-19T10:00:50Z')
    expect(getDataAsOf()).toBe(Date.parse('2026-10-19T10:00:10Z'))
  })

  it('moves forward when the oldest card is reloaded, and ignores missing or invalid headers', () => {
    recordDataAsOf('a', '2026-10-19T10:00:10Z')
    recordDataAsOf('b', '2026-10-19T10:00:30Z')
    recordDataAsOf('a', '2026-10-19T10:01:00Z')
    recordDataAsOf('c', undefined)
    recordDataAsOf('d', 'not a date')
    expect(getDataAsOf()).toBe(Date.parse('2026-10-19T10:00:30Z'))
  })

  it('clears, and tells listeners only about real changes', () => {
    let calls = 0
    const stop = subscribeDataAsOf(() => { calls += 1 })
    recordDataAsOf('a', '2026-10-19T10:00:10Z')
    recordDataAsOf('a', '2026-10-19T10:00:10Z') // same value: no change
    clearDataAsOf()
    stop()
    expect(calls).toBe(2)
    expect(getDataAsOf()).toBeNull()
  })
})

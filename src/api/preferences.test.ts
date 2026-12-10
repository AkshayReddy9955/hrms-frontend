import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
const put = vi.fn()
vi.mock('./client', () => ({ apiClient: { get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) } }))

import { fetchAccentColor, saveAccentColor } from './preferences'

describe('accent colour preference api', () => {
  beforeEach(() => {
    get.mockReset()
    put.mockReset()
  })

  it('reads the saved colour', async () => {
    get.mockResolvedValue({ data: { color: '#2563eb' } })
    await expect(fetchAccentColor()).resolves.toBe('#2563eb')
    expect(get).toHaveBeenCalledWith('/api/ess/preferences/accent-color')
  })

  it('sends null to reset to the default', async () => {
    put.mockResolvedValue({ data: { color: null } })
    await expect(saveAccentColor(null)).resolves.toBeNull()
    expect(put).toHaveBeenCalledWith('/api/ess/preferences/accent-color', { color: null })
  })
})

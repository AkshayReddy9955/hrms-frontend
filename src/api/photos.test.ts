import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
const post = vi.fn()
const del = vi.fn()
vi.mock('./client', () => ({
  apiClient: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a), delete: (...a: unknown[]) => del(...a) },
}))

import { loadPhotoVersions, photoObjectUrl, removeMyPhoto, resetPhotosForTests, uploadMyPhoto } from './photos'

describe('photos api', () => {
  beforeEach(() => {
    get.mockReset()
    post.mockReset()
    del.mockReset()
    resetPhotosForTests()
    URL.createObjectURL = vi.fn(() => 'blob:photo')
  })

  it('fetches a photo once per employee and version', async () => {
    get.mockResolvedValue({ data: new Blob(['x']) })
    const a = await photoObjectUrl(7, 100)
    const b = await photoObjectUrl(7, 100)
    expect(a).toBe('blob:photo')
    expect(b).toBe('blob:photo')
    expect(get).toHaveBeenCalledTimes(1)
    await photoObjectUrl(7, 200) // new version after a change -> fetched again
    expect(get).toHaveBeenCalledTimes(2)
    await photoObjectUrl(7, 200, 'thumb') // the small copy is a separate image
    expect(get).toHaveBeenCalledTimes(3)
    expect(get).toHaveBeenLastCalledWith('/api/ess/photos/7', { params: { v: 200, size: 'thumb' }, responseType: 'blob' })
  })

  it('shows initials (null) when the image cannot be fetched', async () => {
    get.mockRejectedValue(new Error('404'))
    await expect(photoObjectUrl(9, 1)).resolves.toBeNull()
  })

  it('does not throw when the version list cannot be loaded', async () => {
    get.mockRejectedValue(new Error('offline'))
    await expect(loadPhotoVersions()).resolves.toBeUndefined()
  })

  it('reloads the version list after an upload or removal', async () => {
    get.mockResolvedValue({ data: { '7': 123 } })
    post.mockResolvedValue({})
    del.mockResolvedValue({})
    await uploadMyPhoto(new Blob(['x']))
    expect(post).toHaveBeenCalledWith('/api/ess/photos/me', expect.any(FormData))
    const sent = post.mock.calls[0][1] as FormData
    expect(sent.has('file')).toBe(true)
    expect(sent.has('thumb')).toBe(false)
    await uploadMyPhoto(new Blob(['x']), new Blob(['y']))
    expect((post.mock.calls[1][1] as FormData).has('thumb')).toBe(true)
    await removeMyPhoto()
    expect(del).toHaveBeenCalledWith('/api/ess/photos/me')
    expect(get).toHaveBeenCalledTimes(3)
  })
})

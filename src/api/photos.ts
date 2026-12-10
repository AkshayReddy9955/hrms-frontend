import { useEffect, useSyncExternalStore } from 'react'
import { apiClient } from './client'

// Profile photos. The image endpoint needs the Bearer token, so a plain <img src> can't load it:
// photos are fetched through apiClient and shown from object URLs, cached per (employee, version).
// "Version" = when the photo was last changed, so a new upload gets a new cache key.

type Versions = Record<number, number>

let versions: Versions = {}
let loaded = false
const listeners = new Set<() => void>()
const urlCache = new Map<string, Promise<string | null>>()

function emit() {
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Loads (or reloads) who has a photo. Safe to call often; failures leave the initials showing. */
export async function loadPhotoVersions(): Promise<void> {
  try {
    const res = await apiClient.get<Record<string, number>>('/api/ess/photos')
    versions = Object.fromEntries(Object.entries(res.data).map(([id, v]) => [Number(id), v]))
    loaded = true
    emit()
  } catch {
    // photos are decoration -- never block a page on them
  }
}

/** Version of an employee's photo, or undefined when they have none (or the list hasn't loaded yet). */
export function usePhotoVersion(employeeId: number | null | undefined): number | undefined {
  const current = useSyncExternalStore(subscribe, () => versions)
  useEffect(() => {
    if (!loaded) void ensureLoaded()
  }, [])
  return employeeId == null ? undefined : current[employeeId]
}

let loading: Promise<void> | null = null
function ensureLoaded(): Promise<void> {
  if (!loading) loading = loadPhotoVersions().finally(() => (loading = null))
  return loading
}

export type PhotoSize = 'thumb' | 'full'

/** 'thumb' is the small copy (about 96px) for the org chart and top bar; 'full' is the profile-page size. */
export function photoObjectUrl(employeeId: number, version: number, size: PhotoSize = 'full'): Promise<string | null> {
  const key = `${employeeId}:${version}:${size}`
  let cached = urlCache.get(key)
  if (!cached) {
    cached = apiClient
      .get<Blob>(`/api/ess/photos/${employeeId}`, { params: { v: version, size: size === 'thumb' ? 'thumb' : undefined }, responseType: 'blob' })
      .then((r) => URL.createObjectURL(r.data))
      .catch(() => null)
    urlCache.set(key, cached)
  }
  return cached
}

export async function uploadMyPhoto(file: Blob, thumb?: Blob): Promise<void> {
  const body = new FormData()
  body.append('file', file, 'photo.jpg')
  if (thumb) body.append('thumb', thumb, 'thumb.jpg')
  await apiClient.post('/api/ess/photos/me', body)
  await loadPhotoVersions()
}

export async function removeMyPhoto(): Promise<void> {
  await apiClient.delete('/api/ess/photos/me')
  await loadPhotoVersions()
}

/** Test hook. */
export function resetPhotosForTests() {
  versions = {}
  loaded = false
  loading = null
  urlCache.clear()
}

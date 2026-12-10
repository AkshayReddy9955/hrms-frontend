import axios from 'axios'

/** No request may hang longer than this; a download or upload that really needs more passes its own `timeout`. */
export const REQUEST_TIMEOUT_MS = 30_000

/** For calls that legitimately take longer (a big file import, a full export): 2 minutes. */
export const LONG_REQUEST_TIMEOUT_MS = 120_000

/** Extra attempts for a read (GET/HEAD) that failed because the server could not be reached or was briefly unavailable. */
export const MAX_READ_RETRIES = 2

/** The same write sent again within this window is treated as a repeat (double click, retry) of one action. */
export const IDEMPOTENCY_WINDOW_MS = 10_000

const TRANSIENT_STATUSES = new Set([502, 503, 504])

/** True when the browser never got an answer: server down, no network, or the request timed out. */
export function isNetworkFailure(err: unknown): boolean {
  return axios.isAxiosError(err) && !err.response
}

export function isTimeout(err: unknown): boolean {
  return axios.isAxiosError(err) && (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT')
}

/** True when the server answered but says it is temporarily unable (bad gateway, unavailable, gateway timeout). */
export function isTransientStatus(status: number | undefined): boolean {
  return status !== undefined && TRANSIENT_STATUSES.has(status)
}

/** A read that failed in a way worth trying again, and has attempts left. Writes are never retried automatically. */
export function shouldRetryRead(method: string | undefined, err: unknown, attemptsMade: number): boolean {
  const m = (method ?? 'get').toLowerCase()
  if (m !== 'get' && m !== 'head') return false
  if (attemptsMade >= MAX_READ_RETRIES) return false
  if (!axios.isAxiosError(err)) return false
  return !err.response || isTransientStatus(err.response.status)
}

/** 400ms, 800ms, ... */
export function retryDelayMs(attemptsMade: number): number {
  return 400 * 2 ** attemptsMade
}

/** A stable text description of a request body, used to recognise "the same request again". */
export function describeBody(data: unknown): string {
  if (data === undefined || data === null) return ''
  if (typeof data === 'string') return data
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    const parts: string[] = []
    data.forEach((value, key) => {
      if (typeof value === 'string') {
        parts.push(`${key}=${value}`)
      } else {
        parts.push(`${key}=file:${value.name}:${value.size}`)
      }
    })
    return parts.join('&')
  }
  if (typeof URLSearchParams !== 'undefined' && data instanceof URLSearchParams) return data.toString()
  if (typeof Blob !== 'undefined' && data instanceof Blob) return `blob:${data.size}:${data.type}`
  try {
    return JSON.stringify(data)
  } catch {
    return String(data)
  }
}

function randomKey(): string {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  // Plain-http pages (no secure context) have no randomUUID.
  return Array.from({ length: 4 }, () => Math.random().toString(16).slice(2, 10).padEnd(8, '0')).join('-')
}

export interface IdempotencyKeys {
  /** The key to send for this write: the same one when an identical write was sent moments ago, a new one otherwise. */
  keyFor(method: string, url: string, params: unknown, data: unknown): string
}

export function createIdempotencyKeys(
  now: () => number = Date.now,
  makeKey: () => string = randomKey,
  windowMs: number = IDEMPOTENCY_WINDOW_MS,
): IdempotencyKeys {
  const recent = new Map<string, { key: string; at: number }>()
  return {
    keyFor(method, url, params, data) {
      const t = now()
      for (const [sig, entry] of recent) {
        if (t - entry.at >= windowMs) recent.delete(sig)
      }
      const signature = [method.toUpperCase(), url, JSON.stringify(params ?? null), describeBody(data)].join('|')
      const existing = recent.get(signature)
      if (existing) return existing.key
      const key = makeKey()
      recent.set(signature, { key, at: t })
      return key
    },
  }
}

// ---- Connection state, for the "can't reach the server" banner ------------

export type ConnectionState = 'ok' | 'unreachable'

let connectionState: ConnectionState = 'ok'
const listeners = new Set<() => void>()

export function getConnectionState(): ConnectionState {
  return connectionState
}

export function setConnectionState(next: ConnectionState) {
  if (next === connectionState) return
  connectionState = next
  listeners.forEach((l) => l())
}

export function subscribeConnection(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

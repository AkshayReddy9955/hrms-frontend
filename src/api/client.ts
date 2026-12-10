import axios, { AxiosError } from 'axios'
import { recordDataAsOf } from './dataFreshness'
import type { ApiErrorBody } from './types'
import {
  REQUEST_TIMEOUT_MS,
  createIdempotencyKeys,
  isNetworkFailure,
  isTimeout,
  isTransientStatus,
  retryDelayMs,
  setConnectionState,
  shouldRetryRead,
} from './resilience'

const TOKEN_KEY = 'hrms_token'
const EXPIRES_KEY = 'hrms_token_expires_at'

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function getStoredExpiry(): string | null {
  return localStorage.getItem(EXPIRES_KEY)
}

export function storeAuth(token: string, expiresAt: string) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(EXPIRES_KEY, expiresAt)
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(EXPIRES_KEY)
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080',
  timeout: REQUEST_TIMEOUT_MS,
})

const idempotencyKeys = createIdempotencyKeys()

/** Reads that failed to connect are retried a couple of times; `__attempts` counts them per request. */
type RetriableConfig = import('axios').InternalAxiosRequestConfig & { __attempts?: number }

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  // Every create/submit carries a key; the server runs a given key once and
  // answers repeats with the first result. Sending the identical write again
  // within a few seconds (double click, retry) reuses the key.
  const method = (config.method ?? 'get').toLowerCase()
  if ((method === 'post' || method === 'patch') && !config.headers['Idempotency-Key']) {
    config.headers['Idempotency-Key'] = idempotencyKeys.keyFor(method, config.url ?? '', config.params, config.data)
  }
  return config
})

// A callback the AuthProvider registers so a 401 from anywhere in the app
// (not just the initial /me check) can force the user back to the login
// screen and clear the stale token — set once at app startup, see
// AuthContext.tsx.
let onUnauthorized: (() => void) | null = null
export function registerUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

apiClient.interceptors.response.use(
  (response) => {
    setConnectionState('ok')
    recordDataAsOf(`${response.config.url ?? ''}?${JSON.stringify(response.config.params ?? {})}`, response.headers?.['x-data-as-of'])
    return response
  },
  async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined
    if (config && shouldRetryRead(config.method, error, config.__attempts ?? 0)) {
      const attempts = config.__attempts ?? 0
      config.__attempts = attempts + 1
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs(attempts)))
      return apiClient.request(config)
    }
    if (error.response) {
      // The server answered, so it is reachable (even if it said no).
      if (isTransientStatus(error.response.status)) setConnectionState('unreachable')
      else setConnectionState('ok')
    } else if (isNetworkFailure(error)) {
      setConnectionState('unreachable')
    }
    if (error.response?.status === 401) {
      clearAuth()
      onUnauthorized?.()
    }
    return Promise.reject(error)
  },
)

/** Asks the server's liveness endpoint whether it is back; updates the connection banner either way. */
export async function checkConnection(): Promise<boolean> {
  try {
    await axios.get(`${apiClient.defaults.baseURL ?? ''}/actuator/health/liveness`, { timeout: 5000 })
    setConnectionState('ok')
    return true
  } catch {
    return false
  }
}

/** Pulls the message GlobalExceptionHandler puts on every error body, falling back to a generic one. */
export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    if (isTimeout(err)) {
      return 'The server took too long to respond. Please try again.'
    }
    if (!err.response) {
      return "Can't reach the server. Check your connection and try again."
    }
    const data = err.response?.data as ApiErrorBody | undefined
    if (data?.fieldErrors && Object.keys(data.fieldErrors).length > 0) {
      return Object.entries(data.fieldErrors)
        .map(([field, msg]) => `${field}: ${msg}`)
        .join('; ')
    }
    if (data?.message) {
      return data.message
    }
    if (err.response?.status === 403) {
      return 'You do not have permission to do this.'
    }
    if (isTransientStatus(err.response?.status)) {
      return 'The service is temporarily unavailable. Please try again shortly.'
    }
    if (err.message) {
      return err.message
    }
  }
  return 'Something went wrong. Please try again.'
}

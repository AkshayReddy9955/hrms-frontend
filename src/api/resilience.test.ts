import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { describe, expect, it } from 'vitest'
import {
  MAX_READ_RETRIES,
  createIdempotencyKeys,
  describeBody,
  getConnectionState,
  isNetworkFailure,
  isTimeout,
  retryDelayMs,
  setConnectionState,
  shouldRetryRead,
  subscribeConnection,
} from './resilience'

function axiosError(opts: { status?: number; code?: string }): AxiosError {
  const config = { headers: {} } as InternalAxiosRequestConfig
  const response = opts.status
    ? { status: opts.status, statusText: '', data: {}, headers: {}, config }
    : undefined
  return new AxiosError('failed', opts.code, config, undefined, response)
}

describe('failure detection', () => {
  it('treats an answer-less failure as a network failure and a timeout as a timeout', () => {
    expect(isNetworkFailure(axiosError({ code: 'ERR_NETWORK' }))).toBe(true)
    expect(isNetworkFailure(axiosError({ status: 500 }))).toBe(false)
    expect(isNetworkFailure(new Error('x'))).toBe(false)
    expect(isTimeout(axiosError({ code: 'ECONNABORTED' }))).toBe(true)
    expect(isTimeout(axiosError({ code: 'ERR_NETWORK' }))).toBe(false)
  })
})

describe('shouldRetryRead', () => {
  it('retries a GET that could not connect, or got 502/503/504, a limited number of times', () => {
    expect(shouldRetryRead('get', axiosError({ code: 'ERR_NETWORK' }), 0)).toBe(true)
    expect(shouldRetryRead('GET', axiosError({ status: 503 }), 1)).toBe(true)
    expect(shouldRetryRead('get', axiosError({ status: 502 }), MAX_READ_RETRIES)).toBe(false)
  })

  it('never retries a write, and does not retry real answers like 400, 403 or 500', () => {
    expect(shouldRetryRead('post', axiosError({ code: 'ERR_NETWORK' }), 0)).toBe(false)
    expect(shouldRetryRead('patch', axiosError({ status: 503 }), 0)).toBe(false)
    expect(shouldRetryRead('get', axiosError({ status: 400 }), 0)).toBe(false)
    expect(shouldRetryRead('get', axiosError({ status: 500 }), 0)).toBe(false)
  })

  it('backs off between attempts', () => {
    expect(retryDelayMs(0)).toBe(400)
    expect(retryDelayMs(1)).toBe(800)
  })
})

describe('describeBody', () => {
  it('describes json, strings, form data and empty bodies', () => {
    expect(describeBody(undefined)).toBe('')
    expect(describeBody('a=b')).toBe('a=b')
    expect(describeBody({ a: 1 })).toBe('{"a":1}')
    const form = new FormData()
    form.append('name', 'x')
    form.append('file', new File(['abc'], 'doc.pdf'))
    expect(describeBody(form)).toBe('name=x&file=file:doc.pdf:3')
  })
})

describe('idempotency keys', () => {
  it('reuses a key for the identical write inside the window and issues a new one after it', () => {
    let t = 1000
    let n = 0
    const keys = createIdempotencyKeys(() => t, () => `key-${++n}`, 10_000)

    const first = keys.keyFor('post', '/api/ess/leave', undefined, { days: 2 })
    t += 500
    expect(keys.keyFor('post', '/api/ess/leave', undefined, { days: 2 })).toBe(first) // double click
    t += 20_000
    expect(keys.keyFor('post', '/api/ess/leave', undefined, { days: 2 })).not.toBe(first) // a deliberate repeat later
  })

  it('gives different writes different keys', () => {
    const keys = createIdempotencyKeys(() => 0, (() => { let n = 0; return () => `key-${++n}` })())
    const a = keys.keyFor('post', '/api/ess/leave', undefined, { days: 2 })
    expect(keys.keyFor('post', '/api/ess/leave', undefined, { days: 3 })).not.toBe(a)
    expect(keys.keyFor('post', '/api/ess/wfh', undefined, { days: 2 })).not.toBe(a)
    expect(keys.keyFor('patch', '/api/ess/leave', undefined, { days: 2 })).not.toBe(a)
  })

  it('generates keys the server will accept (8-100 letters, digits, dashes)', () => {
    const key = createIdempotencyKeys().keyFor('post', '/x', undefined, {})
    expect(key).toMatch(/^[A-Za-z0-9_.:-]{8,100}$/)
  })
})

describe('connection state', () => {
  it('notifies listeners only when the state changes', () => {
    setConnectionState('ok')
    let calls = 0
    const stop = subscribeConnection(() => { calls += 1 })
    setConnectionState('ok')
    setConnectionState('unreachable')
    setConnectionState('unreachable')
    setConnectionState('ok')
    stop()
    setConnectionState('unreachable')
    expect(calls).toBe(2)
    expect(getConnectionState()).toBe('unreachable')
    setConnectionState('ok')
  })
})

// Remembers how old each cached dashboard response was (the server's
// X-Data-As-Of header), so a page can say "Data as of 10:42". The label shows
// the OLDEST card on screen, so it never claims more freshness than there is.

const asOfByRequest = new Map<string, number>()
const listeners = new Set<() => void>()
let snapshot: number | null = null

function recompute() {
  let oldest: number | null = null
  asOfByRequest.forEach((t) => {
    if (oldest === null || t < oldest) oldest = t
  })
  if (oldest !== snapshot) {
    snapshot = oldest
    listeners.forEach((l) => l())
  }
}

/** Called for every response; only dashboard responses carry the header. */
export function recordDataAsOf(requestKey: string, headerValue: unknown) {
  if (typeof headerValue !== 'string') return
  const t = Date.parse(headerValue)
  if (Number.isNaN(t)) return
  asOfByRequest.set(requestKey, t)
  recompute()
}

export function clearDataAsOf() {
  asOfByRequest.clear()
  recompute()
}

export function getDataAsOf(): number | null {
  return snapshot
}

export function subscribeDataAsOf(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

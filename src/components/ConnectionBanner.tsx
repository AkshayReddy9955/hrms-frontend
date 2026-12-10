import { useState, useSyncExternalStore } from 'react'
import { checkConnection } from '../api/client'
import { getConnectionState, subscribeConnection } from '../api/resilience'

/**
 * Shown across the top of the page when requests can't reach the server.
 * "Try again" checks the server and, if it is back, reloads the current page's
 * data (onRetry); it clears itself as soon as any request succeeds.
 */
export function ConnectionBanner({ onRetry }: { onRetry: () => void }) {
  const state = useSyncExternalStore(subscribeConnection, getConnectionState, getConnectionState)
  const [checking, setChecking] = useState(false)
  const [stillDown, setStillDown] = useState(false)

  if (state === 'ok') return null

  const retry = async () => {
    setChecking(true)
    setStillDown(false)
    const back = await checkConnection()
    setChecking(false)
    if (back) {
      onRetry()
    } else {
      setStillDown(true)
    }
  }

  return (
    <div className="connection-banner" role="alert">
      <span>
        {stillDown
          ? "Still can't reach the server. Please check your connection and try again."
          : "Can't reach the server right now. Your data is safe; some information may be out of date."}
      </span>
      <button type="button" className="btn btn-secondary btn-sm" onClick={retry} disabled={checking}>
        {checking ? 'Checking…' : 'Try again'}
      </button>
    </div>
  )
}

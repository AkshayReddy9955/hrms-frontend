import { useState, useSyncExternalStore } from 'react'
import { getErrorMessage } from '../api/client'
import { getDataAsOf, subscribeDataAsOf } from '../api/dataFreshness'

/**
 * "Data as of 10:42:15 [Refresh]" for a dashboard. The cards are served from a
 * short server-side cache, so this says how old they are, and Refresh asks the
 * server to recompute them and then reloads the page's cards (onRefresh does both).
 */
export function DashboardFreshness({ onRefresh }: { onRefresh: () => Promise<void> }) {
  const asOf = useSyncExternalStore(subscribeDataAsOf, getDataAsOf, getDataAsOf)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = async () => {
    setBusy(true)
    setError(null)
    try {
      await onRefresh()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dashboard-freshness">
      {asOf !== null && (
        <span title={new Date(asOf).toLocaleString()}>Data as of {new Date(asOf).toLocaleTimeString()}</span>
      )}
      <button type="button" className="btn btn-sm" onClick={refresh} disabled={busy}>
        {busy ? 'Refreshing…' : 'Refresh'}
      </button>
      {error && <span className="dashboard-freshness-error">{error}</span>}
    </div>
  )
}

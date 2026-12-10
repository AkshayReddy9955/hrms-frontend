import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { myAssetAllocations, type MyAssetAllocation } from '../../api/assets'
import { getErrorMessage } from '../../api/client'
import type { Page } from '../../api/types'
import { Alert } from '../../components/Alert'
import { Pagination } from '../../components/Pagination'
import { StatusBadge } from '../../components/StatusBadge'

export function EssAssetsPage() {
  const [page, setPage] = useState(0)
  const [allocations, setAllocations] = useState<Page<MyAssetAllocation> | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback((pageToLoad: number) => {
    myAssetAllocations(pageToLoad)
      .then((data) => {
        setAllocations(data)
        setPage(pageToLoad)
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    load(0)
  }, [load])

  return (
    <div>
      <div className="page-header">
        <h1>My Assets</h1>
        <p>Equipment currently or previously issued to you by IT/HR.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <div className="card">
        <h2>Allocations</h2>
        {!allocations && !error && <div className="empty-state">Loading&hellip;</div>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Asset tag</th>
                <th>Category</th>
                <th>Model</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {allocations?.content.map((a) => (
                <tr key={a.id}>
                  <td>{a.asset.assetTag}</td>
                  <td>{a.asset.category}</td>
                  <td>{a.asset.model ?? '—'}</td>
                  <td>
                    <StatusBadge status={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {allocations && allocations.content.length === 0 && (
            <div className="empty-state">Nothing has been issued to you yet.</div>
          )}
        </div>
        {allocations && (
          <Pagination
            page={page}
            totalPages={allocations.totalPages}
            totalElements={allocations.totalElements}
            onChange={load}
          />
        )}
        <p className="hint" style={{ marginTop: 10 }}>
          Need something at home for WFH? Request it from the <Link to="/ess/wfh">Work From Home</Link> page.
        </p>
      </div>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import {
  awaitingWfhAssetReturn,
  markWfhAssetFulfilled,
  pendingWfhAssetFulfillment,
  returnWfhAssets,
} from '../../api/wfh'
import { availableAssetsAdmin } from '../../api/assets'
import { getErrorMessage } from '../../api/client'
import type { AssetResponse, Page, WfhRequestResponse } from '../../api/types'
import { Alert } from '../../components/Alert'
import { Pagination } from '../../components/Pagination'

export function AdminWfhAssetRequestsPage() {
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Page<WfhRequestResponse> | null>(null)
  const [returnPage, setReturnPage] = useState(0)
  const [returnData, setReturnData] = useState<Page<WfhRequestResponse> | null>(null)
  const [availableAssets, setAvailableAssets] = useState<AssetResponse[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [selected, setSelected] = useState<Record<number, number[]>>({})

  const loadPending = useCallback((pageToLoad: number) => {
    pendingWfhAssetFulfillment(pageToLoad)
      .then((d) => {
        setData(d)
        setPage(pageToLoad)
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  const loadAwaitingReturn = useCallback((pageToLoad: number) => {
    awaitingWfhAssetReturn(pageToLoad)
      .then((d) => {
        setReturnData(d)
        setReturnPage(pageToLoad)
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    loadPending(0)
    loadAwaitingReturn(0)
    availableAssetsAdmin(0, 500)
      .then((d) => setAvailableAssets(d.content))
      .catch((err) => setError(getErrorMessage(err)))
  }, [loadPending, loadAwaitingReturn])

  // Assets whose category matches at least one of a request's requested
  // categories — both are plain category-name strings, so this is a
  // client-side match rather than a backend filter; falls back to every
  // available asset when nothing matches so IT is never blocked from
  // fulfilling a request just because the category catalog and the wishlist
  // text drifted apart (the backend itself never enforces the two line up —
  // see WfhRequest.assetRequestFulfilled's own doc comment).
  function assetsFor(request: WfhRequestResponse): AssetResponse[] {
    const matching = availableAssets.filter((a) => request.requestedAssetCategories.includes(a.category))
    return matching.length > 0 ? matching : availableAssets
  }

  function toggleAsset(requestId: number, assetId: number) {
    setSelected((prev) => {
      const current = prev[requestId] ?? []
      const next = current.includes(assetId) ? current.filter((id) => id !== assetId) : [...current, assetId]
      return { ...prev, [requestId]: next }
    })
  }

  async function handleFulfill(id: number) {
    const assetIds = selected[id] ?? []
    if (assetIds.length === 0) {
      setError('Select at least one asset to allocate first.')
      return
    }
    setError(null)
    setBusyId(id)
    try {
      await markWfhAssetFulfilled(id, assetIds)
      setSelected((prev) => ({ ...prev, [id]: [] }))
      loadPending(page)
      loadAwaitingReturn(returnPage)
      availableAssetsAdmin(0, 500).then((d) => setAvailableAssets(d.content))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  async function handleReturn(id: number) {
    setError(null)
    setBusyId(id)
    try {
      await returnWfhAssets(id)
      loadAwaitingReturn(returnPage)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>WFH Asset Requests</h1>
        <p>
          Requests only land here once both Team Lead and Manager have approved the WFH stint. Pick the asset(s) to
          issue and allocate them directly below — once the employee is back, return the equipment from the second
          list.
        </p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <div className="card">
        <h2>Pending fulfillment</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Dates</th>
                <th>Requested categories</th>
                <th>Note</th>
                <th>Allocate asset(s)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data?.content.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.employee.name} ({r.employee.employeeCode})
                  </td>
                  <td>
                    {r.startDate} &ndash; {r.endDate}
                  </td>
                  <td>{r.requestedAssetCategories.join(', ') || '—'}</td>
                  <td>{r.assetRequestNote ?? '—'}</td>
                  <td>
                    <select
                      multiple
                      size={Math.min(4, Math.max(2, assetsFor(r).length))}
                      value={(selected[r.id] ?? []).map(String)}
                      onChange={(e) => {
                        const ids = Array.from(e.target.selectedOptions).map((o) => Number(o.value))
                        setSelected((prev) => ({ ...prev, [r.id]: ids }))
                      }}
                    >
                      {assetsFor(r).map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.assetTag} ({a.category})
                        </option>
                      ))}
                    </select>
                    {assetsFor(r).length === 0 && <div className="hint">No available assets in stock.</div>}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyId === r.id || (selected[r.id]?.length ?? 0) === 0}
                      onClick={() => handleFulfill(r.id)}
                    >
                      {busyId === r.id ? 'Allocating…' : 'Allocate & fulfill'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.content.length === 0 && <div className="empty-state">Nothing pending fulfillment.</div>}
        </div>
        {data && <Pagination page={page} totalPages={data.totalPages} totalElements={data.totalElements} onChange={loadPending} />}
      </div>

      <div className="card">
        <h2>Awaiting asset return</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Dates</th>
                <th>Issued assets</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {returnData?.content.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.employee.name} ({r.employee.employeeCode})
                  </td>
                  <td>
                    {r.startDate} &ndash; {r.endDate}
                  </td>
                  <td>
                    {r.issuedAssets
                      .map((a) => `${a.asset.assetTag} (${a.status === 'RETURNED' ? 'returned' : 'out'})`)
                      .join(', ') || '—'}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyId === r.id}
                      onClick={() => handleReturn(r.id)}
                    >
                      {busyId === r.id ? 'Returning…' : 'Mark assets returned'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {returnData && returnData.content.length === 0 && (
            <div className="empty-state">Nothing awaiting return.</div>
          )}
        </div>
        {returnData && (
          <Pagination
            page={returnPage}
            totalPages={returnData.totalPages}
            totalElements={returnData.totalElements}
            onChange={loadAwaitingReturn}
          />
        )}
      </div>
    </div>
  )
}

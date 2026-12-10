import { useCallback, useEffect, useState } from 'react'
import { approveWfh, pendingWfhForTeam, rejectWfh } from '../../api/mss'
import { getErrorMessage } from '../../api/client'
import type { Page, WfhRequestResponse } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { isApprovalViewOnly } from '../../auth/roleAccess'
import { Alert } from '../../components/Alert'
import { Modal } from '../../components/Modal'
import { Pagination } from '../../components/Pagination'
import { WfhRequestDetails } from '../../components/WfhRequestDetails'

export function MssWfhPage() {
  const { me } = useAuth()
  const viewOnly = isApprovalViewOnly(me?.permissions ?? [])
  const [pending, setPending] = useState<Page<WfhRequestResponse> | null>(null)
  const [page, setPage] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [busyId, setBusyId] = useState<number | null>(null)
  const [selectedRequest, setSelectedRequest] = useState<WfhRequestResponse | null>(null)

  const load = useCallback((pageToLoad: number) => {
    pendingWfhForTeam(pageToLoad)
      .then((d) => {
        setPending(d)
        setPage(pageToLoad)
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    load(0)
  }, [load])

  async function handleDecision(id: number, approve: boolean) {
    if (!approve && !window.confirm('Reject this request?')) return
    setError(null)
    setSuccess(null)
    setBusyId(id)
    try {
      const note = notes[id]?.trim() || undefined
      if (approve) {
        await approveWfh(id, note)
      } else {
        await rejectWfh(id, note)
      }
      setSuccess(`Request ${approve ? 'approved' : 'rejected'}.`)
      setNotes((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      load(page)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Work From Home Approvals</h1>
        <p>Pending WFH requests from your direct reports (company-wide if you can see every pending request).</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>Pending</h2>
        {!pending && !error && <div className="empty-state">Loading&hellip;</div>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Dates</th>
                <th>Reason</th>
                <th>Asset request</th>
                <th>Note</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {pending?.content.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.employee.name} ({r.employee.employeeCode})
                  </td>
                  <td>
                    {r.startDate} &ndash; {r.endDate}
                  </td>
                  <td>{r.reason ?? '—'}</td>
                  <td>{r.requestedAssetCategories.length > 0 ? r.requestedAssetCategories.join(', ') : '—'}</td>
                  <td>
                    {viewOnly ? (
                      <span className="hint">—</span>
                    ) : (
                      <textarea
                        className="note-input"
                        placeholder="Optional note"
                        value={notes[r.id] ?? ''}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                      />
                    )}
                  </td>
                  <td className="row-actions">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedRequest(r)}>
                      View
                    </button>
                    {viewOnly ? (
                      <span
                        className="hint"
                        style={{ marginLeft: 6 }}
                        title="You can see every pending request, but approval authority stays with the team lead/manager."
                      >
                        View only
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ marginLeft: 6 }}
                          disabled={busyId === r.id}
                          onClick={() => handleDecision(r.id, true)}
                        >
                          {busyId === r.id ? 'Saving…' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ marginLeft: 6 }}
                          disabled={busyId === r.id}
                          onClick={() => handleDecision(r.id, false)}
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pending && pending.content.length === 0 && <div className="empty-state">No pending WFH requests.</div>}
        </div>
        {pending && (
          <Pagination page={page} totalPages={pending.totalPages} totalElements={pending.totalElements} onChange={load} />
        )}
      </div>

      <Modal open={selectedRequest !== null} onClose={() => setSelectedRequest(null)} title="WFH request details">
        {selectedRequest && <WfhRequestDetails request={selectedRequest} />}
      </Modal>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { approveLeave, pendingLeaveForTeam, rejectLeave, teamLeaveHistory } from '../../api/mss'
import { getErrorMessage } from '../../api/client'
import type { LeaveRequestResponse, Page } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { isApprovalViewOnly } from '../../auth/roleAccess'
import { Alert } from '../../components/Alert'
import { LeaveRequestDetails } from '../../components/LeaveRequestDetails'
import { Modal } from '../../components/Modal'
import { Pagination } from '../../components/Pagination'
import { StatusBadge } from '../../components/StatusBadge'

export function MssLeavePage() {
  const { me } = useAuth()
  // See isApprovalViewOnly()'s own doc comment -- true only for a
  // company-wide viewer (HR_ADMIN) who can SEE this list but isn't the
  // request's actual approver; a plain manager/team lead or a genuine
  // approval.override holder always gets the normal, active controls.
  const viewOnly = isApprovalViewOnly(me?.permissions ?? [])
  const [pending, setPending] = useState<Page<LeaveRequestResponse> | null>(null)
  const [pendingPage, setPendingPage] = useState(0)
  const [history, setHistory] = useState<Page<LeaveRequestResponse> | null>(null)
  const [historyPage, setHistoryPage] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [busyId, setBusyId] = useState<number | null>(null)
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequestResponse | null>(null)

  const loadPending = useCallback((page: number) => {
    pendingLeaveForTeam(page)
      .then((d) => {
        setPending(d)
        setPendingPage(page)
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  const loadHistory = useCallback((page: number) => {
    teamLeaveHistory(page)
      .then((d) => {
        setHistory(d)
        setHistoryPage(page)
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    loadPending(0)
    loadHistory(0)
  }, [loadPending, loadHistory])

  async function handleDecision(id: number, approve: boolean) {
    if (!approve && !window.confirm('Reject this request?')) return
    setError(null)
    setSuccess(null)
    setBusyId(id)
    try {
      const note = notes[id]?.trim() || undefined
      if (approve) {
        await approveLeave(id, note)
      } else {
        await rejectLeave(id, note)
      }
      setSuccess(`Request ${approve ? 'approved' : 'rejected'}.`)
      setNotes((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      loadPending(pendingPage)
      loadHistory(0)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Leave Approvals</h1>
        <p>Pending leave requests from your direct reports (company-wide if you can see every pending request).</p>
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
                <th>Type</th>
                <th>Dates</th>
                <th>Days</th>
                <th>Reason</th>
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
                  <td>{r.leaveType}</td>
                  <td>
                    {r.startDate} &ndash; {r.endDate}
                  </td>
                  <td>{r.days}</td>
                  <td>{r.reason ?? '—'}</td>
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
          {pending && pending.content.length === 0 && <div className="empty-state">No pending leave requests.</div>}
        </div>
        {pending && (
          <Pagination page={pendingPage} totalPages={pending.totalPages} totalElements={pending.totalElements} onChange={loadPending} />
        )}
      </div>

      <div className="card">
        <h2>Team history</h2>
        {!history && !error && <div className="empty-state">Loading&hellip;</div>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Type</th>
                <th>Dates</th>
                <th>Days</th>
                <th>Status</th>
                <th>Approver</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {history?.content.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.employee.name} ({r.employee.employeeCode})
                  </td>
                  <td>{r.leaveType}</td>
                  <td>
                    {r.startDate} &ndash; {r.endDate}
                  </td>
                  <td>{r.days}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td>{r.approverName ?? '—'}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedRequest(r)}>
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {history && history.content.length === 0 && <div className="empty-state">No leave history for your team yet.</div>}
        </div>
        {history && (
          <Pagination page={historyPage} totalPages={history.totalPages} totalElements={history.totalElements} onChange={loadHistory} />
        )}
      </div>

      <Modal open={selectedRequest !== null} onClose={() => setSelectedRequest(null)} title="Leave request details">
        {selectedRequest && <LeaveRequestDetails request={selectedRequest} />}
      </Modal>
    </div>
  )
}

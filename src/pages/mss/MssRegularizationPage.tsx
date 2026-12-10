import { useCallback, useEffect, useState } from 'react'
import { approveRegularization, pendingRegularizationsForTeam, rejectRegularization } from '../../api/mss'
import { getErrorMessage } from '../../api/client'
import type { AttendanceRegularizationResponse, Page } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { isApprovalViewOnly } from '../../auth/roleAccess'
import { Alert } from '../../components/Alert'
import { Pagination } from '../../components/Pagination'
import { formatTime } from '../../utils/format'

export function MssRegularizationPage() {
  const { me } = useAuth()
  const viewOnly = isApprovalViewOnly(me?.permissions ?? [])
  const [pending, setPending] = useState<Page<AttendanceRegularizationResponse> | null>(null)
  const [page, setPage] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [busyId, setBusyId] = useState<number | null>(null)

  const load = useCallback((pageToLoad: number) => {
    pendingRegularizationsForTeam(pageToLoad)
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
        await approveRegularization(id, note)
      } else {
        await rejectRegularization(id, note)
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
        <h1>Regularization Approvals</h1>
        <p>Pending attendance regularization requests from your direct reports (company-wide if you can see every pending request).</p>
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
                <th>Date</th>
                <th>Requested clock-in</th>
                <th>Requested clock-out</th>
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
                  <td>{r.attendanceDate}</td>
                  <td>{formatTime(r.requestedClockIn)}</td>
                  <td>{formatTime(r.requestedClockOut)}</td>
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
                    {viewOnly ? (
                      <span className="hint" title="You can see every pending request, but approval authority stays with the team lead/manager.">
                        View only
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={busyId === r.id}
                          onClick={() => handleDecision(r.id, true)}
                        >
                          {busyId === r.id ? 'Saving…' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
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
          {pending && pending.content.length === 0 && (
            <div className="empty-state">No pending regularization requests.</div>
          )}
        </div>
        {pending && (
          <Pagination page={page} totalPages={pending.totalPages} totalElements={pending.totalElements} onChange={load} />
        )}
      </div>
    </div>
  )
}

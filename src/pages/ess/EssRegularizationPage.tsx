import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { cancelRegularization, myRegularizationHistory, requestRegularization } from '../../api/regularization'
import { getErrorMessage } from '../../api/client'
import type { AttendanceRegularizationResponse, Page } from '../../api/types'
import { Alert } from '../../components/Alert'
import { Pagination } from '../../components/Pagination'
import { StatusBadge } from '../../components/StatusBadge'
import { formatDateTime, todayIso } from '../../utils/format'

// datetime-local inputs give "YYYY-MM-DDTHH:mm" with no timezone; treat it as
// local time and let the browser's Date constructor resolve it, then send a
// full ISO instant to the backend (Instant, per RegularizationRequest).
function toInstant(local: string): string | undefined {
  if (!local) return undefined
  const d = new Date(local)
  if (Number.isNaN(d.getTime())) return undefined
  return d.toISOString()
}

export function EssRegularizationPage() {
  const [attendanceDate, setAttendanceDate] = useState(todayIso())
  const [requestedClockIn, setRequestedClockIn] = useState('')
  const [requestedClockOut, setRequestedClockOut] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [page, setPage] = useState(0)
  const [history, setHistory] = useState<Page<AttendanceRegularizationResponse> | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)

  const loadHistory = useCallback((pageToLoad: number) => {
    myRegularizationHistory(pageToLoad)
      .then((data) => {
        setHistory(data)
        setPage(pageToLoad)
      })
      .catch((err) => setHistoryError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    loadHistory(0)
  }, [loadHistory])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setSubmitting(true)
    try {
      await requestRegularization({
        attendanceDate,
        requestedClockIn: toInstant(requestedClockIn) ?? null,
        requestedClockOut: toInstant(requestedClockOut) ?? null,
        reason: reason || undefined,
      })
      setSuccess('Regularization request submitted.')
      setReason('')
      loadHistory(0)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancel(id: number) {
    if (!window.confirm('Cancel this regularization request?')) return
    setError(null)
    try {
      await cancelRegularization(id)
      loadHistory(page)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Attendance Regularization</h1>
        <p>Ask HR to correct a missed or incorrect clock-in/clock-out for a past day.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>New request</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="attendanceDate">Attendance date</label>
              <input
                id="attendanceDate"
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="requestedClockIn">Correct clock-in (optional)</label>
              <input
                id="requestedClockIn"
                type="datetime-local"
                value={requestedClockIn}
                onChange={(e) => setRequestedClockIn(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="requestedClockOut">Correct clock-out (optional)</label>
              <input
                id="requestedClockOut"
                type="datetime-local"
                value={requestedClockOut}
                onChange={(e) => setRequestedClockOut(e.target.value)}
              />
            </div>
          </div>
          <div className="form-field" style={{ marginTop: 12 }}>
            <label htmlFor="reason">Reason</label>
            <textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit request'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>History</h2>
        {historyError && <Alert kind="error">{historyError}</Alert>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Requested in</th>
                <th>Requested out</th>
                <th>Status</th>
                <th>Approver</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {history?.content.map((r) => (
                <tr key={r.id}>
                  <td>{r.attendanceDate}</td>
                  <td>{formatDateTime(r.requestedClockIn)}</td>
                  <td>{formatDateTime(r.requestedClockOut)}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td>{r.approverName ?? '—'}</td>
                  <td>
                    {r.status === 'PENDING' && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCancel(r.id)}>
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {history && history.content.length === 0 && <div className="empty-state">No regularization requests yet.</div>}
        </div>
        {history && (
          <Pagination page={page} totalPages={history.totalPages} totalElements={history.totalElements} onChange={loadHistory} />
        )}
      </div>
    </div>
  )
}

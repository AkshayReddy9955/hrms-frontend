import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { myAttendanceHistory } from '../../api/attendance'
import { cancelOvertime, myOvertimeHistory, submitOvertime } from '../../api/overtime'
import { getErrorMessage } from '../../api/client'
import type { AttendanceResponse, OvertimeCompensationType, OvertimeRequestResponse, Page } from '../../api/types'
import { Alert } from '../../components/Alert'
import { Pagination } from '../../components/Pagination'
import { StatusBadge } from '../../components/StatusBadge'
import { formatDateTime, minutesToHm, todayIso } from '../../utils/format'

const MAX_OVERTIME_HOURS = 8
const MAX_OVERTIME_MINUTES = MAX_OVERTIME_HOURS * 60

// Mirrors OvertimeRequestService.overtimeCeilingMinutes() on the backend
// (same field, same null-fallback, same cap) so the employee sees the real
// per-day limit before they type anything, instead of finding out only
// after a rejected submit. The backend stays the source of truth — this is
// purely a client-side preview of the same computation.
function overtimeCeilingMinutes(record: AttendanceResponse | null): number | null {
  if (!record || !record.clockOut || !record.clockIn) return null
  const rawMinutes =
    record.overtimeMinutes != null
      ? record.overtimeMinutes
      : Math.round((new Date(record.clockOut).getTime() - new Date(record.clockIn).getTime()) / 60000)
  return Math.min(Math.max(rawMinutes, 0), MAX_OVERTIME_MINUTES)
}

export function EssOvertimePage() {
  const [attendanceDate, setAttendanceDate] = useState('')
  const [dayRecord, setDayRecord] = useState<AttendanceResponse | null>(null)
  const [dayLoading, setDayLoading] = useState(false)
  const [dayError, setDayError] = useState<string | null>(null)

  const [requestedHours, setRequestedHours] = useState('')
  const [compensationType, setCompensationType] = useState<OvertimeCompensationType>('PAYOUT')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [page, setPage] = useState(0)
  const [history, setHistory] = useState<Page<OvertimeRequestResponse> | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)

  const loadHistory = useCallback((pageToLoad: number) => {
    myOvertimeHistory(pageToLoad)
      .then((data) => {
        setHistory(data)
        setPage(pageToLoad)
      })
      .catch((err) => setHistoryError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    loadHistory(0)
  }, [loadHistory])

  useEffect(() => {
    if (!attendanceDate) {
      setDayRecord(null)
      setDayError(null)
      return
    }
    setDayLoading(true)
    setDayError(null)
    myAttendanceHistory(attendanceDate, attendanceDate, 0, 1)
      .then((data) => setDayRecord(data.content[0] ?? null))
      .catch((err) => setDayError(getErrorMessage(err)))
      .finally(() => setDayLoading(false))
  }, [attendanceDate])

  const dayCeilingMinutes = overtimeCeilingMinutes(dayRecord)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    const hours = Number(requestedHours)
    if (!attendanceDate || !hours || hours <= 0) {
      setError('Please choose the attendance day and a positive number of hours.')
      return
    }
    const requestedMinutes = Math.round(hours * 60)
    if (dayCeilingMinutes != null && requestedMinutes > dayCeilingMinutes) {
      setError(`This day has ${minutesToHm(dayCeilingMinutes)} of overtime available — you requested ${minutesToHm(requestedMinutes)}.`)
      return
    }
    if (hours > MAX_OVERTIME_HOURS) {
      setError(`Overtime is capped at ${MAX_OVERTIME_HOURS} hours per request.`)
      return
    }
    setSubmitting(true)
    try {
      await submitOvertime({
        attendanceDate,
        requestedMinutes,
        reason: reason || undefined,
        compensationType,
      })
      setSuccess('Overtime request submitted.')
      setReason('')
      setAttendanceDate('')
      setRequestedHours('')
      setDayRecord(null)
      loadHistory(0)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancel(id: number) {
    if (!window.confirm('Cancel this overtime request?')) return
    setError(null)
    try {
      await cancelOvertime(id)
      loadHistory(page)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Overtime</h1>
        <p>Request approval for overtime already worked on a clocked day.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>New request</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="attendanceDate">Attendance day</label>
              <input
                id="attendanceDate"
                type="date"
                max={todayIso()}
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                required
              />
              {!attendanceDate && (
                <p className="hint">Any day you clocked in on, including weekends and other non-working days.</p>
              )}
              {attendanceDate && dayLoading && <p className="hint">Checking that day&apos;s attendance…</p>}
              {attendanceDate && !dayLoading && dayError && (
                <p className="hint">Couldn&apos;t check that day: {dayError}</p>
              )}
              {attendanceDate && !dayLoading && !dayError && !dayRecord && (
                <p className="hint">No attendance record for this day — clock in first before requesting overtime for it.</p>
              )}
              {attendanceDate && !dayLoading && !dayError && dayRecord && !dayRecord.clockOut && (
                <p className="hint">You haven&apos;t clocked out for this day yet.</p>
              )}
              {attendanceDate && !dayLoading && !dayError && dayRecord && dayRecord.clockOut && (
                <p className="hint">
                  {dayCeilingMinutes && dayCeilingMinutes > 0
                    ? `Up to ${minutesToHm(dayCeilingMinutes)} of overtime available for this day.`
                    : 'No overtime available to request for this day.'}
                </p>
              )}
            </div>
            <div className="form-field">
              <label htmlFor="requestedHours">Hours worked</label>
              <input
                id="requestedHours"
                type="number"
                min={0.5}
                max={dayCeilingMinutes != null ? Math.min(MAX_OVERTIME_HOURS, dayCeilingMinutes / 60) : MAX_OVERTIME_HOURS}
                step={0.5}
                value={requestedHours}
                onChange={(e) => setRequestedHours(e.target.value)}
                required
              />
              <p className="hint">
                {dayCeilingMinutes != null
                  ? `Up to ${minutesToHm(dayCeilingMinutes)} for the selected day (overtime actually worked, capped at ${MAX_OVERTIME_HOURS}h).`
                  : `Overtime actually worked on the selected day, capped at ${MAX_OVERTIME_HOURS} hours.`}
              </p>
            </div>
            <div className="form-field">
              <label htmlFor="compensationType">Compensation</label>
              <select
                id="compensationType"
                value={compensationType}
                onChange={(e) => setCompensationType(e.target.value as OvertimeCompensationType)}
              >
                <option value="PAYOUT">Payout</option>
                <option value="LEAVE_CREDIT">Leave credit</option>
              </select>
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
                <th>Hours worked</th>
                <th>Compensation</th>
                <th>Status</th>
                <th>Approver</th>
                <th>Decided</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {history?.content.map((r) => (
                <tr key={r.id}>
                  <td>{r.attendanceDate}</td>
                  <td>{minutesToHm(r.requestedMinutes)}</td>
                  <td>{r.compensationType === 'PAYOUT' ? 'Payout' : 'Leave credit'}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td>{r.approverName ?? '—'}</td>
                  <td>{formatDateTime(r.decidedAt)}</td>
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
          {history && history.content.length === 0 && <div className="empty-state">No overtime requests yet.</div>}
        </div>
        {history && (
          <Pagination page={page} totalPages={history.totalPages} totalElements={history.totalElements} onChange={loadHistory} />
        )}
      </div>
    </div>
  )
}

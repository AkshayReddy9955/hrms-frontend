import { useCallback, useEffect, useState } from 'react'
import {
  clockIn,
  clockOut,
  endBreak,
  myAttendanceHistory,
  myBreaksToday,
  myShift,
  startBreak,
} from '../../api/attendance'
import { getErrorMessage } from '../../api/client'
import type { AttendanceBreakResponse, AttendanceResponse, Page, ShiftAssignmentResponse } from '../../api/types'
import { Alert } from '../../components/Alert'
import { Pagination } from '../../components/Pagination'
import { StatusBadge } from '../../components/StatusBadge'
import { daysAgoIso, formatDateTime, formatTime, minutesToHm, todayIso } from '../../utils/format'

export function EssAttendancePage() {
  const [shift, setShift] = useState<ShiftAssignmentResponse | null>(null)
  const [shiftError, setShiftError] = useState<string | null>(null)
  const [breaks, setBreaks] = useState<AttendanceBreakResponse[]>([])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [from, setFrom] = useState(daysAgoIso(30))
  const [to, setTo] = useState(todayIso())
  const [page, setPage] = useState(0)
  const [history, setHistory] = useState<Page<AttendanceResponse> | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadHistory = useCallback(
    (pageToLoad: number) => {
      setHistoryLoading(true)
      setHistoryError(null)
      myAttendanceHistory(from, to, pageToLoad)
        .then((data) => {
          setHistory(data)
          setPage(pageToLoad)
        })
        .catch((err) => setHistoryError(getErrorMessage(err)))
        .finally(() => setHistoryLoading(false))
    },
    [from, to],
  )

  useEffect(() => {
    myShift()
      .then(setShift)
      .catch((err) => setShiftError(getErrorMessage(err)))
    myBreaksToday()
      .then(setBreaks)
      .catch(() => {
        // No active AttendanceRecord for today yet — not worth surfacing as an error.
      })
    loadHistory(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleClockIn() {
    setBusy(true)
    setError(null)
    setSuccess(null)
    try {
      await clockIn()
      setSuccess('Clocked in.')
      loadHistory(0)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleClockOut() {
    setBusy(true)
    setError(null)
    setSuccess(null)
    try {
      await clockOut()
      setSuccess('Clocked out.')
      loadHistory(0)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleStartBreak() {
    setBusy(true)
    setError(null)
    try {
      const b = await startBreak()
      setBreaks((prev) => [...prev, b])
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleEndBreak() {
    setBusy(true)
    setError(null)
    try {
      const b = await endBreak()
      setBreaks((prev) => prev.map((x) => (x.id === b.id ? b : x)))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function handleFilter() {
    loadHistory(0)
  }

  const openBreak = breaks.find((b) => b.breakEnd === null)

  return (
    <div>
      <div className="page-header">
        <h1>Attendance</h1>
        <p>Clock in/out, manage breaks, and review your own attendance history.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>Today</h2>
        <div className="form-actions">
          <button type="button" className="btn" disabled={busy} onClick={handleClockIn}>
            Clock in
          </button>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleClockOut}>
            Clock out
          </button>
          {openBreak ? (
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleEndBreak}>
              End break
            </button>
          ) : (
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleStartBreak}>
              Start break
            </button>
          )}
        </div>

        {breaks.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <strong style={{ fontSize: 13 }}>Breaks today</strong>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Start</th>
                    <th>End</th>
                  </tr>
                </thead>
                <tbody>
                  {breaks.map((b) => (
                    <tr key={b.id}>
                      <td>{formatTime(b.breakStart)}</td>
                      <td>{formatTime(b.breakEnd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div style={{ marginTop: 14 }}>
          <strong style={{ fontSize: 13 }}>Today&apos;s shift</strong>
          {shiftError ? (
            <p className="hint">{shiftError}</p>
          ) : shift ? (
            <p className="hint">
              {shift.shift.name}: {shift.shift.startTime}&ndash;{shift.shift.endTime} ({shift.shift.type})
            </p>
          ) : (
            <p className="hint">Loading&hellip;</p>
          )}
        </div>
      </div>

      <div className="card">
        <h2>History</h2>
        <div className="section-toolbar">
          <div className="form-grid" style={{ flex: 1 }}>
            <div className="form-field">
              <label htmlFor="from">From</label>
              <input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="to">To</label>
              <input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
          <button type="button" className="btn btn-secondary" onClick={handleFilter} disabled={historyLoading}>
            Apply filter
          </button>
        </div>

        {historyError && <Alert kind="error">{historyError}</Alert>}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Clock in</th>
                <th>Clock out</th>
                <th>Status</th>
                <th>Late</th>
                <th>Early leave</th>
                <th>Overtime</th>
              </tr>
            </thead>
            <tbody>
              {history?.content.map((r) => (
                <tr key={r.id}>
                  <td>{r.date}</td>
                  <td>{formatDateTime(r.clockIn)}</td>
                  <td>{formatDateTime(r.clockOut)}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td>{r.lateArrivalMinutes ? minutesToHm(r.lateArrivalMinutes) : '—'}</td>
                  <td>{r.earlyDepartureMinutes ? minutesToHm(r.earlyDepartureMinutes) : '—'}</td>
                  <td>{r.overtimeMinutes ? minutesToHm(r.overtimeMinutes) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {history && history.content.length === 0 && <div className="empty-state">No records in this range.</div>}
        </div>

        {history && (
          <Pagination
            page={page}
            totalPages={history.totalPages}
            totalElements={history.totalElements}
            onChange={loadHistory}
          />
        )}
      </div>
    </div>
  )
}

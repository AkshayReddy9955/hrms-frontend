import { useState, type FormEvent } from 'react'
import { attendanceExceptions, type ExceptionType } from '../../api/attendance'
import { getErrorMessage } from '../../api/client'
import type { AttendanceResponse, Page } from '../../api/types'
import { Alert } from '../../components/Alert'
import { EsslImportCard } from '../../components/EsslImportCard'
import { Pagination } from '../../components/Pagination'
import { StatusBadge } from '../../components/StatusBadge'
import { daysAgoIso, formatDateTime, minutesToHm, todayIso } from '../../utils/format'

export function AdminAttendancePage() {
  const [from, setFrom] = useState(daysAgoIso(7))
  const [to, setTo] = useState(todayIso())
  const [type, setType] = useState<ExceptionType>('ABSENT')
  const [page, setPage] = useState(0)
  const [results, setResults] = useState<Page<AttendanceResponse> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)


  function search(pageToLoad: number) {
    setLoading(true)
    setError(null)
    attendanceExceptions(from, to, type, pageToLoad)
      .then((data) => {
        setResults(data)
        setPage(pageToLoad)
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false))
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault()
    search(0)
  }

  return (
    <div>
      <div className="page-header">
        <h1>Attendance Exceptions</h1>
        <p>Drill into late arrivals, absences, and half-days across the company.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <EsslImportCard />

      <div className="card">
        <h2>Exception drill-down</h2>
        <form onSubmit={handleSearch} className="form-grid">
          <div className="form-field">
            <label htmlFor="from">From</label>
            <input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="to">To</label>
            <input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="type">Type</label>
            <select id="type" value={type} onChange={(e) => setType(e.target.value as ExceptionType)}>
              <option value="LATE">Late arrival</option>
              <option value="ABSENT">Absent</option>
              <option value="HALF_DAY">Half day</option>
            </select>
          </div>
          <div className="form-field" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn" disabled={loading}>
              {loading ? 'Searching…' : 'Search'}
            </button>
          </div>
        </form>

        <div className="table-wrap" style={{ marginTop: 14 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Date</th>
                <th>Clock in</th>
                <th>Clock out</th>
                <th>Status</th>
                <th>Late</th>
              </tr>
            </thead>
            <tbody>
              {results?.content.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.employee.name} ({r.employee.employeeCode})
                  </td>
                  <td>{r.date}</td>
                  <td>{formatDateTime(r.clockIn)}</td>
                  <td>{formatDateTime(r.clockOut)}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td>{r.lateArrivalMinutes ? minutesToHm(r.lateArrivalMinutes) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {results && results.content.length === 0 && <div className="empty-state">No matches for this range.</div>}
        </div>

        {results && (
          <Pagination page={page} totalPages={results.totalPages} totalElements={results.totalElements} onChange={search} />
        )}
      </div>
    </div>
  )
}

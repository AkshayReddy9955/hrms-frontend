import { useState, type FormEvent } from 'react'
import { importEsslAttendance, type EsslImportResult } from '../api/attendance'
import { getErrorMessage } from '../api/client'
import { daysAgoIso } from '../utils/format'
import { Alert } from './Alert'

/**
 * Admin upload of the daily eSSL attendance report. The server matches rows
 * to employees by employee code and updates each day's clock-in/clock-out
 * (see EsslAttendanceImportService for the rules).
 */
export function EsslImportCard({ onImported }: { onImported?: () => void }) {
  const [date, setDate] = useState(daysAgoIso(1))
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<EsslImportResult | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!file) {
      setError('Choose the eSSL report file first.')
      return
    }
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const r = await importEsslAttendance(file, date || undefined)
      setResult(r)
      onImported?.()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <h2>Import eSSL attendance</h2>
      <p className="hint">
        Upload the daily attendance report downloaded from eSSL (.csv, .xlsx or .xls). Employees are matched by employee
        code; clock-in and clock-out for the day are updated and late/overtime recalculated. Days already on approved
        leave, WFH or an approved regularization are left alone, and uploading the same file again is safe.
      </p>
      {error && <Alert kind="error">{error}</Alert>}
      <form onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="esslDate">Attendance date</label>
            <input id="esslDate" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="esslFile">eSSL report</label>
            <input
              id="esslFile"
              type="file"
              accept=".csv,.xlsx,.xls,text/csv"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
        </div>
        <div className="form-actions">
          <button type="submit" className="btn" disabled={busy || !file}>
            {busy ? 'Importing…' : 'Import attendance'}
          </button>
        </div>
      </form>

      {result && (
        <div style={{ marginTop: 16 }}>
          <Alert kind={result.failed > 0 ? 'info' : 'success'}>
            {result.fileName}: {result.created} added, {result.updated} updated, {result.skipped} skipped,{' '}
            {result.failed} failed (of {result.totalRows} rows).
          </Alert>
          {result.issues.length > 0 && (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Employee code</th>
                    <th>Result</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {result.issues.map((i, idx) => (
                    <tr key={`${i.row}-${idx}`}>
                      <td>{i.row}</td>
                      <td>{i.employeeCode}</td>
                      <td>{i.kind === 'UNMATCHED' ? 'Not found' : i.kind === 'SKIPPED' ? 'Skipped' : 'Error'}</td>
                      <td style={{ whiteSpace: 'normal' }}>{i.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {result.issuesTruncated && <p className="hint">Only the first {result.issues.length} issues are shown.</p>}
        </div>
      )}
    </div>
  )
}

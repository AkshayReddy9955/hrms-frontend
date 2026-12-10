import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { assignShift, listShifts, reassignShift, shiftAssignmentHistory } from '../../api/shifts'
import { searchEmployeeOptions, type EmployeeOption } from '../../api/employees'
import { getErrorMessage } from '../../api/client'
import type { ShiftAssignmentResponse, ShiftResponse } from '../../api/types'
import { Alert } from '../../components/Alert'
import { SearchSelect, type SearchSelectOption } from '../../components/SearchSelect'
import { todayIso } from '../../utils/format'

function toEmployeeOption(e: EmployeeOption): SearchSelectOption {
  return {
    value: String(e.id),
    label: `${e.name} (${e.employeeCode})`,
    sublabel: e.department ?? undefined,
  }
}

export function AdminShiftAssignmentsPage() {
  const [shifts, setShifts] = useState<ShiftResponse[]>([])
  const [employeesError, setEmployeesError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [assignEmployeeId, setAssignEmployeeId] = useState('')
  const [assignShiftId, setAssignShiftId] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState(todayIso())
  const [effectiveTo, setEffectiveTo] = useState('')
  const [assigning, setAssigning] = useState(false)

  const [reassignShiftId, setReassignShiftId] = useState('')
  const [reassignFrom, setReassignFrom] = useState(todayIso())
  const [reassigning, setReassigning] = useState(false)

  const [lookupEmployeeId, setLookupEmployeeId] = useState('')
  const [history, setHistory] = useState<ShiftAssignmentResponse[] | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)

  useEffect(() => {
    listShifts()
      .then(setShifts)
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  // Server-side typeahead (see SearchSelect's loadOptions doc comment) —
  // no seed needed on either picker below: assignEmployeeId and
  // lookupEmployeeId only ever get set by picking an option out of their
  // own dropdown.
  const loadEmployeeOptions = useCallback((query: string) => {
    return searchEmployeeOptions(query)
      .then((opts) => {
        setEmployeesError(null)
        return opts.map(toEmployeeOption)
      })
      .catch((err) => {
        setEmployeesError(getErrorMessage(err))
        return []
      })
  }, [])

  const shiftOptionLabel = (s: ShiftResponse) => `${s.name} (${s.startTime}–${s.endTime})`

  async function handleAssign(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!assignEmployeeId || !assignShiftId) {
      setError('Please choose both an employee and a shift.')
      return
    }
    setAssigning(true)
    try {
      await assignShift({
        employeeId: Number(assignEmployeeId),
        shiftId: Number(assignShiftId),
        effectiveFrom,
        effectiveTo: effectiveTo || undefined,
      })
      setSuccess('Shift assigned.')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setAssigning(false)
    }
  }

  async function handleReassign(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!lookupEmployeeId || !reassignShiftId) {
      setError('Please choose an employee (via lookup below) and a new shift.')
      return
    }
    setReassigning(true)
    try {
      await reassignShift(Number(lookupEmployeeId), { shiftId: Number(reassignShiftId), effectiveFrom: reassignFrom })
      setSuccess('Employee reassigned to the new shift.')
      loadHistory(lookupEmployeeId)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setReassigning(false)
    }
  }

  function loadHistory(employeeId: string) {
    if (!employeeId) return
    setHistoryError(null)
    shiftAssignmentHistory(Number(employeeId))
      .then(setHistory)
      .catch((err) => setHistoryError(getErrorMessage(err)))
  }

  return (
    <div>
      <div className="page-header">
        <h1>Shift Assignments</h1>
        <p>Roster employees onto shifts, and view or change an employee&apos;s assignment history.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}
      {employeesError && <Alert kind="error">Could not search employees: {employeesError}</Alert>}

      <div className="card">
        <h2>Assign a shift</h2>
        <form onSubmit={handleAssign} className="form-grid">
          <div className="form-field">
            <label htmlFor="assignEmployeeId">Employee</label>
            <SearchSelect
              id="assignEmployeeId"
              options={[]}
              loadOptions={loadEmployeeOptions}
              value={assignEmployeeId}
              onChange={setAssignEmployeeId}
              placeholder="Search by name or code…"
            />
          </div>
          <div className="form-field">
            <label htmlFor="assignShiftId">Shift</label>
            <select id="assignShiftId" value={assignShiftId} onChange={(e) => setAssignShiftId(e.target.value)} required>
              <option value="">Select&hellip;</option>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {shiftOptionLabel(s)}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="effectiveFrom">Effective from</label>
            <input id="effectiveFrom" type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="effectiveTo">Effective to (optional)</label>
            <input id="effectiveTo" type="date" value={effectiveTo} onChange={(e) => setEffectiveTo(e.target.value)} />
          </div>
          <div className="form-field" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn" disabled={assigning}>
              {assigning ? 'Assigning…' : 'Assign'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>Employee assignment history</h2>
        <div className="form-actions">
          <div style={{ flex: 1, maxWidth: 340 }}>
            <SearchSelect
              options={[]}
              loadOptions={loadEmployeeOptions}
              value={lookupEmployeeId}
              onChange={(v) => {
                setLookupEmployeeId(v)
                loadHistory(v)
              }}
              placeholder="Search by name or code…"
            />
          </div>
        </div>
        {historyError && <Alert kind="error">{historyError}</Alert>}

        {history && (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Shift</th>
                  <th>Effective from</th>
                  <th>Effective to</th>
                </tr>
              </thead>
              <tbody>
                {history.map((a) => (
                  <tr key={a.id}>
                    <td>{a.shift.name}</td>
                    <td>{a.effectiveFrom}</td>
                    <td>{a.effectiveTo ?? 'Current'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {history.length === 0 && <div className="empty-state">No assignment history for this employee.</div>}
          </div>
        )}

        <h3 style={{ marginTop: 20, fontSize: 13 }}>Move to a different shift</h3>
        <form onSubmit={handleReassign} className="form-grid">
          <div className="form-field">
            <label htmlFor="reassignShiftId">New shift</label>
            <select id="reassignShiftId" value={reassignShiftId} onChange={(e) => setReassignShiftId(e.target.value)} required>
              <option value="">Select&hellip;</option>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {shiftOptionLabel(s)}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="reassignFrom">Effective from</label>
            <input id="reassignFrom" type="date" value={reassignFrom} onChange={(e) => setReassignFrom(e.target.value)} required />
          </div>
          <div className="form-field" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-secondary" disabled={reassigning || !lookupEmployeeId}>
              {reassigning ? 'Reassigning…' : 'Reassign'}
            </button>
          </div>
        </form>
        <p className="hint">Reassigns whichever employee is selected in the lookup field above.</p>
      </div>
    </div>
  )
}

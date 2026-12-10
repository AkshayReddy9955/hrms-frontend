import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { listLeaveTypesAdmin, setLeaveBalance } from '../../api/leave'
import { searchEmployeeOptions, type EmployeeOption } from '../../api/employees'
import { getErrorMessage } from '../../api/client'
import type { LeaveBalanceResponse, LeaveTypeResponse } from '../../api/types'
import { Alert } from '../../components/Alert'
import { SearchSelect, type SearchSelectOption } from '../../components/SearchSelect'

function toEmployeeOption(e: EmployeeOption): SearchSelectOption {
  return {
    value: String(e.id),
    label: `${e.name} (${e.employeeCode})`,
    sublabel: e.department ?? undefined,
  }
}

export function AdminLeaveBalancesPage() {
  const [employeeId, setEmployeeId] = useState('')
  const [leaveTypeId, setLeaveTypeId] = useState('')
  const [year, setYear] = useState(new Date().getFullYear())
  const [allocated, setAllocated] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<LeaveBalanceResponse | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [employeesError, setEmployeesError] = useState<string | null>(null)
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeResponse[]>([])
  const [leaveTypesError, setLeaveTypesError] = useState<string | null>(null)

  useEffect(() => {
    listLeaveTypesAdmin()
      .then(setLeaveTypes)
      .catch((err) => setLeaveTypesError(getErrorMessage(err)))
  }, [])

  // Server-side typeahead (see SearchSelect's loadOptions doc comment) —
  // no seed needed below since employeeId only ever gets set by picking an
  // option out of this dropdown itself.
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

  const leaveTypeOptions: SearchSelectOption[] = leaveTypes.map((t) => ({
    value: String(t.id),
    label: t.name,
    sublabel: t.paid ? undefined : 'unpaid',
  }))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setResult(null)
    if (!employeeId || !leaveTypeId) {
      setError('Please choose both an employee and a leave type.')
      return
    }
    setSubmitting(true)
    try {
      const balance = await setLeaveBalance({
        employeeId: Number(employeeId),
        leaveTypeId: Number(leaveTypeId),
        year,
        allocated: Number(allocated),
      })
      setResult(balance)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Leave Balances</h1>
        <p>
          Manually correct a leave balance, or seed next year&apos;s allocation ahead of the calendar rollover. Every
          other balance change (apply / approve / cancel) flows through the normal leave workflow &mdash; use this only
          for the cases that don&apos;t cover.
        </p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {employeesError && <Alert kind="error">Could not search employees: {employeesError}</Alert>}
      {leaveTypesError && <Alert kind="error">Could not load leave types: {leaveTypesError}</Alert>}
      {result && (
        <Alert kind="success">
          {result.leaveType} balance for {result.year} set: allocated {result.allocated}, used {result.used}, remaining{' '}
          {result.remaining}, carried forward {result.carriedForward}.
        </Alert>
      )}

      <div className="card">
        <h2>Set balance</h2>
        <form onSubmit={handleSubmit} className="form-grid">
          <div className="form-field">
            <label htmlFor="employeeId">Employee</label>
            <SearchSelect
              id="employeeId"
              options={[]}
              loadOptions={loadEmployeeOptions}
              value={employeeId}
              onChange={setEmployeeId}
              placeholder="Search by name or code…"
            />
          </div>
          <div className="form-field">
            <label htmlFor="leaveTypeId">Leave type</label>
            <SearchSelect
              id="leaveTypeId"
              options={leaveTypeOptions}
              value={leaveTypeId}
              onChange={setLeaveTypeId}
              placeholder="Search leave types…"
            />
          </div>
          <div className="form-field">
            <label htmlFor="year">Year</label>
            <input id="year" type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} required />
          </div>
          <div className="form-field">
            <label htmlFor="allocated">Allocated days</label>
            <input id="allocated" type="number" min={0} step="0.5" value={allocated} onChange={(e) => setAllocated(e.target.value)} required />
          </div>
          <div className="form-field" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Saving…' : 'Set balance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

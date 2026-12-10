import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { applyLeave, cancelLeave, leaveManagerOptions, leaveTeamLeadOptions, listLeaveTypesEss, myLeaveBalance, myLeaveHistory } from '../../api/leave'
import { getErrorMessage } from '../../api/client'
import type { ApproverOption, DayPart, LeaveBalanceResponse, LeaveRequestResponse, LeaveTypeResponse, Page } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { Alert } from '../../components/Alert'
import { LeaveRequestDetails } from '../../components/LeaveRequestDetails'
import { Modal } from '../../components/Modal'
import { Pagination } from '../../components/Pagination'
import { SearchSelect, type SearchSelectOption } from '../../components/SearchSelect'
import { StatusBadge } from '../../components/StatusBadge'
import { todayIso } from '../../utils/format'

export function EssLeavePage() {
  const { me } = useAuth()

  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeResponse[]>([])
  const [leaveTypesError, setLeaveTypesError] = useState<string | null>(null)

  const [teamLeadOptions, setTeamLeadOptions] = useState<ApproverOption[]>([])
  const [teamLeadOptionsError, setTeamLeadOptionsError] = useState<string | null>(null)
  const [managerOptions, setManagerOptions] = useState<ApproverOption[]>([])
  const [managerOptionsError, setManagerOptionsError] = useState<string | null>(null)

  const [leaveTypeId, setLeaveTypeId] = useState('')
  const [startDate, setStartDate] = useState(todayIso())
  const [endDate, setEndDate] = useState(todayIso())
  const [dayPart, setDayPart] = useState<DayPart>('FULL_DAY')
  const [reason, setReason] = useState('')
  // Pre-filled from the employee's own profile (teamLeadId/managerId, if
  // set), but editable -- the dropdowns' final value is what actually
  // decides who this specific request is routed to, independent of the
  // profile default. See LeaveService.routingOwnerFor()'s own doc comment.
  const [teamLeadId, setTeamLeadId] = useState('')
  const [managerId, setManagerId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [balances, setBalances] = useState<Page<LeaveBalanceResponse> | null>(null)
  const [balanceError, setBalanceError] = useState<string | null>(null)

  const [page, setPage] = useState(0)
  const [history, setHistory] = useState<Page<LeaveRequestResponse> | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)

  const [selectedRequest, setSelectedRequest] = useState<LeaveRequestResponse | null>(null)

  const loadHistory = useCallback((pageToLoad: number) => {
    myLeaveHistory(pageToLoad)
      .then((data) => {
        setHistory(data)
        setPage(pageToLoad)
      })
      .catch((err) => setHistoryError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    listLeaveTypesEss()
      .then(setLeaveTypes)
      .catch((err) => setLeaveTypesError(getErrorMessage(err)))
    leaveTeamLeadOptions()
      .then(setTeamLeadOptions)
      .catch((err) => setTeamLeadOptionsError(getErrorMessage(err)))
    leaveManagerOptions()
      .then(setManagerOptions)
      .catch((err) => setManagerOptionsError(getErrorMessage(err)))
    myLeaveBalance()
      .then(setBalances)
      .catch((err) => setBalanceError(getErrorMessage(err)))
    loadHistory(0)
  }, [loadHistory])

  // Pre-fill once we know both who the employee is (me) and who's actually
  // pickable (teamLeadOptions/managerOptions) -- only sets the field if the
  // employee hasn't already touched it themselves.
  useEffect(() => {
    if (me?.teamLeadId && !teamLeadId && teamLeadOptions.some((o) => o.id === me.teamLeadId)) {
      setTeamLeadId(String(me.teamLeadId))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, teamLeadOptions])

  useEffect(() => {
    if (me?.managerId && !managerId && managerOptions.some((o) => o.id === me.managerId)) {
      setManagerId(String(me.managerId))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, managerOptions])

  const teamLeadSelectOptions: SearchSelectOption[] = teamLeadOptions.map((o) => ({
    value: String(o.id),
    label: o.name,
    sublabel: o.employeeCode,
  }))

  const managerSelectOptions: SearchSelectOption[] = managerOptions.map((o) => ({
    value: String(o.id),
    label: o.name,
    sublabel: o.employeeCode,
  }))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!leaveTypeId) {
      setError('Please choose a leave type.')
      return
    }
    if (endDate < startDate) {
      setError('End date cannot be before start date.')
      return
    }
    if (!teamLeadId) {
      setError('Please choose a team lead for this request.')
      return
    }
    if (!managerId) {
      setError('Please choose a manager for this request.')
      return
    }
    setSubmitting(true)
    try {
      await applyLeave({
        leaveTypeId: Number(leaveTypeId),
        startDate,
        endDate,
        reason: reason || undefined,
        dayPart,
        teamLeadId: Number(teamLeadId),
        managerId: Number(managerId),
      })
      setSuccess('Leave request submitted.')
      setReason('')
      loadHistory(0)
      myLeaveBalance().then(setBalances).catch(() => {})
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancel(id: number) {
    if (!window.confirm('Cancel this leave request?')) return
    setError(null)
    try {
      await cancelLeave(id)
      loadHistory(page)
      myLeaveBalance().then(setBalances).catch(() => {})
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Leave</h1>
        <p>Apply for leave, track your balance, and review past requests.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}
      {leaveTypesError && <Alert kind="error">Could not load leave types: {leaveTypesError}</Alert>}

      <div className="card">
        <h2>Apply for leave</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="leaveType">Leave type</label>
              <select id="leaveType" value={leaveTypeId} onChange={(e) => setLeaveTypeId(e.target.value)} required>
                <option value="">Select&hellip;</option>
                {leaveTypes.map((lt) => (
                  <option key={lt.id} value={lt.id}>
                    {lt.name} {lt.paid ? '' : '(unpaid)'}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="startDate">Start date</label>
              <input id="startDate" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="endDate">End date</label>
              <input id="endDate" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="dayPart">Day part</label>
              <select id="dayPart" value={dayPart} onChange={(e) => setDayPart(e.target.value as DayPart)}>
                <option value="FULL_DAY">Full day</option>
                <option value="FIRST_HALF">First half</option>
                <option value="SECOND_HALF">Second half</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="teamLeadId">Team lead</label>
              <SearchSelect
                id="teamLeadId"
                options={teamLeadSelectOptions}
                value={teamLeadId}
                onChange={setTeamLeadId}
                placeholder="Search team leads…"
                emptyMessage={teamLeadOptions.length === 0 ? 'No team leads available' : undefined}
              />
              {teamLeadOptionsError && <p className="hint">Couldn&apos;t load team leads: {teamLeadOptionsError}</p>}
            </div>
            <div className="form-field">
              <label htmlFor="managerId">Manager</label>
              <SearchSelect
                id="managerId"
                options={managerSelectOptions}
                value={managerId}
                onChange={setManagerId}
                placeholder="Search managers…"
                emptyMessage={managerOptions.length === 0 ? 'No managers available' : undefined}
              />
              {managerOptionsError && <p className="hint">Couldn&apos;t load managers: {managerOptionsError}</p>}
            </div>
          </div>
          <div className="form-field" style={{ marginTop: 12 }}>
            <label htmlFor="reason">Reason</label>
            <textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit request'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>Balance</h2>
        {balanceError && <Alert kind="error">{balanceError}</Alert>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Leave type</th>
                <th>Year</th>
                <th>Allocated</th>
                <th>Used</th>
                <th>Remaining</th>
                <th>Carried forward</th>
              </tr>
            </thead>
            <tbody>
              {balances?.content.map((b) => (
                <tr key={`${b.leaveType}-${b.year}`}>
                  <td>{b.leaveType}</td>
                  <td>{b.year}</td>
                  <td>{b.allocated}</td>
                  <td>{b.used}</td>
                  <td>{b.remaining}</td>
                  <td>{b.carriedForward}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {balances && balances.content.length === 0 && <div className="empty-state">No balances found for this year.</div>}
        </div>
      </div>

      <div className="card">
        <h2>History</h2>
        {historyError && <Alert kind="error">{historyError}</Alert>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Leave type</th>
                <th>Start</th>
                <th>End</th>
                <th>Day part</th>
                <th>Days</th>
                <th>Status</th>
                <th>Approver</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {history?.content.map((r) => (
                <tr key={r.id}>
                  <td>{r.leaveType}</td>
                  <td>{r.startDate}</td>
                  <td>{r.endDate}</td>
                  <td>{r.dayPart.replaceAll('_', ' ')}</td>
                  <td>{r.days}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td>{r.approverName ?? '—'}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedRequest(r)}>
                      View
                    </button>
                    {r.status === 'PENDING' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginLeft: 6 }}
                        onClick={() => handleCancel(r.id)}
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {history && history.content.length === 0 && <div className="empty-state">No leave requests yet.</div>}
        </div>
        {history && (
          <Pagination page={page} totalPages={history.totalPages} totalElements={history.totalElements} onChange={loadHistory} />
        )}
      </div>

      <Modal open={selectedRequest !== null} onClose={() => setSelectedRequest(null)} title="Leave request details">
        {selectedRequest && <LeaveRequestDetails request={selectedRequest} />}
      </Modal>
    </div>
  )
}

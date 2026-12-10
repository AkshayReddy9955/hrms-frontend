import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  approvalDelegationsDelegatedToMe,
  cancelApprovalDelegation,
  createApprovalDelegation,
  myApprovalDelegations,
  myTeam,
} from '../../api/mss'
import { getErrorMessage } from '../../api/client'
import type { ApprovalDelegationResponse, EmployeeResponse } from '../../api/types'
import { Alert } from '../../components/Alert'
import { formatDate, todayIso } from '../../utils/format'

// Lets a manager hand their own approval authority to a direct report for a
// date range -- e.g. before going on leave, so their team's timesheet/leave/
// etc. approvals keep moving instead of piling up until they're back. See
// ApprovalDelegation's own class doc on the backend for the full mechanics;
// this page only ever manages the CURRENT employee's own delegations (both
// directions -- handed out, and received), never anyone else's.
//
// The delegate picker is deliberately scoped to the manager's own direct
// reports (myTeam(), the same mss.access-gated roster every other MSS page
// already uses) rather than a company-wide employee search -- the broader
// /api/admin/employees search is admin.access-gated and not reachable by a
// plain MANAGER, and "delegate to someone on my own team" is the scenario
// this feature exists for.
export function MssApprovalDelegationsPage() {
  const [team, setTeam] = useState<EmployeeResponse[]>([])
  const [teamError, setTeamError] = useState<string | null>(null)

  const [delegateId, setDelegateId] = useState('')
  const [startDate, setStartDate] = useState(todayIso())
  const [endDate, setEndDate] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [given, setGiven] = useState<ApprovalDelegationResponse[]>([])
  const [received, setReceived] = useState<ApprovalDelegationResponse[]>([])
  const [listError, setListError] = useState<string | null>(null)

  const loadLists = useCallback(() => {
    setListError(null)
    Promise.all([myApprovalDelegations(), approvalDelegationsDelegatedToMe()])
      .then(([mine, toMe]) => {
        setGiven(mine)
        setReceived(toMe)
      })
      .catch((err) => setListError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    loadLists()
    myTeam()
      .then((page) => setTeam(page.content))
      .catch((err) => setTeamError(getErrorMessage(err)))
  }, [loadLists])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!delegateId) {
      setError('Please choose who to delegate to.')
      return
    }
    setError(null)
    setSuccess(null)
    setSubmitting(true)
    try {
      await createApprovalDelegation({
        delegateId: Number(delegateId),
        startDate,
        endDate: endDate || undefined,
        reason: reason || undefined,
      })
      setSuccess('Delegation created.')
      setDelegateId('')
      setEndDate('')
      setReason('')
      loadLists()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancel(id: number) {
    if (!window.confirm('Cancel this delegation?')) return
    setError(null)
    try {
      await cancelApprovalDelegation(id)
      loadLists()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  function statusLabel(d: ApprovalDelegationResponse): string {
    if (d.revoked) return 'Cancelled'
    if (d.active) return 'Active'
    return todayIso() < d.startDate ? 'Upcoming' : 'Ended'
  }

  return (
    <div>
      <div className="page-header">
        <h1>Approval Delegation</h1>
        <p>Hand off your approval authority to someone on your team for a date range, e.g. while you&apos;re on leave.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>New delegation</h2>
        {teamError && <Alert kind="error">Could not load your team: {teamError}</Alert>}
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="delegateId">Delegate to</label>
              <select id="delegateId" value={delegateId} onChange={(e) => setDelegateId(e.target.value)} required>
                <option value="">Select a team member…</option>
                {team.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.employeeCode})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="startDate">Start date</label>
              <input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="endDate">End date (optional — leave blank for open-ended)</label>
              <input id="endDate" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <div className="form-field" style={{ marginTop: 12 }}>
            <label htmlFor="reason">Reason (optional)</label>
            <textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Saving…' : 'Create delegation'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>Delegations you&apos;ve given</h2>
        {listError && <Alert kind="error">{listError}</Alert>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Delegate</th>
                <th>Start</th>
                <th>End</th>
                <th>Reason</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {given.map((d) => (
                <tr key={d.id}>
                  <td>
                    {d.delegate.name} ({d.delegate.employeeCode})
                  </td>
                  <td>{formatDate(d.startDate)}</td>
                  <td>{d.endDate ? formatDate(d.endDate) : 'Open-ended'}</td>
                  <td>{d.reason ?? '—'}</td>
                  <td>{statusLabel(d)}</td>
                  <td>
                    {!d.revoked && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCancel(d.id)}>
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {given.length === 0 && <div className="empty-state">You haven&apos;t delegated your approval authority to anyone.</div>}
        </div>
      </div>

      <div className="card">
        <h2>Delegated to you</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>From</th>
                <th>Start</th>
                <th>End</th>
                <th>Reason</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {received.map((d) => (
                <tr key={d.id}>
                  <td>
                    {d.delegator.name} ({d.delegator.employeeCode})
                  </td>
                  <td>{formatDate(d.startDate)}</td>
                  <td>{d.endDate ? formatDate(d.endDate) : 'Open-ended'}</td>
                  <td>{d.reason ?? '—'}</td>
                  <td>{statusLabel(d)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {received.length === 0 && <div className="empty-state">Nobody has delegated their approval authority to you.</div>}
        </div>
      </div>
    </div>
  )
}

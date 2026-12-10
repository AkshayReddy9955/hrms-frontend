import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { clockIn, clockOut, myAttendanceHistory } from '../api/attendance'
import { getErrorMessage } from '../api/client'
import { listHolidaysEss } from '../api/holidays'
import { myLeaveBalance } from '../api/leave'
import type { AttendanceResponse, HolidayResponse, LeaveBalanceResponse } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { canSeeMss, visibleMssPaths } from '../auth/roleAccess'
import { Alert } from '../components/Alert'
import { CelebrationsCard } from '../components/CelebrationsCard'
import { StatusBadge } from '../components/StatusBadge'
import { usePendingApprovalCounts } from '../hooks/usePendingApprovalCounts'
import { formatDateTime, todayIso } from '../utils/format'

const APPROVAL_LINKS: { to: string; label: string; countKey: 'leave' | 'wfh' | 'regularizations' | 'overtime' | 'timesheet' }[] = [
  { to: '/mss/leave', label: 'Leave requests', countKey: 'leave' },
  { to: '/mss/wfh', label: 'Work from home requests', countKey: 'wfh' },
  { to: '/mss/regularizations', label: 'Regularization requests', countKey: 'regularizations' },
  { to: '/mss/overtime', label: 'Overtime requests', countKey: 'overtime' },
  { to: '/mss/timesheet', label: 'Timesheet entries', countKey: 'timesheet' },
]

export function HomePage() {
  const { me } = useAuth()
  const roles = me?.roles ?? []
  const showMss = canSeeMss(roles)
  const allowedMssPaths = visibleMssPaths(roles)
  const approvalLinks = APPROVAL_LINKS.filter((link) => allowedMssPaths.has(link.to))

  const [today, setToday] = useState<AttendanceResponse | null>(null)
  const [todayError, setTodayError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const [balances, setBalances] = useState<LeaveBalanceResponse[] | null>(null)
  const [balanceError, setBalanceError] = useState<string | null>(null)

  const [holidays, setHolidays] = useState<HolidayResponse[] | null>(null)
  const [holidaysError, setHolidaysError] = useState<string | null>(null)

  const { counts: approvalCounts, refresh: refreshApprovalCounts } = usePendingApprovalCounts(showMss)

  const loadToday = useCallback(() => {
    const iso = todayIso()
    myAttendanceHistory(iso, iso, 0, 1)
      .then((page) => setToday(page.content[0] ?? null))
      .catch((err) => setTodayError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    loadToday()
    myLeaveBalance()
      .then((page) => setBalances(page.content))
      .catch((err) => setBalanceError(getErrorMessage(err)))
    listHolidaysEss()
      .then((all) => {
        const todayStr = todayIso()
        const upcoming = all.filter((h) => h.date >= todayStr).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5)
        setHolidays(upcoming)
      })
      .catch((err) => setHolidaysError(getErrorMessage(err)))
  }, [loadToday])

  async function handleClockIn() {
    setBusy(true)
    setActionError(null)
    try {
      await clockIn()
      loadToday()
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleClockOut() {
    setBusy(true)
    setActionError(null)
    try {
      await clockOut()
      loadToday()
    } catch (err) {
      setActionError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const totalPending = approvalLinks.reduce((sum, link) => sum + approvalCounts[link.countKey], 0)

  return (
    <div>
      <div className="page-header">
        <h1>Welcome{me ? `, ${me.name.split(' ')[0]}` : ''}</h1>
        <p>A quick look at today, your leave balance, and what needs your attention.</p>
      </div>

      {actionError && <Alert kind="error">{actionError}</Alert>}

      <div className="dashboard-grid">
        <div className="card">
          <h2>Today</h2>
          {todayError && <Alert kind="error">{todayError}</Alert>}
          {today ? (
            <>
              <p className="hint">
                <StatusBadge status={today.status} /> &middot; in {formatDateTime(today.clockIn)} &middot; out{' '}
                {formatDateTime(today.clockOut)}
              </p>
            </>
          ) : (
            <p className="hint">You haven&apos;t clocked in yet today.</p>
          )}
          <div className="form-actions">
            <button type="button" className="btn" disabled={busy} onClick={handleClockIn}>
              Clock in
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleClockOut}>
              Clock out
            </button>
          </div>
          <p className="hint" style={{ marginTop: 10 }}>
            <Link to="/ess/attendance">Breaks, shift details, and full history &rarr;</Link>
          </p>
        </div>

        <div className="card">
          <h2>Leave balance</h2>
          {balanceError && <Alert kind="error">{balanceError}</Alert>}
          {balances && balances.length > 0 ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Leave type</th>
                    <th>Remaining</th>
                  </tr>
                </thead>
                <tbody>
                  {balances.map((b) => (
                    <tr key={`${b.leaveType}-${b.year}`}>
                      <td>{b.leaveType}</td>
                      <td>
                        {b.remaining} / {b.allocated}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            balances && <div className="empty-state">No balances found for this year.</div>
          )}
          <p className="hint" style={{ marginTop: 10 }}>
            <Link to="/ess/leave">Apply for leave &rarr;</Link>
          </p>
        </div>

        <div className="card">
          <h2>Upcoming holidays</h2>
          {holidaysError && <Alert kind="error">{holidaysError}</Alert>}
          {holidays && holidays.length > 0 ? (
            <ul className="upcoming-list">
              {holidays.map((h) => (
                <li key={h.id}>
                  <strong>{h.date}</strong> &middot; {h.name}
                </li>
              ))}
            </ul>
          ) : (
            holidays && <div className="empty-state">No upcoming holidays on the calendar.</div>
          )}
        </div>

        <CelebrationsCard />

        {showMss && (
          <div className="card">
            <h2>Pending your approval{totalPending > 0 ? ` (${totalPending})` : ''}</h2>
            <ul className="upcoming-list">
              {approvalLinks.map((link) => (
                <li key={link.to}>
                  <Link to={link.to}>{link.label}</Link>
                  {approvalCounts[link.countKey] > 0 && <span className="nav-badge">{approvalCounts[link.countKey]}</span>}
                </li>
              ))}
            </ul>
            <p className="hint" style={{ marginTop: 10 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={refreshApprovalCounts}>
                Refresh counts
              </button>
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

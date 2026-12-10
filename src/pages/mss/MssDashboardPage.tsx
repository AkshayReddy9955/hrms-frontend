import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  pendingLeaveForTeam,
  pendingOvertimeForTeam,
  pendingRegularizationsForTeam,
  pendingTimesheetsForTeam,
  pendingWfhForTeam,
  teamDashboardTrends,
} from '../../api/mss'
import { getErrorMessage } from '../../api/client'
import { clearDataAsOf } from '../../api/dataFreshness'
import type { TeamDashboardTrends } from '../../api/types'
import { Alert } from '../../components/Alert'
import { DashboardFreshness } from '../../components/DashboardFreshness'
import { WeeklyBarChart, WeeklyLineChart } from '../../components/charts/WeeklyCharts'
import { AttendanceTodayCard, PunctualityCard, TeamTimeOffCard, TimesheetWeekCard, type LiveSource } from '../../components/AdminDashboardCards'
import {
  refreshTeamDashboard,
  teamAttendanceRows,
  teamAttendanceToday,
  teamPunctuality,
  teamPunctualityRows,
  teamTimesheetWeek,
} from '../../api/teamDashboard'

// The same live cards the admin dashboard shows, fed by the manager-scoped
// endpoints, so every number here is about the signed-in manager's own team.
const TEAM_SOURCE: LiveSource = {
  attendanceToday: teamAttendanceToday,
  attendanceRows: teamAttendanceRows,
  punctuality: teamPunctuality,
  punctualityRows: teamPunctualityRows,
  timesheetWeek: teamTimesheetWeek,
}

// Current-backlog snapshot: reuses the exact same "pending for my team"
// endpoints every other MSS approvals page already calls (see api/mss.ts),
// just reading each Page response's own totalElements with size=1 rather
// than re-deriving the same counts a second way on the backend — see
// MssDashboardController's own doc comment for why this stays
// frontend-only. Order matches the MSS_NAV attendance-approvals group in
// Layout.tsx (Leave, WFH, Regularization, Overtime) plus Timesheet.
interface BacklogSnapshot {
  timesheet: number
  leave: number
  wfh: number
  regularizations: number
  overtime: number
}

function weekLabel(iso: string): string {
  const d = new Date(iso + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

const seriesColor = (n: 1 | 2 | 3) => `var(--chart-series-${n})`

export function MssDashboardPage() {
  // Refresh = tell the server to drop this manager's cached cards, then remount so every card reloads.
  const [reloadKey, setReloadKey] = useState(0)
  const refresh = async () => {
    await refreshTeamDashboard()
    clearDataAsOf()
    setReloadKey((k) => k + 1)
  }
  return <MssDashboardBody key={reloadKey} onRefresh={refresh} />
}

function MssDashboardBody({ onRefresh }: { onRefresh: () => Promise<void> }) {
  const [trends, setTrends] = useState<TeamDashboardTrends | null>(null)
  const [snapshot, setSnapshot] = useState<BacklogSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      teamDashboardTrends(12),
      pendingTimesheetsForTeam(0, 1),
      pendingLeaveForTeam(0, 1),
      pendingWfhForTeam(0, 1),
      pendingRegularizationsForTeam(0, 1),
      pendingOvertimeForTeam(0, 1),
    ])
      .then(([t, timesheet, leave, wfh, regularizations, overtime]) => {
        setTrends(t)
        setSnapshot({
          timesheet: timesheet.totalElements,
          leave: leave.totalElements,
          wfh: wfh.totalElements,
          regularizations: regularizations.totalElements,
          overtime: overtime.totalElements,
        })
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  return (
    <div>
      <div className="page-header">
        <h1>Team Dashboard</h1>
        <p>How your team did on the latest attendance day, and the trends across your direct reports over the last 12 weeks.</p>
        <DashboardFreshness onRefresh={onRefresh} />
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {!trends && !error && <div className="empty-state">Loading&hellip;</div>}

      {trends && trends.teamSize === 0 && (
        <div className="card">
          <div className="empty-state">You have no direct reports yet, so there's nothing to trend.</div>
        </div>
      )}

      {trends && trends.teamSize > 0 && (
        <>
          <AttendanceTodayCard source={TEAM_SOURCE} unit="team members" />
          <PunctualityCard source={TEAM_SOURCE} />
          <TeamTimeOffCard />
          <TimesheetWeekCard source={TEAM_SOURCE} />

          <div className="card">
            <h2>Pending approvals right now</h2>
            <p className="hint">A live snapshot, not part of the trend below — see each Approvals page to act on these.</p>
            {snapshot && (
              <div className="dashboard-stat-grid">
                <StatTile label="Timesheet" value={snapshot.timesheet} to="/mss/timesheet" />
                <StatTile label="Leave" value={snapshot.leave} to="/mss/leave" />
                <StatTile label="WFH" value={snapshot.wfh} to="/mss/wfh" />
                <StatTile label="Regularizations" value={snapshot.regularizations} to="/mss/regularizations" />
                <StatTile label="Overtime" value={snapshot.overtime} to="/mss/overtime" />
              </div>
            )}
          </div>

          <div className="card">
            <h2>Timesheet hours logged</h2>
            <p className="hint">Team total hours logged per week vs. the expected weekly hours for your whole team.</p>
            <WeeklyBarChart
              weeks={trends.timesheetWeekly.map((p) => weekLabel(p.weekStart))}
              series={[
                {
                  key: 'logged',
                  label: 'Hours logged',
                  color: seriesColor(1),
                  values: trends.timesheetWeekly.map((p) => p.hoursLogged),
                },
              ]}
              referenceLine={{
                label: 'Expected',
                values: trends.timesheetWeekly.map((p) => p.hoursExpected),
              }}
              valueFormatter={(v) => `${Math.round(v)}h`}
            />
          </div>

          <div className="card">
            <h2>Leave &amp; WFH days taken</h2>
            <p className="hint">Approved leave and work-from-home days, by the week they started in.</p>
            <WeeklyBarChart
              weeks={trends.leaveWfhWeekly.map((p) => weekLabel(p.weekStart))}
              series={[
                {
                  key: 'leave',
                  label: 'Leave days',
                  color: seriesColor(1),
                  values: trends.leaveWfhWeekly.map((p) => p.leaveDays),
                },
                {
                  key: 'wfh',
                  label: 'WFH days',
                  color: seriesColor(2),
                  values: trends.leaveWfhWeekly.map((p) => p.wfhDays),
                },
              ]}
              valueFormatter={(v) => `${v}d`}
            />
          </div>

          <div className="card">
            <h2>Regularization requests</h2>
            <p className="hint">Attendance-correction requests submitted per week.</p>
            <WeeklyBarChart
              weeks={trends.regularizationWeekly.map((p) => weekLabel(p.weekStart))}
              series={[
                {
                  key: 'submitted',
                  label: 'Submitted',
                  color: seriesColor(1),
                  values: trends.regularizationWeekly.map((p) => p.submitted),
                },
              ]}
              valueFormatter={(v) => String(Math.round(v))}
            />
          </div>

          <div className="card">
            <h2>Approval backlog trend</h2>
            <p className="hint">
              Requests submitted vs. decided per week, summed across timesheet, leave, WFH, regularization, and
              overtime. Submitted consistently outpacing decided means the backlog is growing.
            </p>
            <WeeklyLineChart
              weeks={trends.backlogWeekly.map((p) => weekLabel(p.weekStart))}
              series={[
                {
                  key: 'submitted',
                  label: 'Submitted',
                  color: seriesColor(1),
                  values: trends.backlogWeekly.map((p) => p.submitted),
                },
                {
                  key: 'decided',
                  label: 'Decided',
                  color: seriesColor(3),
                  values: trends.backlogWeekly.map((p) => p.decided),
                },
              ]}
              valueFormatter={(v) => String(Math.round(v))}
            />
          </div>
        </>
      )}
    </div>
  )
}

// Each tile links to that request type's own Approvals page (see App.tsx's
// MSS_GENERAL_ROLES/MSS_OVERTIME_ROLES/MSS_LEAVE_WFH_ROLES route guards) --
// this dashboard is always reachable by a MANAGER/HR_ADMIN, who by
// definition also has access to every one of these five pages, so the link
// never points somewhere the viewer isn't already allowed to go.
function StatTile({ label, value, to }: { label: string; value: number; to: string }) {
  return (
    <Link to={to} className="dashboard-stat-tile">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </Link>
  )
}

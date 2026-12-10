import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { assetsDueForReturn } from '../api/assets'
import { policyComplianceOverview } from '../api/policies'
import { awaitingWfhAssetReturn, pendingWfhAssetFulfillment } from '../api/wfh'
import type { AssetAllocationResponse, PolicyComplianceSummary, WfhRequestResponse } from '../api/types'
import {
  dashboardAssets,
  dashboardAttendanceRows,
  dashboardAttendanceToday,
  dashboardHeadcount,
  dashboardHelpdesk,
  dashboardPunctuality,
  dashboardPunctualityRows,
  dashboardTimesheetWeek,
  dashboardWatchlist,
  type AttendanceRow,
  type AssetSummary,
  type AttendanceToday,
  type HeadcountSummary,
  type HelpdeskSummary,
  type LabelCount,
  type PunctualityRow,
  type PunctualitySummary,
  type TimesheetWeek,
  type Watchlist,
} from '../api/adminDashboard'
import { teamTimeOff, type TimeOffSummary } from '../api/teamDashboard'
import { formatTime, minutesToHm } from '../utils/format'
import { Alert } from './Alert'
import { DonutChart, toSlices } from './DonutChart'
import { Modal } from './Modal'

// ---------------------------------------------------------------- shared bits

const COLORS = {
  good: '#2e9d5b',
  info: '#4c8bd6',
  warn: '#e08a1e',
  bad: '#d93025',
  muted: '#8b95a5',
} as const
type Tone = keyof typeof COLORS

function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    setError(null)
    loader()
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(getErrorMessage(e)))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { data, error }
}

function CardShell({ title, subtitle, children, error, action }: { title: string; subtitle?: string; children?: ReactNode; error?: string | null; action?: ReactNode }) {
  return (
    <div className="card dash-card">
      <div className="dash-card-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="hint">{subtitle}</p>}
        </div>
        {action}
      </div>
      {error ? <Alert kind="error">{error}</Alert> : children}
    </div>
  )
}

function Stat({ label, value, tone, color, onClick, hint }: { label: string; value: ReactNode; tone?: Tone; color?: string; onClick?: () => void; hint?: string }) {
  const body = (
    <>
      <span className="dash-stat-value" style={color ? { color } : tone ? { color: COLORS[tone] } : undefined}>
        {value}
      </span>
      <span className="dash-stat-label">{label}</span>
    </>
  )
  return onClick ? (
    <button type="button" className="dash-stat clickable" onClick={onClick} title={hint ?? `Show ${label.toLowerCase()}`}>
      {body}
    </button>
  ) : (
    <div className="dash-stat">{body}</div>
  )
}

function Loading() {
  return <p className="hint">Loading…</p>
}

/**
 * Where the live cards (today's attendance, punctuality, timesheets) get their
 * numbers. The admin dashboard uses the company-wide endpoints; a manager's
 * team dashboard passes team-scoped ones (api/teamDashboard.ts) of the same
 * shape, so the exact same cards serve both.
 */
export interface LiveSource {
  attendanceToday: () => Promise<AttendanceToday>
  attendanceRows: (category: string) => Promise<AttendanceRow[]>
  punctuality: () => Promise<PunctualitySummary>
  punctualityRows: (type: 'LATE' | 'EARLY', scope: 'TODAY' | 'WEEK') => Promise<PunctualityRow[]>
  timesheetWeek: () => Promise<TimesheetWeek>
}

export const ADMIN_SOURCE: LiveSource = {
  attendanceToday: dashboardAttendanceToday,
  attendanceRows: dashboardAttendanceRows,
  punctuality: dashboardPunctuality,
  punctualityRows: dashboardPunctualityRows,
  timesheetWeek: dashboardTimesheetWeek,
}

// ------------------------------------------- latest attendance day
// Attendance is uploaded a day behind, so the server describes the latest day
// that has real clock-ins (not today). These cards say which day that is.

const LATEST_DAY = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

function dayLabel(iso: string | undefined): string {
  if (!iso) return 'the latest day'
  const d = new Date(`${iso}T00:00:00`)
  return Number.isNaN(d.getTime()) ? iso : LATEST_DAY.format(d)
}

interface Bucket {
  key: string
  label: string
  color: string
  count: (a: AttendanceToday) => number
}
const BUCKETS: Bucket[] = [
  { key: 'PRESENT', label: 'Present', color: '#2e9d5b', count: (a) => a.present },
  { key: 'WFH', label: 'Work from home', color: '#4c8bd6', count: (a) => a.wfh },
  { key: 'ON_LEAVE', label: 'On leave', color: '#8b5cf6', count: (a) => a.onLeave },
  { key: 'HALF_DAY', label: 'Half day', color: '#e08a1e', count: (a) => a.halfDay },
  { key: 'ABSENT', label: 'Absent', color: '#d93025', count: (a) => a.absent },
  { key: 'NOT_CLOCKED_IN', label: 'No record', color: '#c2a33a', count: (a) => a.notClockedIn },
  { key: 'HOLIDAY', label: 'Holiday / off', color: '#8b95a5', count: (a) => a.onHoliday },
]

function EmployeesModal({ title, rows, error, onClose, loading }: { title: string; rows: AttendanceRow[] | null; error: string | null; onClose: () => void; loading: boolean }) {
  return (
    <Modal open onClose={onClose} title={title}>
      {error && <Alert kind="error">{error}</Alert>}
      {loading && <Loading />}
      {rows && rows.length === 0 && <div className="empty-state">No one in this group.</div>}
      {rows && rows.length > 0 && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Department</th>
                <th>Clock in</th>
                <th>Clock out</th>
                <th>Late</th>
                <th>Early</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.employeeId}>
                  <td>{r.employeeCode}</td>
                  <td>{r.name}</td>
                  <td>{r.department ?? '—'}</td>
                  <td>{formatTime(r.clockIn)}</td>
                  <td>{formatTime(r.clockOut)}</td>
                  <td>{r.lateMinutes ? minutesToHm(r.lateMinutes) : '—'}</td>
                  <td>{r.earlyMinutes ? minutesToHm(r.earlyMinutes) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  )
}

export function AttendanceTodayCard({ source = ADMIN_SOURCE, unit = 'working employees' }: { source?: LiveSource; unit?: string }) {
  const { data, error } = useLoad(source.attendanceToday)
  const [open, setOpen] = useState<{ key: string; label: string } | null>(null)
  const [rows, setRows] = useState<AttendanceRow[] | null>(null)
  const [rowsError, setRowsError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setRows(null)
    setRowsError(null)
    source.attendanceRows(open.key)
      .then(setRows)
      .catch((e) => setRowsError(getErrorMessage(e)))
  }, [open])

  const buckets = data ? BUCKETS.filter((b) => b.key !== 'HOLIDAY' || b.count(data) > 0) : []

  return (
    <CardShell
      title="Latest attendance"
      subtitle={data ? `${dayLabel(data.date)} · latest day with uploaded attendance${data.holidayName ? ` · Holiday: ${data.holidayName}` : ''} · ${data.total} ${unit}` : undefined}
      error={error}
    >
      {!data ? (
        <Loading />
      ) : (
        <>
          <div className="dash-donut-row">
            <DonutChart
              label={`Attendance split for ${dayLabel(data.date)}`}
              centerLabel="employees"
              hideLegend
              slices={buckets.map((b) => ({ key: b.key, label: b.label, value: b.count(data), color: b.color, onClick: () => setOpen({ key: b.key, label: b.label }) }))}
            />
            <div className="dash-stat-grid">
              {buckets.map((b) => (
                <Stat key={b.key} label={b.label} value={b.count(data)} color={b.color} onClick={() => setOpen({ key: b.key, label: b.label })} />
              ))}
            </div>
          </div>
          <p className="hint">Click a slice or a number to see who is in that group. “No record” means no attendance, leave or WFH was recorded for that day.</p>
        </>
      )}
      {open && <EmployeesModal title={`${open.label} · ${dayLabel(data?.date)}`} rows={rows} error={rowsError} loading={!rows && !rowsError} onClose={() => setOpen(null)} />}
    </CardShell>
  )
}

// -------------------------------------------------------------- punctuality

const DAY = new Intl.DateTimeFormat(undefined, { weekday: 'short' })

export function PunctualityCard({ source = ADMIN_SOURCE }: { source?: LiveSource }) {
  const { data, error } = useLoad<PunctualitySummary>(source.punctuality)
  const [open, setOpen] = useState<{ type: 'LATE' | 'EARLY'; scope: 'TODAY' | 'WEEK'; label: string } | null>(null)
  const [rows, setRows] = useState<PunctualityRow[] | null>(null)
  const [rowsError, setRowsError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setRows(null)
    setRowsError(null)
    source.punctualityRows(open.type, open.scope)
      .then(setRows)
      .catch((e) => setRowsError(getErrorMessage(e)))
  }, [open])

  const max = useMemo(() => Math.max(1, ...(data?.days ?? []).flatMap((d) => [d.late, d.early])), [data])

  return (
    <CardShell title="Late arrivals & early departures" subtitle={data ? `Latest attendance day: ${dayLabel(data.today)} · week of ${dayLabel(data.weekStart)}` : undefined} error={error}>
      {!data ? (
        <Loading />
      ) : (
        <>
          <div className="dash-stat-grid">
            <Stat label={`Late on ${dayLabel(data.today)}`} value={data.lateToday} tone="warn" onClick={() => setOpen({ type: 'LATE', scope: 'TODAY', label: `Late arrivals on ${dayLabel(data.today)}` })} />
            <Stat label={`Early out on ${dayLabel(data.today)}`} value={data.earlyToday} tone="info" onClick={() => setOpen({ type: 'EARLY', scope: 'TODAY', label: `Early departures on ${dayLabel(data.today)}` })} />
            <Stat label="Late this week" value={data.lateThisWeek} tone="warn" onClick={() => setOpen({ type: 'LATE', scope: 'WEEK', label: 'Late arrivals this week' })} />
            <Stat label="Early out this week" value={data.earlyThisWeek} tone="info" onClick={() => setOpen({ type: 'EARLY', scope: 'WEEK', label: 'Early departures this week' })} />
          </div>
          <div className="dash-daybars" role="img" aria-label="Late and early counts per day this week">
            {data.days.map((d) => (
              <div key={d.date} className="dash-daybar">
                <div className="dash-daybar-bars">
                  <span title={`Late: ${d.late}`} style={{ height: `${(d.late / max) * 100}%`, background: COLORS.warn }} />
                  <span title={`Early: ${d.early}`} style={{ height: `${(d.early / max) * 100}%`, background: COLORS.info }} />
                </div>
                <span className="dash-daybar-label">{DAY.format(new Date(`${d.date}T00:00:00`))}</span>
              </div>
            ))}
          </div>
          <p className="hint">
            <span className="dot" style={{ background: COLORS.warn }} /> Late arrivals <span className="dot" style={{ background: COLORS.info }} /> Early departures. Early departures are only known once someone has clocked out.
          </p>
        </>
      )}
      {open && (
        <Modal open onClose={() => setOpen(null)} title={open.label}>
          {rowsError && <Alert kind="error">{rowsError}</Alert>}
          {!rows && !rowsError && <Loading />}
          {rows && rows.length === 0 && <div className="empty-state">Nobody.</div>}
          {rows && rows.length > 0 && (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Code</th>
                    <th>Name</th>
                    <th>Department</th>
                    <th>{open.type === 'LATE' ? 'Late by' : 'Early by'}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={`${r.employeeId}-${r.date}-${i}`}>
                      <td>{r.date}</td>
                      <td>{r.employeeCode}</td>
                      <td>{r.name}</td>
                      <td>{r.department ?? '—'}</td>
                      <td>{minutesToHm(r.minutes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}
    </CardShell>
  )
}

// ---------------------------------------------------------------- watch-list

export function WatchlistCard() {
  const [days, setDays] = useState(30)
  const { data, error } = useLoad<Watchlist>(() => dashboardWatchlist(days), [days])

  return (
    <CardShell
      title="Attendance watch-list"
      subtitle={data ? `Late on ${data.lateThreshold}+ days or absent on ${data.absentThreshold}+ days · ${data.from} to ${data.to}` : undefined}
      error={error}
      action={
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period">
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      }
    >
      {!data ? (
        <Loading />
      ) : data.rows.length === 0 ? (
        <div className="empty-state">No one crossed the thresholds in this period.</div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department</th>
                <th>Days late</th>
                <th>Days absent</th>
                <th>Total time late</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.employeeId}>
                  <td>
                    {r.name} <span className="hint">{r.employeeCode}</span>
                  </td>
                  <td>{r.department ?? '—'}</td>
                  <td style={r.lateDays >= data.lateThreshold ? { color: COLORS.warn, fontWeight: 600 } : undefined}>{r.lateDays}</td>
                  <td style={r.absentDays >= data.absentThreshold ? { color: COLORS.bad, fontWeight: 600 } : undefined}>{r.absentDays}</td>
                  <td>{minutesToHm(r.lateMinutes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </CardShell>
  )
}

// ----------------------------------------------------------------- headcount

type HeadcountTab = 'department' | 'location' | 'status'

const STATUS_LABEL: Record<string, string> = { ACTIVE: 'Active', ON_NOTICE: 'On notice', SUSPENDED: 'Suspended', EXITED: 'Exited' }
const STATUS_COLOR: Record<string, string> = { ACTIVE: '#2e9d5b', ON_NOTICE: '#e08a1e', SUSPENDED: '#d93025', EXITED: '#8b95a5' }
const MONTH = new Intl.DateTimeFormat(undefined, { month: 'short' })

function TrendChart({ points }: { points: HeadcountSummary['trend'] }) {
  if (points.length < 2) return null
  const W = 640
  const H = 190
  const pad = { l: 40, r: 16, t: 18, b: 26 }
  const values = points.map((p) => p.headcount)
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const span = Math.max(hi - lo, 1)
  const yMin = Math.max(0, lo - span * 0.3)
  const yMax = hi + span * 0.3
  const x = (i: number) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r)
  const y = (v: number) => pad.t + (1 - (v - yMin) / (yMax - yMin)) * (H - pad.t - pad.b)
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.headcount).toFixed(1)}`).join(' ')
  const area = `${line} L${x(points.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`
  const last = points[points.length - 1]
  const ticks = [yMin, (yMin + yMax) / 2, yMax].map((v) => Math.round(v))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="dash-trend" role="img" aria-label="Headcount over the last 12 months">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="dash-trend-grid" />
          <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="dash-trend-axis">
            {t}
          </text>
        </g>
      ))}
      <path d={area} className="dash-trend-area" />
      <path d={line} className="dash-trend-line" />
      {points.map((p, i) => (
        <g key={p.month}>
          <circle cx={x(i)} cy={y(p.headcount)} r={i === points.length - 1 ? 4.5 : 3} className="dash-trend-dot">
            <title>{`${p.month}: ${p.headcount} (joined ${p.joined}, exited ${p.exited})`}</title>
          </circle>
          <text x={x(i)} y={H - 8} textAnchor="middle" className="dash-trend-axis">
            {MONTH.format(new Date(`${p.month}-01T00:00:00`))}
          </text>
        </g>
      ))}
      <text x={x(points.length - 1)} y={y(last.headcount) - 10} textAnchor="end" className="dash-trend-end">
        {last.headcount}
      </text>
    </svg>
  )
}

export function HeadcountCard() {
  const { data, error } = useLoad<HeadcountSummary>(dashboardHeadcount)
  const [tab, setTab] = useState<HeadcountTab>('department')

  const joined = data?.trend.reduce((s, p) => s + p.joined, 0) ?? 0
  const exited = data?.trend.reduce((s, p) => s + p.exited, 0) ?? 0

  return (
    <CardShell title="Headcount" subtitle="Employees on the books (active, on notice, suspended)" error={error}>
      {!data ? (
        <Loading />
      ) : (
        <div className="dash-two-col">
          <div>
            <div className="dash-big-number">{data.total}</div>
            <div className="hint" style={{ marginTop: 2 }}>employees on the books</div>
            <div className="notif-tabs" role="tablist" style={{ margin: '10px 0' }}>
              {(['department', 'location', 'status'] as HeadcountTab[]).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
                  {t === 'department' ? 'Department' : t === 'location' ? 'Location' : 'Status'}
                </button>
              ))}
            </div>
            <DonutChart
              label={`Headcount by ${tab}`}
              centerLabel={tab === 'status' ? 'all records' : 'employees'}
              slices={toSlices(tab === 'department' ? data.byDepartment : tab === 'location' ? data.byLocation : data.byStatus, {
                labelMap: tab === 'status' ? STATUS_LABEL : undefined,
                colors: tab === 'status' ? STATUS_COLOR : undefined,
              })}
            />
          </div>
          <div>
            <h3 style={{ marginTop: 0 }}>Last 12 months</h3>
            <TrendChart points={data.trend} />
            <p className="hint">
              {joined} joined · {exited} left in this period. Hover a point for the monthly figures.
            </p>
          </div>
        </div>
      )}
    </CardShell>
  )
}

// ----------------------------------------------------------------- timesheet

export function TimesheetWeekCard({ source = ADMIN_SOURCE }: { source?: LiveSource }) {
  const { data, error } = useLoad<TimesheetWeek>(source.timesheetWeek)
  const [showAll, setShowAll] = useState(false)

  const tone = data ? (data.ratePercent >= 80 ? 'good' : data.ratePercent >= 50 ? 'ok' : 'low') : 'low'
  const rows = data ? (showAll ? data.notSubmittedRows : data.notSubmittedRows.slice(0, 10)) : []

  return (
    <CardShell
      title="Timesheet submission this week"
      subtitle={data ? `${data.weekStart} to ${data.weekEnd} · submitted = at least one hour logged` : undefined}
      error={error}
    >
      {!data ? (
        <Loading />
      ) : (
        <>
          <div className="completeness-body">
            <div className="completeness-ring" role="progressbar" aria-label="Timesheet submission rate" aria-valuenow={data.ratePercent} aria-valuemin={0} aria-valuemax={100}>
              <svg viewBox="0 0 120 120" width="120" height="120">
                <circle className="completeness-ring-track" cx="60" cy="60" r="52" />
                <circle className={`completeness-ring-fill ${tone}`} cx="60" cy="60" r="52" pathLength={100} strokeDasharray={`${data.ratePercent} 100`} transform="rotate(-90 60 60)" />
              </svg>
              <span className="completeness-ring-label">{data.ratePercent}%</span>
            </div>
            <div className="dash-stat-grid" style={{ flex: 1 }}>
              <Stat label="Submitted" value={data.submitted} tone="good" />
              <Stat label="Not submitted" value={data.notSubmitted} tone={data.notSubmitted > 0 ? 'bad' : 'good'} />
              <Stat label={`Behind (< ${data.expectedSoFarHours}h so far)`} value={data.behind} tone="warn" hint="Logged some hours, but fewer than expected for the days elapsed" />
              <Stat label="Last week" value={data.lastWeekRatePercent === null ? '—' : `${data.lastWeekRatePercent}%`} />
            </div>
          </div>
          {data.onLeaveExcluded > 0 && <p className="hint">{data.onLeaveExcluded} employee(s) on approved leave today are left out of these figures.</p>}
          {data.notSubmittedRows.length === 0 ? (
            <div className="empty-state">Everyone has logged time this week.</div>
          ) : (
            <>
              <h3>Haven't submitted ({data.notSubmitted})</h3>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Name</th>
                      <th>Department</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.employeeId}>
                        <td>{r.employeeCode}</td>
                        <td>{r.name}</td>
                        <td>{r.department ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {data.notSubmittedRows.length > 10 && (
                <button type="button" className="link-button" onClick={() => setShowAll((s) => !s)}>
                  {showAll ? 'Show fewer' : `Show all ${data.notSubmittedRows.length}`}
                </button>
              )}
            </>
          )}
        </>
      )}
    </CardShell>
  )
}

// ------------------------------------------------------------------ helpdesk

function formatDuration(hours: number | null): string {
  if (hours === null) return '—'
  if (hours < 1) return `${Math.round(hours * 60)} min`
  if (hours < 48) return `${hours.toFixed(1)} h`
  return `${(hours / 24).toFixed(1)} days`
}

export function HelpdeskCard() {
  const { data, error } = useLoad<HelpdeskSummary>(dashboardHelpdesk)
  const total = data ? data.open + data.inProgress + data.resolved + data.closed : 0

  const parts: Array<{ label: string; value: number; tone: Tone }> = data
    ? [
        { label: 'Open', value: data.open, tone: 'bad' },
        { label: 'In progress', value: data.inProgress, tone: 'warn' },
        { label: 'Resolved', value: data.resolved, tone: 'info' },
        { label: 'Closed', value: data.closed, tone: 'good' },
      ]
    : []

  return (
    <CardShell
      title="Helpdesk"
      subtitle="Where every case stands right now"
      error={error}
      action={
        <Link to="/admin/helpdesk" className="btn btn-secondary btn-sm">
          Open cases
        </Link>
      }
    >
      {!data ? (
        <Loading />
      ) : (
        <>
          <DonutChart
            label="Helpdesk cases by status"
            centerLabel="cases"
            centerValue={total}
            slices={parts.map((p) => ({ key: p.label, label: p.label, value: p.value, color: COLORS[p.tone] }))}
          />
          <div className="dash-stat-grid" style={{ marginTop: 16 }}>
            <Stat label="Avg. resolution time (90 days)" value={formatDuration(data.averageResolutionHours)} />
            <Stat label="Unassigned (open)" value={data.unassigned} tone={data.unassigned > 0 ? 'warn' : undefined} />
            <Stat label="Past deadline" value={data.escalated} tone={data.escalated > 0 ? 'bad' : undefined} />
            <Stat label="Opened · last 7 days" value={data.openedLast7Days} />
            <Stat label="Resolved · last 7 days" value={data.resolvedLast7Days} />
            <Stat label={`Satisfied (${data.ratedCases} rated)`} value={data.satisfactionRatePercent === null ? '—' : `${data.satisfactionRatePercent}%`} tone="good" />
          </div>
        </>
      )}
    </CardShell>
  )
}

// ------------------------------------------------------ policy acknowledgement

function MiniRing({ percent }: { percent: number }) {
  const color = percent >= 90 ? COLORS.good : percent >= 60 ? COLORS.info : percent >= 30 ? COLORS.warn : COLORS.bad
  return (
    <div className="dash-mini-ring" role="img" aria-label={`${percent}% acknowledged`}>
      <svg viewBox="0 0 44 44" width="44" height="44">
        <circle cx="22" cy="22" r="18" fill="none" stroke="var(--color-border)" strokeWidth="5" />
        <circle cx="22" cy="22" r="18" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" pathLength={100} strokeDasharray={`${percent} 100`} transform="rotate(-90 22 22)" />
      </svg>
      <span>{percent}%</span>
    </div>
  )
}

export function PolicyAcknowledgementCard() {
  const { data, error } = useLoad<PolicyComplianceSummary[]>(policyComplianceOverview)
  const [showAll, setShowAll] = useState(false)
  const [open, setOpen] = useState<PolicyComplianceSummary | null>(null)

  const policies = useMemo(
    () =>
      (data ?? [])
        .filter((p) => p.totalEmployees > 0)
        .map((p) => ({ ...p, pct: Math.round((p.acknowledgedCount / p.totalEmployees) * 100) }))
        .sort((a, b) => a.pct - b.pct || a.title.localeCompare(b.title)),
    [data],
  )
  const acknowledged = policies.reduce((s, p) => s + p.acknowledgedCount, 0)
  const required = policies.reduce((s, p) => s + p.totalEmployees, 0)
  const overall = required === 0 ? 0 : Math.round((acknowledged / required) * 100)
  const shown = showAll ? policies : policies.slice(0, 6)

  return (
    <CardShell
      title="Policy acknowledgement"
      subtitle="Every active policy against the people it applies to, lowest first"
      error={error}
      action={
        <Link to="/admin/policies" className="btn btn-secondary btn-sm">
          Manage policies
        </Link>
      }
    >
      {!data ? (
        <Loading />
      ) : policies.length === 0 ? (
        <div className="empty-state">No active policies yet.</div>
      ) : (
        <div className="dash-two-col">
          <DonutChart
            label="Acknowledged versus pending across all policies"
            centerValue={`${overall}%`}
            centerLabel="acknowledged"
            slices={[
              { key: 'ack', label: 'Acknowledged', value: acknowledged, color: COLORS.good },
              { key: 'pending', label: 'Pending', value: required - acknowledged, color: COLORS.warn },
            ]}
          />
          <div>
            {shown.map((p) => (
              <div key={p.policyId} className="dash-policy-row">
                <MiniRing percent={p.pct} />
                <div className="dash-policy-main">
                  <div className="dash-policy-title">
                    {p.title} <span className="hint">v{p.version}</span>
                  </div>
                  <div className="hint">
                    {p.acknowledgedCount} of {p.totalEmployees} acknowledged
                  </div>
                </div>
                {p.unacknowledged.length > 0 ? (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(p)}>
                    {p.totalEmployees - p.acknowledgedCount} pending
                  </button>
                ) : (
                  <span className="badge">Complete</span>
                )}
              </div>
            ))}
            {policies.length > 6 && (
              <button type="button" className="link-button" onClick={() => setShowAll((x) => !x)}>
                {showAll ? 'Show fewer' : `Show all ${policies.length} policies`}
              </button>
            )}
          </div>
        </div>
      )}
      {open && (
        <Modal open onClose={() => setOpen(null)} title={`Not yet acknowledged: ${open.title}`}>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                </tr>
              </thead>
              <tbody>
                {open.unacknowledged.map((e) => (
                  <tr key={e.id}>
                    <td>{e.employeeCode}</td>
                    <td>{e.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
    </CardShell>
  )
}

// ------------------------------------------------------------ asset requests

interface QueueState {
  fulfil: { total: number; items: WfhRequestResponse[] }
  returns: { total: number; items: WfhRequestResponse[] }
  overdue: { total: number; items: AssetAllocationResponse[] }
}

function loadAssetQueues(): Promise<QueueState> {
  return Promise.all([pendingWfhAssetFulfillment(0, 5), awaitingWfhAssetReturn(0, 5), assetsDueForReturn(0, 5)]).then(
    ([fulfil, returns, overdue]) => ({
      fulfil: { total: fulfil.totalElements, items: fulfil.content },
      returns: { total: returns.totalElements, items: returns.content },
      overdue: { total: overdue.totalElements, items: overdue.content },
    }),
  )
}

function QueueColumn({ title, total, tone, to, linkLabel, children }: { title: string; total: number; tone: Tone; to: string; linkLabel: string; children: ReactNode }) {
  return (
    <div>
      <div className="dash-stat">
        <span className="dash-stat-value" style={{ color: total > 0 ? COLORS[tone] : COLORS.good }}>
          {total}
        </span>
        <span className="dash-stat-label">{title}</span>
      </div>
      {total === 0 ? <p className="hint">Nothing waiting.</p> : <ul className="dash-queue-list">{children}</ul>}
      <Link to={to} className="link-button">
        {linkLabel} →
      </Link>
    </div>
  )
}

export function AssetRequestsCard() {
  const { data, error } = useLoad<QueueState>(loadAssetQueues)

  return (
    <CardShell title="Asset requests waiting for action" subtitle="Work-from-home equipment to hand out, to take back, and assets past their return date" error={error}>
      {!data ? (
        <Loading />
      ) : (
        <div className="dash-queue-grid">
          <QueueColumn title="WFH asset requests to fulfil" total={data.fulfil.total} tone="warn" to="/admin/wfh-asset-requests" linkLabel="Open the fulfilment queue">
            {data.fulfil.items.map((r) => (
              <li key={r.id}>
                <span>
                  {r.employee.name}
                  {r.requestedAssetCategories.length > 0 && <span className="hint"> · {r.requestedAssetCategories.join(', ')}</span>}
                </span>
                <span className="hint">from {r.startDate}</span>
              </li>
            ))}
          </QueueColumn>
          <QueueColumn title="WFH assets awaiting return" total={data.returns.total} tone="warn" to="/admin/wfh-asset-requests" linkLabel="Open returns">
            {data.returns.items.map((r) => (
              <li key={r.id}>
                <span>{r.employee.name}</span>
                <span className="hint">back on {r.endDate}</span>
              </li>
            ))}
          </QueueColumn>
          <QueueColumn title="Assets past their return date" total={data.overdue.total} tone="bad" to="/admin/assets" linkLabel="Open assets">
            {data.overdue.items.map((a) => (
              <li key={a.id}>
                <span>
                  {a.asset.assetTag} <span className="hint">{a.asset.model ?? a.asset.category}</span>
                </span>
                <span className="hint">{a.employee.name}</span>
              </li>
            ))}
          </QueueColumn>
        </div>
      )}
    </CardShell>
  )
}

// ------------------------------------------------------------- asset status

const ASSET_STATUS_LABEL: Record<string, string> = { AVAILABLE: 'Available', ALLOCATED: 'Allocated', IN_REPAIR: 'In repair', RETIRED: 'Retired' }
const ASSET_STATUS_COLOR: Record<string, string> = { AVAILABLE: '#2e9d5b', ALLOCATED: '#4c8bd6', IN_REPAIR: '#e08a1e', RETIRED: '#8b95a5' }

export function AssetStatusCard() {
  const { data, error } = useLoad<AssetSummary>(dashboardAssets)

  return (
    <CardShell
      title="Assets by status"
      subtitle={data ? `${data.total} assets on the register` : undefined}
      error={error}
      action={
        <Link to="/admin/assets" className="btn btn-secondary btn-sm">
          Open assets
        </Link>
      }
    >
      {!data ? (
        <Loading />
      ) : data.total === 0 ? (
        <div className="empty-state">No assets registered yet.</div>
      ) : (
        <div className="dash-two-col">
          <div>
            <h3 style={{ marginTop: 0 }}>By status</h3>
            <DonutChart
              label="Assets by status"
              centerLabel="assets"
              slices={data.byStatus.map((s) => ({ key: s.label, label: ASSET_STATUS_LABEL[s.label] ?? s.label, value: s.count, color: ASSET_STATUS_COLOR[s.label] ?? '#8b95a5' }))}
            />
          </div>
          <div>
            <h3 style={{ marginTop: 0 }}>In service, by category</h3>
            <DonutChart label="In-service assets by category" centerLabel="in service" slices={toSlices(data.byCategory)} />
          </div>
        </div>
      )}
    </CardShell>
  )
}

// ----------------------------------------------------- team time off (managers)

const SHORT_DATE = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
const shortDate = (iso: string) => SHORT_DATE.format(new Date(`${iso}T00:00:00`))

/** Who in a manager's team is on approved leave or working from home over the next few weeks. */
export function TeamTimeOffCard() {
  const [days, setDays] = useState(14)
  const { data, error } = useLoad<TimeOffSummary>(() => teamTimeOff(days), [days])
  const today = new Date().toISOString().slice(0, 10)

  return (
    <CardShell
      title="Who's away soon"
      subtitle={data ? `Approved leave and work from home, ${shortDate(data.from)} to ${shortDate(data.to)}` : undefined}
      error={error}
      action={
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period">
          <option value={7}>Next 7 days</option>
          <option value={14}>Next 14 days</option>
          <option value={30}>Next 30 days</option>
        </select>
      }
    >
      {!data ? (
        <Loading />
      ) : data.rows.length === 0 ? (
        <div className="empty-state">Nobody in your team has approved time off in this period.</div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Type</th>
                <th>From</th>
                <th>To</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={`${r.employeeId}-${r.kind}-${r.from}-${i}`}>
                  <td>
                    {r.name} <span className="hint">{r.employeeCode}</span>
                    {r.from <= today && r.to >= today && <span className="badge"> today</span>}
                  </td>
                  <td>
                    <span className="dot" style={{ background: r.kind === 'LEAVE' ? COLORS.warn : COLORS.info }} />
                    {r.detail}
                  </td>
                  <td>{shortDate(r.from)}</td>
                  <td>{shortDate(r.to)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </CardShell>
  )
}

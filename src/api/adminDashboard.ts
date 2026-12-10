import { apiClient } from './client'

// Mirrors com.jaydu.hrms.reporting.AdminDashboardService's records.

export interface LabelCount {
  label: string
  count: number
}
export interface TrendPoint {
  month: string // yyyy-MM
  headcount: number
  joined: number
  exited: number
}
export interface HeadcountSummary {
  total: number
  byDepartment: LabelCount[]
  byLocation: LabelCount[]
  byStatus: LabelCount[]
  trend: TrendPoint[]
}

export interface AttendanceToday {
  date: string
  total: number
  present: number
  halfDay: number
  wfh: number
  onLeave: number
  absent: number
  notClockedIn: number
  onHoliday: number
  late: number
  early: number
  holidayName: string | null
}
export interface AttendanceRow {
  employeeId: number
  employeeCode: string
  name: string
  department: string | null
  clockIn: string | null
  clockOut: string | null
  lateMinutes: number | null
  earlyMinutes: number | null
}

export interface DailyPunctuality {
  date: string
  late: number
  early: number
}
export interface PunctualitySummary {
  weekStart: string
  today: string
  lateToday: number
  earlyToday: number
  lateThisWeek: number
  earlyThisWeek: number
  days: DailyPunctuality[]
}
export interface PunctualityRow {
  employeeId: number
  employeeCode: string
  name: string
  department: string | null
  date: string
  minutes: number
}

export interface WatchlistRow {
  employeeId: number
  employeeCode: string
  name: string
  department: string | null
  lateDays: number
  absentDays: number
  lateMinutes: number
}
export interface Watchlist {
  days: number
  lateThreshold: number
  absentThreshold: number
  from: string
  to: string
  rows: WatchlistRow[]
}

export interface TimesheetRow {
  employeeId: number
  employeeCode: string
  name: string
  department: string | null
  hours: number
}
export interface TimesheetWeek {
  weekStart: string
  weekEnd: string
  expectedWeeklyHours: number
  expectedSoFarHours: number
  employees: number
  submitted: number
  notSubmitted: number
  behind: number
  onLeaveExcluded: number
  ratePercent: number
  lastWeekRatePercent: number | null
  notSubmittedRows: TimesheetRow[]
}

export interface HelpdeskSummary {
  open: number
  inProgress: number
  resolved: number
  closed: number
  unassigned: number
  escalated: number
  openedLast7Days: number
  resolvedLast7Days: number
  averageResolutionHours: number | null
  satisfactionRatePercent: number | null
  ratedCases: number
}

const base = '/api/admin/dashboard'

export const dashboardHeadcount = () => apiClient.get<HeadcountSummary>(`${base}/headcount`).then((r) => r.data)
export const dashboardAttendanceToday = () => apiClient.get<AttendanceToday>(`${base}/attendance/today`).then((r) => r.data)
export const dashboardAttendanceRows = (category: string) =>
  apiClient.get<AttendanceRow[]>(`${base}/attendance/today/${category}`).then((r) => r.data)
export const dashboardPunctuality = () => apiClient.get<PunctualitySummary>(`${base}/attendance/punctuality`).then((r) => r.data)
export const dashboardPunctualityRows = (type: 'LATE' | 'EARLY', scope: 'TODAY' | 'WEEK') =>
  apiClient.get<PunctualityRow[]>(`${base}/attendance/punctuality/rows`, { params: { type, scope } }).then((r) => r.data)
export const dashboardWatchlist = (days: number) =>
  apiClient.get<Watchlist>(`${base}/attendance/watchlist`, { params: { days } }).then((r) => r.data)
export const dashboardTimesheetWeek = () => apiClient.get<TimesheetWeek>(`${base}/timesheet/this-week`).then((r) => r.data)
export const dashboardHelpdesk = () => apiClient.get<HelpdeskSummary>(`${base}/helpdesk`).then((r) => r.data)

export interface AssetSummary {
  total: number
  byStatus: LabelCount[]
  byCategory: LabelCount[]
}
export const dashboardAssets = () => apiClient.get<AssetSummary>(`${base}/assets`).then((r) => r.data)

/** Drops the server's cached dashboard cards so the next load is fresh. */
export function refreshAdminDashboard() {
  return apiClient.post('/api/admin/dashboard/cache/refresh').then(() => undefined)
}

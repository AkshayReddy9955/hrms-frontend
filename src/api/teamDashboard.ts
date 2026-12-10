import { apiClient } from './client'
import type { AttendanceRow, AttendanceToday, PunctualityRow, PunctualitySummary, TimesheetWeek } from './adminDashboard'

// The manager's live team cards: the same shapes the admin dashboard uses,
// but always scoped by the server to the signed-in manager's direct reports.
const base = '/api/mss/dashboard'

export interface TimeOffRow {
  employeeId: number
  employeeCode: string
  name: string
  kind: 'LEAVE' | 'WFH'
  detail: string
  from: string
  to: string
}

export interface TimeOffSummary {
  from: string
  to: string
  rows: TimeOffRow[]
}

export const teamAttendanceToday = () => apiClient.get<AttendanceToday>(`${base}/today`).then((r) => r.data)
export const teamAttendanceRows = (category: string) => apiClient.get<AttendanceRow[]>(`${base}/today/${category}`).then((r) => r.data)
export const teamPunctuality = () => apiClient.get<PunctualitySummary>(`${base}/punctuality`).then((r) => r.data)
export const teamPunctualityRows = (type: 'LATE' | 'EARLY', scope: 'TODAY' | 'WEEK') =>
  apiClient.get<PunctualityRow[]>(`${base}/punctuality/rows`, { params: { type, scope } }).then((r) => r.data)
export const teamTimesheetWeek = () => apiClient.get<TimesheetWeek>(`${base}/timesheet/this-week`).then((r) => r.data)
export const teamTimeOff = (days: number) => apiClient.get<TimeOffSummary>(`${base}/time-off`, { params: { days } }).then((r) => r.data)

/** Drops this manager's cached team cards so the next load is fresh. */
export function refreshTeamDashboard() {
  return apiClient.post('/api/mss/dashboard/cache/refresh').then(() => undefined)
}

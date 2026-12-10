import { apiClient } from './client'
import { LONG_REQUEST_TIMEOUT_MS } from './resilience'
import type {
  AttendanceBreakResponse,
  AttendanceResponse,
  Page,
  ShiftAssignmentResponse,
} from './types'

export interface ClockRequest {
  latitude?: number | null
  longitude?: number | null
  deviceId?: string | null
}

export function clockIn(body?: ClockRequest) {
  return apiClient.post<AttendanceResponse>('/api/ess/attendance/clock-in', body ?? {}).then((r) => r.data)
}

export function clockOut(body?: ClockRequest) {
  return apiClient.post<AttendanceResponse>('/api/ess/attendance/clock-out', body ?? {}).then((r) => r.data)
}

export function myAttendanceHistory(from: string, to: string, page = 0, size = 20) {
  return apiClient
    .get<Page<AttendanceResponse>>('/api/ess/attendance/history', { params: { from, to, page, size } })
    .then((r) => r.data)
}

export function myShift() {
  return apiClient.get<ShiftAssignmentResponse>('/api/ess/attendance/my-shift').then((r) => r.data)
}

export function startBreak() {
  return apiClient.post<AttendanceBreakResponse>('/api/ess/attendance/break/start').then((r) => r.data)
}

export function endBreak() {
  return apiClient.post<AttendanceBreakResponse>('/api/ess/attendance/break/end').then((r) => r.data)
}

export function myBreaksToday() {
  return apiClient.get<AttendanceBreakResponse[]>('/api/ess/attendance/breaks/today').then((r) => r.data)
}

// ---- Admin ----------------------------------------------------------------

export interface EsslImportIssue {
  row: number
  employeeCode: string
  kind: 'UNMATCHED' | 'SKIPPED' | 'ERROR'
  message: string
}

// Mirrors EsslAttendanceImportService.ImportResult.
export interface EsslImportResult {
  fileName: string
  dates: string[]
  totalRows: number
  created: number
  updated: number
  skipped: number
  failed: number
  issues: EsslImportIssue[]
  issuesTruncated: boolean
}

/** Uploads the daily eSSL attendance report (CSV/Excel); `date` limits it to that day's rows. */
export function importEsslAttendance(file: File, date?: string) {
  const formData = new FormData()
  formData.append('file', file)
  return apiClient
    .post<EsslImportResult>('/api/admin/attendance/essl-import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params: date ? { date } : undefined,
      timeout: LONG_REQUEST_TIMEOUT_MS, // a large device file can take a while to process
    })
    .then((r) => r.data)
}

export type ExceptionType = 'LATE' | 'ABSENT' | 'HALF_DAY'

export function attendanceExceptions(
  from: string,
  to: string,
  type: ExceptionType,
  page = 0,
  size = 20,
) {
  return apiClient
    .get<Page<AttendanceResponse>>('/api/admin/attendance/exceptions', { params: { from, to, type, page, size } })
    .then((r) => r.data)
}

import { apiClient } from './client'
import type { AttendanceRegularizationResponse, Page } from './types'

export interface RegularizationRequestBody {
  attendanceDate: string
  requestedClockIn?: string | null
  requestedClockOut?: string | null
  reason?: string
}

export function requestRegularization(req: RegularizationRequestBody) {
  return apiClient.post<AttendanceRegularizationResponse>('/api/ess/regularizations', req).then((r) => r.data)
}

export function cancelRegularization(id: number) {
  return apiClient.post<AttendanceRegularizationResponse>(`/api/ess/regularizations/${id}/cancel`).then((r) => r.data)
}

export function myRegularizationHistory(page = 0, size = 20) {
  return apiClient
    .get<Page<AttendanceRegularizationResponse>>('/api/ess/regularizations/history', { params: { page, size } })
    .then((r) => r.data)
}

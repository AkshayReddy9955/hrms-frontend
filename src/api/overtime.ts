import { apiClient } from './client'
import type { OvertimeCompensationType, OvertimeRequestResponse, Page } from './types'

export interface SubmitOvertimeRequest {
  attendanceDate: string
  requestedMinutes: number
  reason?: string
  compensationType: OvertimeCompensationType
}

export function submitOvertime(req: SubmitOvertimeRequest) {
  return apiClient.post<OvertimeRequestResponse>('/api/ess/overtime', req).then((r) => r.data)
}

export function cancelOvertime(id: number) {
  return apiClient.post<OvertimeRequestResponse>(`/api/ess/overtime/${id}/cancel`).then((r) => r.data)
}

export function myOvertimeHistory(page = 0, size = 20) {
  return apiClient.get<Page<OvertimeRequestResponse>>('/api/ess/overtime/history', { params: { page, size } }).then((r) => r.data)
}

import { apiClient } from './client'
import type { HolidayResponse } from './types'

// Read-only holiday calendar available to any ess.access holder.
export function listHolidaysEss() {
  return apiClient.get<HolidayResponse[]>('/api/ess/holidays').then((r) => r.data)
}

// ---- Admin ----------------------------------------------------------------

export function listHolidays() {
  return apiClient.get<HolidayResponse[]>('/api/admin/holidays').then((r) => r.data)
}

export interface CreateHolidayRequest {
  date: string
  name: string
  locationId?: number | null
}

export function createHoliday(req: CreateHolidayRequest) {
  return apiClient.post<HolidayResponse>('/api/admin/holidays', req).then((r) => r.data)
}

export function deleteHoliday(id: number) {
  return apiClient.delete<void>(`/api/admin/holidays/${id}`).then((r) => r.data)
}

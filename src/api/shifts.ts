import { apiClient } from './client'
import type { ShiftAssignmentResponse, ShiftResponse, ShiftType } from './types'

export function listShifts() {
  return apiClient.get<ShiftResponse[]>('/api/admin/shifts').then((r) => r.data)
}

export interface ShiftRequest {
  name: string
  startTime: string // HH:mm
  endTime: string // HH:mm
  type?: ShiftType
  gracePeriodMinutes: number
  breakMinutes: number
}

export function createShift(req: ShiftRequest) {
  return apiClient.post<ShiftResponse>('/api/admin/shifts', req).then((r) => r.data)
}

export function updateShift(id: number, req: ShiftRequest) {
  return apiClient.put<ShiftResponse>(`/api/admin/shifts/${id}`, req).then((r) => r.data)
}

export interface AssignShiftRequest {
  employeeId: number
  shiftId: number
  effectiveFrom: string
  effectiveTo?: string | null
}

export function assignShift(req: AssignShiftRequest) {
  return apiClient.post<ShiftAssignmentResponse>('/api/admin/shift-assignments', req).then((r) => r.data)
}

export function shiftAssignmentHistory(employeeId: number) {
  return apiClient
    .get<ShiftAssignmentResponse[]>(`/api/admin/shift-assignments/${employeeId}`)
    .then((r) => r.data)
}

export interface ReassignShiftRequest {
  shiftId: number
  effectiveFrom: string
}

export function reassignShift(employeeId: number, req: ReassignShiftRequest) {
  return apiClient
    .put<ShiftAssignmentResponse>(`/api/admin/shift-assignments/${employeeId}/reassign`, req)
    .then((r) => r.data)
}

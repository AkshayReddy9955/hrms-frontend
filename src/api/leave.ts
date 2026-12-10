import { apiClient } from './client'
import type { ApproverOption, DayPart, LeaveBalanceResponse, LeaveRequestResponse, LeaveTypeResponse, Page } from './types'

export interface ApplyLeaveRequest {
  leaveTypeId: number
  startDate: string
  endDate: string
  reason?: string
  dayPart?: DayPart
  teamLeadId: number
  managerId: number
}

export function applyLeave(req: ApplyLeaveRequest) {
  return apiClient.post<LeaveRequestResponse>('/api/ess/leave/apply', req).then((r) => r.data)
}

// Pickers for the "team lead" / "manager" dropdowns on the apply-leave
// form -- restricted server-side to ACTIVE employees holding the
// TEAM_LEAD/MANAGER role respectively, so whoever gets picked can actually
// act on the request later (see EssLeaveController.teamLeadOptions()/
// managerOptions() for why).
export function leaveTeamLeadOptions() {
  return apiClient.get<ApproverOption[]>('/api/ess/leave/team-leads').then((r) => r.data)
}

export function leaveManagerOptions() {
  return apiClient.get<ApproverOption[]>('/api/ess/leave/managers').then((r) => r.data)
}

export function cancelLeave(id: number) {
  return apiClient.post<LeaveRequestResponse>(`/api/ess/leave/${id}/cancel`).then((r) => r.data)
}

export function myLeaveHistory(page = 0, size = 20) {
  return apiClient.get<Page<LeaveRequestResponse>>('/api/ess/leave/history', { params: { page, size } }).then((r) => r.data)
}

export function myLeaveBalance(year?: number, page = 0, size = 20) {
  return apiClient
    .get<Page<LeaveBalanceResponse>>('/api/ess/leave/balance', { params: { year, page, size } })
    .then((r) => r.data)
}

// Read-only leave-type catalog available to any ess.access holder.
export function listLeaveTypesEss() {
  return apiClient.get<LeaveTypeResponse[]>('/api/ess/leave-types').then((r) => r.data)
}

// ---- Admin ----------------------------------------------------------------

export function listLeaveTypesAdmin() {
  return apiClient.get<LeaveTypeResponse[]>('/api/admin/leave-types').then((r) => r.data)
}

export interface CreateLeaveTypeRequest {
  name: string
  defaultAnnualQuota: number
  paid: boolean
  accrualEnabled: boolean
  carryForwardEnabled: boolean
  maxCarryForwardDays?: number | null
}

export function createLeaveType(req: CreateLeaveTypeRequest) {
  return apiClient.post<LeaveTypeResponse>('/api/admin/leave-types', req).then((r) => r.data)
}

export function updateLeaveType(id: number, req: CreateLeaveTypeRequest) {
  return apiClient.put<LeaveTypeResponse>(`/api/admin/leave-types/${id}`, req).then((r) => r.data)
}

export interface SetBalanceRequest {
  employeeId: number
  leaveTypeId: number
  year: number
  allocated: number
}

export function setLeaveBalance(req: SetBalanceRequest) {
  return apiClient.put<LeaveBalanceResponse>('/api/admin/leave-balances', req).then((r) => r.data)
}

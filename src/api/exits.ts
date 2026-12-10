import { apiClient } from './client'
import type { EmployeeSummary, Page } from './types'

export type ExitStatus = 'INITIATED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export type OffboardingApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

// Mirrors ExitDtos.ExitRequestResponse exactly.
export interface ExitRequestResponse {
  id: number
  employee: EmployeeSummary
  initiatedByName: string
  resignationDate: string
  lastWorkingDate: string
  reason: string | null
  status: ExitStatus
  noticePeriodDays: number
  meetsMinimumNoticePeriod: boolean
  noticePeriodWaived: boolean
  offboardingApprovalStatus: OffboardingApprovalStatus
  offboardingApproverName: string | null
  offboardingDecidedAt: string | null
  offboardingDecisionNote: string | null
}

// Mirrors AdminExitController.InitiateRequest -- waiveNoticePeriod has no
// "?" here on purpose, same reason as the Java record's own primitive
// field: this is an explicit, deliberate choice to acknowledge a short
// notice period, never something that should silently default via
// undefined on the wire.
export interface InitiateExitRequest {
  employeeId: number
  resignationDate: string
  lastWorkingDate: string
  reason?: string
  waiveNoticePeriod: boolean
}

// The essential first step of the exit workflow: sets the employee to
// ON_NOTICE and starts the OFFBOARDING approval chain (manager, then HR).
// Everything after that -- checklist, settlement, exit interview, letters --
// is handled by ExitService/AdminExitController already but has no admin UI
// yet; this is deliberately scoped to just getting an exit started.
export function initiateExit(req: InitiateExitRequest) {
  return apiClient.post<ExitRequestResponse>('/api/admin/exits', req).then((r) => r.data)
}

// Backs the Employees admin page's exit panel -- usually zero or one
// result, a list only in case of re-hire/re-exit history. Lets the panel
// show an already-in-flight (or already-completed) exit instead of always
// just offering a blank "Initiate Exit" form.
export function listExitsForEmployee(employeeId: number) {
  return apiClient
    .get<Page<ExitRequestResponse>>(`/api/admin/exits/by-employee/${employeeId}`, { params: { size: 5 } })
    .then((r) => r.data.content)
}

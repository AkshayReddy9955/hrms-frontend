import { apiClient } from './client'
import type {
  ApprovalDelegationResponse,
  AttendanceRegularizationResponse,
  BulkDecisionResponse,
  EmployeeResponse,
  LeaveRequestResponse,
  OvertimeRequestResponse,
  Page,
  TeamDashboardTrends,
  TimesheetCompletionResponse,
  TimesheetResponse,
  TimesheetStatus,
  WfhRequestResponse,
} from './types'

// Manager self-service: approve/reject queues for a manager's direct
// reports (or, for a company-wide viewer such as HR_ADMIN — approval.
// view_all — or an actual approval.override holder, the company-wide
// pending queue — see each Mss*Controller's own comment). HR_ADMIN can see
// every pending request but, as of
// V78__hr_admin_approval_visibility_not_authority.sql, can no longer
// approve/reject one outside their own direct reports — approval authority
// stays with whoever the request's policy actually names (Team Lead, then
// Reporting Manager). Gated server-side by mss.access (SecurityConfig),
// held by the MANAGER and HR_ADMIN roles — see V2__seed_rbac_catalog.sql.

// ---- Leave ------------------------------------------------------------

export function pendingLeaveForTeam(page = 0, size = 20) {
  return apiClient
    .get<Page<LeaveRequestResponse>>('/api/mss/leave/pending', { params: { page, size } })
    .then((r) => r.data)
}

export function teamLeaveHistory(page = 0, size = 20) {
  return apiClient
    .get<Page<LeaveRequestResponse>>('/api/mss/leave/history', { params: { page, size } })
    .then((r) => r.data)
}

export function approveLeave(id: number, note?: string) {
  return apiClient.post<LeaveRequestResponse>(`/api/mss/leave/${id}/approve`, note ? { note } : {}).then((r) => r.data)
}

export function rejectLeave(id: number, note?: string) {
  return apiClient.post<LeaveRequestResponse>(`/api/mss/leave/${id}/reject`, note ? { note } : {}).then((r) => r.data)
}

// ---- Overtime ---------------------------------------------------------

export function pendingOvertimeForTeam(page = 0, size = 20) {
  return apiClient
    .get<Page<OvertimeRequestResponse>>('/api/mss/overtime/pending', { params: { page, size } })
    .then((r) => r.data)
}

export function approveOvertime(id: number, note?: string) {
  return apiClient
    .post<OvertimeRequestResponse>(`/api/mss/overtime/${id}/approve`, note ? { note } : {})
    .then((r) => r.data)
}

export function rejectOvertime(id: number, note?: string) {
  return apiClient
    .post<OvertimeRequestResponse>(`/api/mss/overtime/${id}/reject`, note ? { note } : {})
    .then((r) => r.data)
}

// ---- Regularization -----------------------------------------------------

export function pendingRegularizationsForTeam(page = 0, size = 20) {
  return apiClient
    .get<Page<AttendanceRegularizationResponse>>('/api/mss/regularizations/pending', { params: { page, size } })
    .then((r) => r.data)
}

export function approveRegularization(id: number, note?: string) {
  return apiClient
    .post<AttendanceRegularizationResponse>(`/api/mss/regularizations/${id}/approve`, note ? { note } : {})
    .then((r) => r.data)
}

export function rejectRegularization(id: number, note?: string) {
  return apiClient
    .post<AttendanceRegularizationResponse>(`/api/mss/regularizations/${id}/reject`, note ? { note } : {})
    .then((r) => r.data)
}

// ---- WFH ------------------------------------------------------------------

export function pendingWfhForTeam(page = 0, size = 20) {
  return apiClient.get<Page<WfhRequestResponse>>('/api/mss/wfh/pending', { params: { page, size } }).then((r) => r.data)
}

export function approveWfh(id: number, note?: string) {
  return apiClient.post<WfhRequestResponse>(`/api/mss/wfh/${id}/approve`, note ? { note } : {}).then((r) => r.data)
}

export function rejectWfh(id: number, note?: string) {
  return apiClient.post<WfhRequestResponse>(`/api/mss/wfh/${id}/reject`, note ? { note } : {}).then((r) => r.data)
}

// ---- Timesheet --------------------------------------------------------

export function teamDashboardTrends(weeks = 12) {
  return apiClient
    .get<TeamDashboardTrends>('/api/mss/dashboard/trends', { params: { weeks } })
    .then((r) => r.data)
}


export function pendingTimesheetsForTeam(page = 0, size = 20) {
  return apiClient
    .get<Page<TimesheetResponse>>('/api/mss/timesheets/pending', { params: { page, size } })
    .then((r) => r.data)
}

export function approveTimesheet(id: number, note?: string) {
  return apiClient
    .post<TimesheetResponse>(`/api/mss/timesheets/${id}/approve`, note ? { note } : {})
    .then((r) => r.data)
}

export function rejectTimesheet(id: number, note?: string) {
  return apiClient
    .post<TimesheetResponse>(`/api/mss/timesheets/${id}/reject`, note ? { note } : {})
    .then((r) => r.data)
}

// Bulk approve/reject — partial-success, see BulkDecisionResponse's own doc comment.
export function approveTimesheetsBatch(ids: number[], note?: string) {
  return apiClient
    .post<BulkDecisionResponse>('/api/mss/timesheets/approve-batch', { ids, note })
    .then((r) => r.data)
}

export function rejectTimesheetsBatch(ids: number[], note?: string) {
  return apiClient
    .post<BulkDecisionResponse>('/api/mss/timesheets/reject-batch', { ids, note })
    .then((r) => r.data)
}

// Who on the manager's own team has logged a complete/partial/zero week for [from, to].
export function teamTimesheetCompletion(from: string, to: string) {
  return apiClient
    .get<TimesheetCompletionResponse[]>('/api/mss/timesheets/completion', { params: { from, to } })
    .then((r) => r.data)
}

// A manager's own self-audit search: every entry they've personally
// approved or rejected, filterable by any combination of employee/project/
// sub-task/client/status/date-range -- all optional. Omitting a filter
// leaves it unset on the wire (axios drops undefined params) rather than
// sending an empty string, matching MssTimesheetController.decided()'s
// @RequestParam(required = false) handling.
export interface SearchDecidedTimesheetsParams {
  status?: TimesheetStatus
  employeeId?: number
  projectId?: number
  subTaskId?: number
  clientId?: number
  from?: string
  to?: string
  page?: number
  size?: number
}

export function searchDecidedTimesheets(params: SearchDecidedTimesheetsParams) {
  return apiClient
    .get<Page<TimesheetResponse>>('/api/mss/timesheets/decided', { params })
    .then((r) => r.data)
}

// ---- Team ---------------------------------------------------------------

// A manager's own direct reports -- backs the employee-wise filter on the
// timesheet self-audit search above. Never someone else's team, regardless
// of who's signed in -- see MssTeamController.myTeam()'s own comment.
export function myTeam(page = 0, size = 100) {
  return apiClient.get<Page<EmployeeResponse>>('/api/mss/team', { params: { page, size } }).then((r) => r.data)
}

// ---- Approval delegation -------------------------------------------------

// Lets a manager (or anyone else who's ever an eligible approver -- see
// ApprovalDelegation's own class doc on the backend) hand their approval
// authority to someone else for a date range, e.g. while they're on leave.
// Self-service only: create()/cancel() both only ever act on the caller's
// own delegations (enforced server-side in ApprovalDelegationService, not
// just by what this UI shows).

export interface CreateApprovalDelegationRequest {
  delegateId: number
  startDate: string
  endDate?: string
  reason?: string
}

export function myApprovalDelegations() {
  return apiClient.get<ApprovalDelegationResponse[]>('/api/mss/approval-delegations').then((r) => r.data)
}

export function approvalDelegationsDelegatedToMe() {
  return apiClient.get<ApprovalDelegationResponse[]>('/api/mss/approval-delegations/delegated-to-me').then((r) => r.data)
}

export function createApprovalDelegation(req: CreateApprovalDelegationRequest) {
  return apiClient.post<ApprovalDelegationResponse>('/api/mss/approval-delegations', req).then((r) => r.data)
}

export function cancelApprovalDelegation(id: number) {
  return apiClient.post<ApprovalDelegationResponse>(`/api/mss/approval-delegations/${id}/cancel`, {}).then((r) => r.data)
}

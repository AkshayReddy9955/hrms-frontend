import { apiClient } from './client'
import type {
  DataQualityReport,
  EmployeeChangeLogEntry,
  Page,
  ProfileChangeRequestResponse,
} from './types'

// HR-side counterparts to api/profile.ts's change-history / change-request
// / completeness calls -- backs the profile-change panel on
// AdminHelpdeskPage, AdminDataQualityPage, and the change-history card on AdminEmployeesPage.

// A profile change request is decided from its helpdesk case (the case's
// sourceType is PROFILE_CHANGE) -- there is no separate queue.
export function helpdeskCaseProfileChange(caseId: number) {
  return apiClient
    .get<ProfileChangeRequestResponse>(`/api/admin/helpdesk/cases/${caseId}/profile-change`)
    .then((r) => r.data)
}

export function approveCaseProfileChange(caseId: number, note?: string) {
  return apiClient
    .post<ProfileChangeRequestResponse>(`/api/admin/helpdesk/cases/${caseId}/profile-change/approve`, { note: note || null })
    .then((r) => r.data)
}

export function rejectCaseProfileChange(caseId: number, note: string) {
  return apiClient
    .post<ProfileChangeRequestResponse>(`/api/admin/helpdesk/cases/${caseId}/profile-change/reject`, { note })
    .then((r) => r.data)
}

export function employeeChangeLog(employeeId: number, page = 0, size = 10) {
  return apiClient
    .get<Page<EmployeeChangeLogEntry>>(`/api/admin/employees/${employeeId}/change-log`, { params: { page, size } })
    .then((r) => r.data)
}

export function dataQualityReport() {
  return apiClient.get<DataQualityReport>('/api/admin/data-quality').then((r) => r.data)
}

import { apiClient } from './client'
import type {
  CelebrationsResponse,
  EmergencyContactRelation,
  EmployeeChangeLogEntry,
  EmployeeResponse,
  MyCompleteness,
  OrgChartNode,
  Page,
  ProfileChangeRequestResponse,
  ProfileFieldKey,
} from './types'

// The self-service counterpart to api/employees.ts's admin-only endpoints --
// backs EssProfilePage.tsx. See EssProfileController on the backend: every
// one of these acts on the signed-in employee's own record (no id in the
// path or body), and covers exactly the fields HR doesn't need to gatekeep
// (contact/personal/bank details, password) -- department, designation,
// manager, job grade, and the other organizational fields stay admin-only
// (AdminEmployeeController's changeAssignment()/updateEmploymentDetails()),
// since those drive approval chains, payroll, and compliance reporting and
// shouldn't be self-assignable.

/** Full profile for the signed-in employee, including bank details -- same EmployeeResponse shape AdminEmployeesPage uses, just scoped to "me". */
export function myProfile() {
  return apiClient.get<EmployeeResponse>('/api/ess/profile/me').then((r) => r.data)
}

export interface UpdateMyContactDetailsRequest {
  phoneCountryCode?: string | null
  phone?: string | null
  address?: string | null
}

export function updateMyContactDetails(req: UpdateMyContactDetailsRequest) {
  return apiClient.put<EmployeeResponse>('/api/ess/profile/contact-details', req).then((r) => r.data)
}

export interface UpdateMyPersonalDetailsRequest {
  gender?: string | null
  maritalStatus?: string | null
}

export function updateMyPersonalDetails(req: UpdateMyPersonalDetailsRequest) {
  return apiClient.put<EmployeeResponse>('/api/ess/profile/personal-details', req).then((r) => r.data)
}

export interface UpdateMyBankDetailsRequest {
  bankAccountNumber?: string | null
  bankName?: string | null
  bankIfscCode?: string | null
  bankBranch?: string | null
}

export function updateMyBankDetails(req: UpdateMyBankDetailsRequest) {
  return apiClient.put<EmployeeResponse>('/api/ess/profile/bank-details', req).then((r) => r.data)
}

export interface ChangeMyPasswordRequest {
  currentPassword: string
  newPassword: string
}

// No response body -- see EssProfileController.changePassword(), a plain
// void 200 on success (errors, e.g. wrong currentPassword, surface as a
// rejected promise the caller catches with getErrorMessage()).
export function changeMyPassword(req: ChangeMyPasswordRequest) {
  return apiClient.put<void>('/api/ess/profile/password', req).then(() => undefined)
}

export interface UpdateMyEmergencyContactsRequest {
  primaryContactName?: string | null
  primaryContactCountryCode?: string | null
  primaryContactPhone?: string | null
  primaryContactRelation?: EmergencyContactRelation | null
  secondaryContactName?: string | null
  secondaryContactCountryCode?: string | null
  secondaryContactPhone?: string | null
  secondaryContactRelation?: EmergencyContactRelation | null
}

export function updateMyEmergencyContacts(req: UpdateMyEmergencyContactsRequest) {
  return apiClient.put<EmployeeResponse>('/api/ess/profile/emergency-contacts', req).then((r) => r.data)
}

/** The whole company's reporting tree (a forest -- usually one root), read-only, for every signed-in employee. */
export function companyOrgChart() {
  return apiClient.get<OrgChartNode[]>('/api/ess/org-chart').then((r) => r.data)
}

// ---- Change history, change requests, completeness, celebrations ----

/** The signed-in employee's own field-level change history, newest first. */
export function myChangeLog(page = 0, size = 10) {
  return apiClient
    .get<Page<EmployeeChangeLogEntry>>('/api/ess/profile/change-log', { params: { page, size } })
    .then((r) => r.data)
}

/**
 * Asks HR to change fields on my own profile -- changes maps a ProfileField
 * key to the requested new value. Nothing changes until HR approves (see
 * ProfileChangeRequestService).
 */
export function submitProfileChangeRequest(changes: Partial<Record<ProfileFieldKey, string>>, reason: string | null) {
  return apiClient
    .post<ProfileChangeRequestResponse>('/api/ess/profile/change-requests', { changes, reason })
    .then((r) => r.data)
}

export function myProfileChangeRequests(page = 0, size = 20) {
  return apiClient
    .get<Page<ProfileChangeRequestResponse>>('/api/ess/profile/change-requests', { params: { page, size } })
    .then((r) => r.data)
}

export function cancelProfileChangeRequest(id: number) {
  return apiClient.post<ProfileChangeRequestResponse>(`/api/ess/profile/change-requests/${id}/cancel`).then((r) => r.data)
}

export function myProfileCompleteness() {
  return apiClient.get<MyCompleteness>('/api/ess/profile/completeness').then((r) => r.data)
}

/** Upcoming birthdays/anniversaries within `days`, plus joiners from the last `newJoinerDays`. Day/month only -- no birth year. */
export function celebrations(days = 30, newJoinerDays = 30) {
  return apiClient
    .get<CelebrationsResponse>('/api/ess/celebrations', { params: { days, newJoinerDays } })
    .then((r) => r.data)
}

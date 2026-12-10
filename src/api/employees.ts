import { apiClient } from './client'
import type { EmployeeResponse, Page } from './types'

export interface EmployeeOption {
  id: number
  employeeCode: string
  name: string
  department: string | null
  designation: string | null
}

// Full detail for one employee, including the *Id fields EmployeeOption
// above doesn't carry — used by AdminEmployeesPage to pre-fill the "change
// manager" form with the employee's OTHER current assignment fields (see
// changeEmployeeManager()'s own comment for why those need to be resent).
export function getEmployee(id: number) {
  return apiClient.get<EmployeeResponse>(`/api/admin/employees/${id}`).then((r) => r.data)
}

export interface SearchEmployeesParams {
  name?: string
  employeeCode?: string
  departmentId?: number
  designationId?: number
  page?: number
  size?: number
}

// The browsable, filterable employee directory on AdminEmployeesPage —
// every filter is optional and applied server-side (see
// AdminEmployeeController.list()'s own comment). Also the backing query
// for searchEmployeeOptions() below, which just narrows it to a small page
// keyed by name for use as a SearchSelect loadOptions.
export function searchEmployeesAdmin(params: SearchEmployeesParams = {}) {
  const { name, employeeCode, departmentId, designationId, page = 0, size = 20 } = params
  return apiClient
    .get<Page<EmployeeResponse>>('/api/admin/employees', {
      params: { name, employeeCode, departmentId, designationId, page, size },
    })
    .then((r) => r.data)
}

// Debounced typeahead for every employee picker (SearchSelect's
// loadOptions) — reuses the same server-side name search
// searchEmployeesAdmin() above hits, capped to one small page instead of
// the old listEmployeesForPicker()'s unconditional 1000-row fetch, so the
// picker's cost stays flat as headcount grows instead of scaling with the
// whole roster. excludeId drops one id (typically the employee currently
// being edited, who can't be their own manager/team lead) from the
// results without a second round trip or a client-side re-filter.
export interface SearchEmployeeOptionsParams {
  size?: number
  excludeId?: number
}

export function searchEmployeeOptions(
  query: string,
  { size = 20, excludeId }: SearchEmployeeOptionsParams = {},
): Promise<EmployeeOption[]> {
  return searchEmployeesAdmin({ name: query.trim() || undefined, size }).then((page) =>
    page.content
      .filter((e) => e.id !== excludeId)
      .map((e) => ({
        id: e.id,
        employeeCode: e.employeeCode,
        name: e.name,
        department: e.department,
        designation: e.designation,
      })),
  )
}

// Mirrors AdminEmployeeController.CreateEmployeeRequest exactly — id,
// roles, and employmentStatus are deliberately not accepted there (see
// that record's own doc comment), so they don't appear here either. The
// new hire is created with just the EMPLOYEE role; use updateEmployeeRoles()
// afterward for anything beyond that (e.g. also granting MANAGER).
export interface CreateEmployeeRequest {
  employeeCode: string
  name: string
  email: string
  phoneCountryCode?: string
  phone?: string
  dateOfBirth?: string
  dateOfJoining?: string
  departmentId?: number | null
  designationId?: number | null
  managerId?: number | null
  bankAccountNumber?: string
  address?: string
  initialPassword: string
  // Everything below is optional -- a brand new hire's full profile isn't
  // always known at creation time, same as department/designation/manager
  // above always were. Fill these in later via updateEmploymentDetails()/
  // changeAssignment()/updatePersonalDetails() if left unset here.
  gender?: string | null
  maritalStatus?: string | null
  employmentType?: string | null
  locationId?: number | null
  jobGradeId?: number | null
  teamId?: number | null
  costCenterId?: number | null
  teamLeadId?: number | null
}

export function createEmployee(req: CreateEmployeeRequest) {
  return apiClient.post<EmployeeResponse>('/api/admin/employees', req).then((r) => r.data)
}

// The only endpoint that can change an employee's roles — requires
// role.manage (see AdminEmployeeController.updateRoles()'s own doc
// comment), a separate, narrower permission than the plain admin.access
// this app otherwise gates on. If the signed-in admin doesn't hold it, this
// call 403s and AdminEmployeesPage surfaces that via getErrorMessage().
export function updateEmployeeRoles(id: number, roles: string[]) {
  return apiClient.put<EmployeeResponse>(`/api/admin/employees/${id}/roles`, { roles }).then((r) => r.data)
}

export interface ChangeManagerRequest {
  managerId: number | null
  effectiveFrom: string
  reason?: string
  departmentId: number | null
  designationId: number | null
  locationId: number | null
  jobGradeId: number | null
}

// The formal, dated "change manager" action — POST .../assignment-changes
// with changeType MANAGER_CHANGE, which writes a permanent row to
// assignment-history (see EmployeeService.changeAssignment()'s own doc
// comment). Every field is a full replacement, not a patch: null clears
// that field, so the caller must resend the employee's OTHER current
// department/designation/location/jobGrade ids unchanged alongside the new
// managerId — AdminEmployeesPage pre-fills all four from getEmployee().
export function changeEmployeeManager(id: number, req: ChangeManagerRequest) {
  return apiClient
    .post<EmployeeResponse>(`/api/admin/employees/${id}/assignment-changes`, {
      changeType: 'MANAGER_CHANGE',
      managerId: req.managerId,
      effectiveFrom: req.effectiveFrom,
      reason: req.reason || undefined,
      departmentId: req.departmentId,
      designationId: req.designationId,
      locationId: req.locationId,
      jobGradeId: req.jobGradeId,
    })
    .then((r) => r.data)
}

export interface UpdateEmployeeTeamLeadRequest {
  teamLeadId: number | null
  employmentType: string | null
  confirmationDate: string | null
  teamId: number | null
  costCenterId: number | null
}

// Sets who approves this employee's leave/WFH as team lead -- independent
// of, and unrelated to, who they report to via manager. PUTs
// .../employment-details (AdminEmployeeController.updateEmploymentDetails),
// which is NOT historized (unlike changeEmployeeManager()'s
// assignment-changes call above) -- see
// EmployeeService.updateEmploymentDetails()'s own doc comment. Every field
// is a full replacement, not a patch, so the caller must resend the
// employee's OTHER current employmentType/confirmationDate/teamId/
// costCenterId unchanged alongside the new teamLeadId -- AdminEmployeesPage
// pre-fills all four from getEmployee().
export function updateEmployeeTeamLead(id: number, req: UpdateEmployeeTeamLeadRequest) {
  return apiClient
    .put<EmployeeResponse>(`/api/admin/employees/${id}/employment-details`, {
      employmentType: req.employmentType,
      confirmationDate: req.confirmationDate,
      teamId: req.teamId,
      costCenterId: req.costCenterId,
      teamLeadId: req.teamLeadId,
    })
    .then((r) => r.data)
}

// The HR-admin fallback for when an employee can't complete the
// self-service forgot-password flow themselves (no access to their email,
// SMTP down, etc.) — see EmployeeService.resetPassword()'s own doc
// comment. Unlike the self-service flow, this sets the password directly
// with no token and no proof of ownership of the account beyond the
// signed-in admin's own permission, so it's gated behind
// employee.credentials.manage, a narrower permission than plain
// admin.access — a 403 here means the signed-in admin doesn't hold it,
// surfaced the same way updateEmployeeRoles() above documents. Returns
// nothing (void) — the backend endpoint doesn't hand back the employee,
// there's nothing about them that changed except the password itself.
export function resetEmployeePassword(id: number, newPassword: string) {
  return apiClient.post<void>(`/api/admin/employees/${id}/reset-password`, { newPassword }).then(() => undefined)
}

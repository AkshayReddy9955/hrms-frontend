// Mirrors org.springframework.data.domain.Page<T>'s default JSON shape.
export interface Page<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number // current page index, 0-based
  size: number
  first: boolean
  last: boolean
  empty: boolean
}

// Mirrors GlobalExceptionHandler's error body shape.
export interface ApiErrorBody {
  timestamp?: string
  status?: number
  error?: string
  message?: string
  fieldErrors?: Record<string, string>
}

export interface EmployeeSummary {
  id: number
  employeeCode: string
  name: string
  email: string
}

export interface EmployeeMe {
  id: number
  employeeCode: string
  name: string
  email: string
  phone: string | null
  dateOfJoining: string | null
  department: string | null
  designation: string | null
  managerName: string | null
  managerId: number | null
  teamLeadName: string | null
  teamLeadId: number | null
  employmentStatus: string
  roles: string[]
  // Every permission code granted by any of `roles` above -- lets the
  // frontend distinguish "I can see this company-wide list"
  // (approval.view_all) from "I can actually decide any request in it"
  // (approval.override) without duplicating that check server-side. See
  // auth/roleAccess.ts's isApprovalViewOnly().
  permissions: string[]
  location: string | null
  jobGrade: string | null
  team: string | null
  costCenter: string | null
}

// Backs the Leave/WFH "pick your team lead / manager for this request"
// dropdowns (EssLeavePage/EssWfhPage) — a lighter shape than the admin
// EmployeeOption (api/employees.ts) since these endpoints
// (/api/ess/leave/team-leads etc.) are ESS_ACCESS-gated and deliberately
// return only ACTIVE employees holding the TEAM_LEAD/MANAGER role, with
// no department/designation.
export interface ApproverOption {
  id: number
  name: string
  employeeCode: string
}

// Mirrors the backend's EmployeeResponse (com.jaydu.hrms.core.web.dto) —
// used by the admin Employees page (AdminEmployeesPage) to show/edit an
// employee's roles and manager. The *Id fields (departmentId etc.) exist
// alongside the name fields specifically so a "change manager" action can
// resend the employee's OTHER current assignment fields unchanged — see
// EmployeeService.changeAssignment()'s "every field is a full replacement"
// contract on the backend, and changeEmployeeManager() in api/employees.ts.
export interface EmployeeResponse {
  id: number
  employeeCode: string
  name: string
  email: string
  phone: string | null
  // Digits-only ISO calling code, no "+" (e.g. "91") -- see
  // Employee.phoneCountryCode's own doc comment on the backend.
  phoneCountryCode: string | null
  dateOfBirth: string | null
  dateOfJoining: string | null
  department: string | null
  designation: string | null
  managerName: string | null
  departmentId: number | null
  designationId: number | null
  managerId: number | null
  teamLeadName: string | null
  teamLeadId: number | null
  employmentStatus: string
  roles: string[]
  bankAccountNumber: string | null
  employmentType: string | null
  confirmationDate: string | null
  location: string | null
  jobGrade: string | null
  locationId: number | null
  jobGradeId: number | null
  team: string | null
  costCenter: string | null
  teamId: number | null
  costCenterId: number | null
  gender: string | null
  maritalStatus: string | null
  bankName: string | null
  bankIfscCode: string | null
  bankBranch: string | null
  address: string | null
  primaryEmergencyContactName: string | null
  primaryEmergencyContactCountryCode: string | null
  primaryEmergencyContactPhone: string | null
  primaryEmergencyContactRelation: EmergencyContactRelation | null
  secondaryEmergencyContactName: string | null
  secondaryEmergencyContactCountryCode: string | null
  secondaryEmergencyContactPhone: string | null
  secondaryEmergencyContactRelation: EmergencyContactRelation | null
}

// Mirrors com.jaydu.hrms.core.domain.EmergencyContactRelation.
export type EmergencyContactRelation = 'SPOUSE' | 'PARENT' | 'CHILD' | 'SIBLING' | 'RELATIVE' | 'FRIEND' | 'OTHER'

// Mirrors com.jaydu.hrms.core.web.dto.RoleDtos.RoleResponse.
export interface RoleResponse {
  id: number
  name: string
  description: string | null
  system: boolean
  permissions: string[]
}

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'ON_LEAVE' | 'WFH'
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
export type WfhStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
export type RegularizationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
export type OvertimeStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
export type DayPart = 'FULL_DAY' | 'FIRST_HALF' | 'SECOND_HALF'
export type ShiftType = 'FIXED' | 'FLEXIBLE'
export type OvertimeCompensationType = 'PAYOUT' | 'LEAVE_CREDIT'
export type AttendanceDeviceType = 'BIOMETRIC' | 'RFID_KIOSK' | 'MOBILE_APP' | 'ESSL' | 'OTHER'

export interface AttendanceResponse {
  id: number
  employee: EmployeeSummary
  date: string
  clockIn: string | null
  clockOut: string | null
  status: AttendanceStatus | null
  latitude: number | null
  longitude: number | null
  deviceId: string | null
  overtimeMinutes: number | null
  lateArrivalMinutes: number | null
  earlyDepartureMinutes: number | null
  outsideGeofence: boolean | null
}

export interface AttendanceBreakResponse {
  id: number
  breakStart: string
  breakEnd: string | null
}

export interface ShiftResponse {
  id: number
  name: string
  startTime: string
  endTime: string
  type: ShiftType
  gracePeriodMinutes: number
  breakMinutes: number
  standardWorkMinutes: number
}

export interface ShiftAssignmentResponse {
  id: number
  employee: EmployeeSummary
  shift: ShiftResponse
  effectiveFrom: string
  effectiveTo: string | null
}

export interface HolidayResponse {
  id: number
  date: string
  name: string
  locationId: number | null
}

export interface LeaveTypeResponse {
  id: number
  name: string
  defaultAnnualQuota: number
  paid: boolean
  accrualEnabled: boolean
  carryForwardEnabled: boolean
  maxCarryForwardDays: number | null
}

export interface LeaveRequestResponse {
  id: number
  employee: EmployeeSummary
  leaveType: string
  startDate: string
  endDate: string
  dayPart: DayPart
  days: number
  reason: string | null
  status: LeaveStatus
  approverName: string | null
  // The per-request team lead/manager picks this request is routed
  // through -- null only for requests submitted before this feature
  // existed. See LeaveRequestResponse.java's own doc comment.
  teamLeadId: number | null
  teamLeadName: string | null
  managerId: number | null
  managerName: string | null
}

export interface LeaveBalanceResponse {
  leaveType: string
  year: number
  allocated: number
  used: number
  remaining: number
  carriedForward: number
}

export interface WfhRequestResponse {
  id: number
  employee: EmployeeSummary
  startDate: string
  endDate: string
  reason: string | null
  status: WfhStatus
  approverName: string | null
  // Same AssetAllocationResponse shape as issuedAssets below (both come
  // from AssetDtos.AllocationResponse on the backend) -- widened from a
  // bare {id} shape now that the WFH record-detail popup needs the full
  // asset info (tag/model/category) to show what's actually being taken
  // home, not just an opaque id.
  takeHomeAssets: AssetAllocationResponse[]
  requestedAssetCategories: string[]
  assetRequestNote: string | null
  assetRequestFulfilled: boolean
  issuedAssets: AssetAllocationResponse[]
  teamLeadId: number | null
  teamLeadName: string | null
  managerId: number | null
  managerName: string | null
}

export interface AttendanceRegularizationResponse {
  id: number
  employee: EmployeeSummary
  attendanceDate: string
  requestedClockIn: string | null
  requestedClockOut: string | null
  reason: string | null
  status: RegularizationStatus
  approverName: string | null
}

export interface OvertimeRequestResponse {
  id: number
  employee: EmployeeSummary
  attendanceRecordId: number
  attendanceDate: string
  requestedMinutes: number
  reason: string | null
  compensationType: OvertimeCompensationType
  status: OvertimeStatus
  approverName: string | null
  decidedAt: string | null
  decisionNote: string | null
}

export interface AttendanceDeviceResponse {
  id: number
  deviceId: string
  name: string
  deviceType: AttendanceDeviceType
  locationName: string | null
  active: boolean
  lastSeenAt: string | null
}

// ---- Timesheet --------------------------------------------------------

export type TimesheetStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN'

export interface ClientResponse {
  id: number
  code: string
  name: string
  description: string | null
  active: boolean
}

export interface ProjectResponse {
  id: number
  code: string
  name: string
  description: string | null
  active: boolean
  // Nullable — a project doesn't have to be classified under a client, see
  // Project.client's own comment on the backend.
  clientId: number | null
  clientName: string | null
}

export interface SubTaskResponse {
  id: number
  projectId: number
  name: string
  description: string | null
  active: boolean
}

// Restricts a client's projects/sub-tasks to a specific set of employees —
// see ClientAssignment's own class doc on the backend for the
// "unrestricted until someone is explicitly assigned" rule this drives.
export interface ClientAssignmentResponse {
  id: number
  employee: EmployeeSummary
  assignedAt: string
}

export interface TimesheetResponse {
  id: number
  employee: EmployeeSummary
  project: ProjectResponse
  // Nullable — see TimesheetEntry.subTask's own comment on the backend for
  // why an employee can log against just a project.
  subTask: SubTaskResponse | null
  workDate: string
  hours: number
  description: string | null
  status: TimesheetStatus
  submittedAt: string
  decidedAt: string | null
  decidedBy: EmployeeSummary | null
  decisionNote: string | null
}

export interface TimesheetCompletionResponse {
  employee: EmployeeSummary
  totalHours: number
  complete: boolean
}

// One entry of BulkDecisionResponse.failed below — id plus why, mirrors
// MssTimesheetController.BulkDecisionFailure on the backend.
export interface BulkDecisionFailure {
  id: number
  reason: string | null
}

// Partial-success result of POST /api/mss/timesheets/approve-batch and
// /reject-batch — see MssTimesheetController.BulkDecisionResponse's own
// doc comment for why bulk decide doesn't use whole-batch-rejects the way
// submitTimesheetBatch() does.
export interface BulkDecisionResponse {
  succeeded: TimesheetResponse[]
  failed: BulkDecisionFailure[]
}

// ---- MSS team dashboard (GET /api/mss/dashboard/trends) -----------------
// Mirrors MssDashboardDtos on the backend exactly -- see that class's own
// doc comment for what "trend" means (net weekly flow, not a reconstructed
// historical snapshot) and MssDashboardService's for the direct-reports-only
// team scope. weekStart is a LocalDate, serialized as "YYYY-MM-DD".

export interface TimesheetWeekPoint {
  weekStart: string
  hoursLogged: number
  hoursExpected: number
}

export interface LeaveWfhWeekPoint {
  weekStart: string
  leaveDays: number
  wfhDays: number
}

export interface RegularizationWeekPoint {
  weekStart: string
  submitted: number
}

export interface BacklogWeekPoint {
  weekStart: string
  submitted: number
  decided: number
}

export interface TeamDashboardTrends {
  teamSize: number
  timesheetWeekly: TimesheetWeekPoint[]
  leaveWfhWeekly: LeaveWfhWeekPoint[]
  regularizationWeekly: RegularizationWeekPoint[]
  backlogWeekly: BacklogWeekPoint[]
}

// ---- Asset --------------------------------------------------------------

export type AssetStatus = 'AVAILABLE' | 'ALLOCATED' | 'IN_REPAIR' | 'RETIRED'
export type AssetAllocationStatus = 'ALLOCATED' | 'RETURNED'

export interface AssetResponse {
  id: number
  assetTag: string
  category: string
  model: string | null
  serialNumber: string | null
  status: AssetStatus
  purchaseDate: string | null
  purchaseCost: number | null
  usefulLifeMonths: number | null
  salvageValue: number | null
  currentBookValue: number | null
  allocatedTo: EmployeeSummary | null
  warrantyStartDate: string | null
  warrantyMonths: number | null
  warrantyVendor: string | null
  /** Computed by the server: start (or purchase date) + warranty months. */
  warrantyEndDate: string | null
  warrantyStatus: WarrantyStatus
  /** Null = no invoice uploaded. */
  invoiceFileName: string | null
}

export type WarrantyStatus = 'NONE' | 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED'

export interface AssetAllocationResponse {
  id: number
  asset: AssetResponse
  employee: EmployeeSummary
  allocatedDate: string
  returnedDate: string | null
  expectedReturnDate: string | null
  status: AssetAllocationStatus
}

// ---- Helpdesk -------------------------------------------------------------

export type HelpdeskCaseStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'
export type HelpdeskCasePriority = 'LOW' | 'MEDIUM' | 'HIGH'

// Admin-editable catalog now (see AdminHelpdeskCategoriesPage) rather than
// a fixed set — fetch the live list via listHelpdeskCategoriesAdmin()/
// listHelpdeskCategoriesEss() instead of hardcoding names here.
export interface HelpdeskCategoryResponse {
  id: number
  name: string
  system: boolean
}

export interface HelpdeskCaseResponse {
  id: number
  ticketNumber: string
  raisedByName: string
  category: string
  subject: string
  description: string | null
  status: HelpdeskCaseStatus
  priority: HelpdeskCasePriority
  assignedToName: string | null
  resolutionNotes: string | null
  resolvedAt: string | null
  satisfied: boolean | null
  satisfactionFeedback: string | null
  createdAt: string
  sourceType: string | null
  sourceId: number | null
  slaDueAt: string | null
  escalated: boolean
  escalatedAt: string | null
}

export interface HelpdeskCaseCommentResponse {
  id: number
  authorName: string
  message: string
  internal: boolean
  createdAt: string
}

export interface HelpdeskCategoryAssignmentRuleResponse {
  id: number
  categoryId: number
  categoryName: string
  defaultAssigneeEmployeeId: number
  defaultAssigneeName: string
}

// Mirrors com.jaydu.hrms.core.web.dto.OrgDtos.DepartmentResponse /
// DesignationResponse — used to populate the department/designation
// dropdowns on the "new employee" form (AdminEmployeesPage).
export interface DepartmentResponse {
  id: number
  name: string
  code: string
  businessUnitId: number | null
  businessUnitName: string | null
}

export interface DesignationResponse {
  id: number
  title: string
  level: number
}

// ---- Policies -------------------------------------------------------------
// Mirrors com.jaydu.hrms.core.web.dto.OnboardingComplianceDtos.
// PolicyResponse (admin) / PolicyAcknowledgementStatus (employee view).

export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN' | 'CONSULTANT'

export interface PolicyResponse {
  id: number
  title: string
  content: string
  version: number
  active: boolean
  mandatory: boolean
  groupId: number
  departmentId: number | null
  departmentName: string | null
  locationId: number | null
  locationName: string | null
  employmentType: EmploymentType | null
  attachmentFileName: string | null
}

export interface PolicyAcknowledgementStatus {
  policyId: number
  title: string
  content: string
  version: number
  mandatory: boolean
  attachmentFileName: string | null
  acknowledged: boolean
}

export interface PolicyComplianceUnacknowledgedEmployee {
  id: number
  name: string
  employeeCode: string
}

export interface PolicyComplianceSummary {
  policyId: number
  title: string
  version: number
  totalEmployees: number
  acknowledgedCount: number
  unacknowledged: PolicyComplianceUnacknowledgedEmployee[]
}

export interface ApprovalDelegationResponse {
  id: number
  delegator: EmployeeSummary
  delegate: EmployeeSummary
  startDate: string
  endDate: string | null
  reason: string | null
  revoked: boolean
  // Computed server-side (not revoked, startDate <= today <= endDate with a
  // null endDate meaning open-ended) -- see ApprovalDelegationDtos
  // .ApprovalDelegationResponse.from() on the backend. Drives whether the
  // UI shows "Active" vs "Upcoming"/"Ended"/"Cancelled".
  active: boolean
}

// One node of the company reporting tree (EmployeeService.orgChart() on the
// backend) -- reports are this employee's direct reports, recursively.
export interface OrgChartNode {
  id: number
  employeeCode: string
  name: string
  designationTitle: string | null
  departmentName: string | null
  employmentStatus: string | null
  teamLeadId: number | null
  teamLeadName: string | null
  reports: OrgChartNode[]
}

// ---- Employee change history / profile change requests / celebrations / data quality ----

// Mirrors com.jaydu.hrms.core.web.dto.EmployeeChangeLogResponse.
export interface EmployeeChangeLogEntry {
  id: number
  fieldKey: string
  fieldLabel: string
  oldValue: string | null
  newValue: string | null
  source: 'PROFILE_EDIT' | 'ASSIGNMENT' | 'EMPLOYMENT' | 'PROBATION' | 'ACCOUNT' | 'CHANGE_REQUEST'
  note: string | null
  changedBy: string | null
  changedAt: string
}

// Mirrors com.jaydu.hrms.core.domain.ProfileField.
export type ProfileFieldKey =
  | 'NAME'
  | 'DATE_OF_BIRTH'
  | 'GENDER'
  | 'MARITAL_STATUS'
  | 'PHONE_COUNTRY_CODE'
  | 'PHONE'
  | 'ADDRESS'
  | 'BANK_ACCOUNT_NUMBER'
  | 'BANK_NAME'
  | 'BANK_IFSC_CODE'
  | 'BANK_BRANCH'

export interface ProfileChangeItemResponse {
  field: ProfileFieldKey
  label: string
  sensitive: boolean
  oldValue: string | null
  newValue: string | null
}

// Mirrors com.jaydu.hrms.core.web.dto.ProfileChangeRequestResponse.
export interface ProfileChangeRequestResponse {
  id: number
  employeeId: number
  employeeCode: string
  employeeName: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
  reason: string | null
  requestedAt: string
  approverName: string | null
  decidedAt: string | null
  decisionNote: string | null
  helpdeskCaseId: number | null
  items: ProfileChangeItemResponse[]
}

// Mirrors CelebrationService.Celebration / Celebrations.
export interface CelebrationEntry {
  employeeId: number
  name: string
  employeeCode: string
  designationTitle: string | null
  departmentName: string | null
  date: string
  daysAway: number
  years: number | null
}

export interface CelebrationsResponse {
  today: string
  windowDays: number
  newJoinerDays: number
  birthdays: CelebrationEntry[]
  anniversaries: CelebrationEntry[]
  newJoiners: CelebrationEntry[]
}

// Mirrors EmployeeDataQualityService's records.
export interface DataQualityCheckRef {
  key: string
  label: string
  owner: 'EMPLOYEE' | 'HR'
}

export interface DataQualityEmployeeScore {
  id: number
  employeeCode: string
  name: string
  departmentName: string | null
  score: number
  missing: DataQualityCheckRef[]
}

export interface DataQualityFieldGap {
  key: string
  label: string
  owner: 'EMPLOYEE' | 'HR'
  missingCount: number
  applicableCount: number
  employees: { id: number; employeeCode: string; name: string; departmentName: string | null }[]
  truncated: boolean
}

export interface DataQualityIssue {
  type: string
  label: string
  severity: 'HIGH' | 'MEDIUM' | 'LOW'
  count: number
  employees: { id: number; employeeCode: string; name: string; detail: string }[]
}

export interface DataQualityReport {
  generatedOn: string
  employeeCount: number
  averageScore: number
  distribution: { excellent: number; good: number; fair: number; poor: number }
  fieldGaps: DataQualityFieldGap[]
  departments: { departmentName: string; employeeCount: number; averageScore: number }[]
  issues: DataQualityIssue[]
  employees: DataQualityEmployeeScore[]
  employeesTruncated: boolean
}

export interface MyCompleteness {
  score: number
  completedChecks: number
  totalChecks: number
  missing: DataQualityCheckRef[]
}

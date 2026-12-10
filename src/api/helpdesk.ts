import { apiClient } from './client'
import type {
  HelpdeskCaseCommentResponse,
  HelpdeskCaseResponse,
  HelpdeskCasePriority,
  HelpdeskCaseStatus,
  HelpdeskCategoryAssignmentRuleResponse,
  HelpdeskCategoryResponse,
  Page,
} from './types'

// ---- ESS ----------------------------------------------------------------

// Read-only category catalog any ess.access holder can browse — used to
// populate the category picker when raising a case. See
// HelpdeskCategoryResponse's own comment.
export function listHelpdeskCategoriesEss() {
  return apiClient.get<HelpdeskCategoryResponse[]>('/api/ess/helpdesk/categories').then((r) => r.data)
}

export interface CreateHelpdeskCaseRequest {
  categoryId: number
  subject: string
  description?: string
  priority?: HelpdeskCasePriority
}

export function createHelpdeskCase(req: CreateHelpdeskCaseRequest) {
  return apiClient.post<HelpdeskCaseResponse>('/api/ess/helpdesk/cases', req).then((r) => r.data)
}

export interface MyCasesParams {
  status?: HelpdeskCaseStatus
  categoryId?: number
  page?: number
  size?: number
}

export function myHelpdeskCases(params: MyCasesParams = {}) {
  const { status, categoryId, page = 0, size = 20 } = params
  return apiClient
    .get<Page<HelpdeskCaseResponse>>('/api/ess/helpdesk/cases', { params: { status, categoryId, page, size } })
    .then((r) => r.data)
}

export function getMyHelpdeskCase(id: number) {
  return apiClient.get<HelpdeskCaseResponse>(`/api/ess/helpdesk/cases/${id}`).then((r) => r.data)
}

export function myHelpdeskCaseComments(id: number, page = 0, size = 50) {
  return apiClient
    .get<Page<HelpdeskCaseCommentResponse>>(`/api/ess/helpdesk/cases/${id}/comments`, { params: { page, size } })
    .then((r) => r.data)
}

export function addMyHelpdeskComment(id: number, message: string) {
  return apiClient
    .post<HelpdeskCaseCommentResponse>(`/api/ess/helpdesk/cases/${id}/comments`, { message })
    .then((r) => r.data)
}

// A "not satisfied" rating automatically reopens the case — see
// EssHelpdeskController.rate()'s own comment.
export function rateHelpdeskResolution(id: number, satisfied: boolean, feedback?: string) {
  return apiClient
    .post<HelpdeskCaseResponse>(`/api/ess/helpdesk/cases/${id}/rate`, { satisfied, feedback })
    .then((r) => r.data)
}

// ---- Admin ----------------------------------------------------------------

export interface AdminCasesParams {
  status?: HelpdeskCaseStatus
  categoryId?: number
  priority?: HelpdeskCasePriority
  assignedToId?: number
  fromDate?: string
  toDate?: string
  q?: string
  page?: number
  size?: number
}

export function listHelpdeskCasesAdmin(params: AdminCasesParams = {}) {
  const { page = 0, size = 20, ...rest } = params
  return apiClient
    .get<Page<HelpdeskCaseResponse>>('/api/admin/helpdesk/cases', { params: { ...rest, page, size } })
    .then((r) => r.data)
}

export function getHelpdeskCaseAdmin(id: number) {
  return apiClient.get<HelpdeskCaseResponse>(`/api/admin/helpdesk/cases/${id}`).then((r) => r.data)
}

export function helpdeskCaseCommentsAdmin(id: number, page = 0, size = 50) {
  return apiClient
    .get<Page<HelpdeskCaseCommentResponse>>(`/api/admin/helpdesk/cases/${id}/comments`, { params: { page, size } })
    .then((r) => r.data)
}

export function addHelpdeskCommentAdmin(id: number, message: string) {
  return apiClient
    .post<HelpdeskCaseCommentResponse>(`/api/admin/helpdesk/cases/${id}/comments`, { message })
    .then((r) => r.data)
}

// HR/agent-only note — the case raiser never sees this (see AdminHelpdeskController.addInternalNote()).
export function addHelpdeskInternalNote(id: number, message: string) {
  return apiClient
    .post<HelpdeskCaseCommentResponse>(`/api/admin/helpdesk/cases/${id}/internal-notes`, { message })
    .then((r) => r.data)
}

export function assignHelpdeskCase(id: number, assigneeEmployeeId: number) {
  return apiClient
    .post<HelpdeskCaseResponse>(`/api/admin/helpdesk/cases/${id}/assign`, { assigneeEmployeeId })
    .then((r) => r.data)
}

export function updateHelpdeskCaseStatus(id: number, status: HelpdeskCaseStatus, resolutionNotes?: string) {
  return apiClient
    .post<HelpdeskCaseResponse>(`/api/admin/helpdesk/cases/${id}/status`, { status, resolutionNotes })
    .then((r) => r.data)
}

export function reopenHelpdeskCase(id: number, reason?: string) {
  return apiClient.post<HelpdeskCaseResponse>(`/api/admin/helpdesk/cases/${id}/reopen`, { reason }).then((r) => r.data)
}

export function listHelpdeskCategoryRules() {
  return apiClient.get<HelpdeskCategoryAssignmentRuleResponse[]>('/api/admin/helpdesk/category-rules').then((r) => r.data)
}

// Upsert — replaces any existing rule for this category rather than duplicating it.
export function setHelpdeskCategoryRule(categoryId: number, defaultAssigneeEmployeeId: number) {
  return apiClient
    .put<HelpdeskCategoryAssignmentRuleResponse>(`/api/admin/helpdesk/category-rules/${categoryId}`, {
      defaultAssigneeEmployeeId,
    })
    .then((r) => r.data)
}

export function deleteHelpdeskCategoryRule(categoryId: number) {
  return apiClient.delete<void>(`/api/admin/helpdesk/category-rules/${categoryId}`).then((r) => r.data)
}

// ---- Admin: category catalog ---------------------------------------------
// "Admin can add or delete helpdesk ticket categories" — see
// HelpdeskCategoryResponse's own comment for why this is a fetched list
// rather than a hardcoded array. A system category (system: true — LEAVE/
// WFH/OTHER) can't be renamed or deleted; the backend rejects that with a
// clear error message (see HelpdeskService.renameCategory()/
// deleteCategory()'s own doc comments), surfaced via getErrorMessage().

export function listHelpdeskCategoriesAdmin() {
  return apiClient.get<HelpdeskCategoryResponse[]>('/api/admin/helpdesk/categories').then((r) => r.data)
}

export function createHelpdeskCategory(name: string) {
  return apiClient.post<HelpdeskCategoryResponse>('/api/admin/helpdesk/categories', { name }).then((r) => r.data)
}

export function renameHelpdeskCategory(id: number, name: string) {
  return apiClient.put<HelpdeskCategoryResponse>(`/api/admin/helpdesk/categories/${id}`, { name }).then((r) => r.data)
}

export function deleteHelpdeskCategory(id: number) {
  return apiClient.delete<void>(`/api/admin/helpdesk/categories/${id}`).then((r) => r.data)
}

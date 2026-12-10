import { apiClient } from './client'
import type { ClientAssignmentResponse, ClientResponse, Page, ProjectResponse, SubTaskResponse, TimesheetResponse } from './types'

// ---- ESS --------------------------------------------------------------

export interface SubmitTimesheetRequest {
  projectId: number
  // Optional — see TimesheetEntry.subTask's own comment on the backend.
  subTaskId?: number
  workDate: string
  hours: number
  description?: string
}

export function submitTimesheet(req: SubmitTimesheetRequest) {
  return apiClient.post<TimesheetResponse>('/api/ess/timesheets', req).then((r) => r.data)
}

// A week's (or any batch's) worth of entries in one request, one submit
// button — see TimesheetService.submitBatch()'s own whole-batch-rejects
// contract on the backend: the first invalid entry fails the whole batch.
export function submitTimesheetBatch(entries: SubmitTimesheetRequest[]) {
  return apiClient.post<TimesheetResponse[]>('/api/ess/timesheets/batch', { entries }).then((r) => r.data)
}

export function withdrawTimesheet(id: number) {
  return apiClient.delete<TimesheetResponse>(`/api/ess/timesheets/${id}`).then((r) => r.data)
}

export function myTimesheetHistory(page = 0, size = 20) {
  return apiClient
    .get<Page<TimesheetResponse>>('/api/ess/timesheets/history', { params: { page, size } })
    .then((r) => r.data)
}

// Backs "Copy last day"/"Copy last week" on EssTimesheetPage — the
// signed-in employee's own PENDING/APPROVED entries in [from, to], read-
// only (nothing is copied server-side; the page shifts workDate forward
// and pre-fills new "log time" rows the employee still reviews and
// submits themselves via submitTimesheetBatch() above).
export function myTimesheetEntriesInRange(from: string, to: string) {
  return apiClient.get<TimesheetResponse[]>('/api/ess/timesheets/entries', { params: { from, to } }).then((r) => r.data)
}

// Only projects still open to logging time — see EssTimesheetController's own comment.
// assignedOnly narrows to clients/projects the signed-in caller can actually
// submit against (see ClientAssignment) — EssTimesheetPage's own submission
// picker passes true; MssTimesheetPage's team-search filter dropdowns call
// this with no argument (false, the default) so a manager can still filter
// by every client/project their team logged against, not just the ones the
// manager themselves is assigned to — see EssTimesheetController's own
// comment on activeProjects() for why that distinction matters.
export function activeProjectsEss(assignedOnly = false) {
  return apiClient
    .get<ProjectResponse[]>('/api/ess/timesheets/projects', { params: { assignedOnly } })
    .then((r) => r.data)
}

// Top of the Client -> Project -> Sub-task cascade — only active clients, same reasoning (including assignedOnly) as activeProjectsEss().
export function activeClientsEss(assignedOnly = false) {
  return apiClient
    .get<ClientResponse[]>('/api/ess/timesheets/clients', { params: { assignedOnly } })
    .then((r) => r.data)
}

// Narrows to the given project's sub-tasks once one is chosen — only active sub-tasks, same reasoning (including assignedOnly) as activeProjectsEss().
export function activeSubTasksEss(projectId: number, assignedOnly = false) {
  return apiClient
    .get<SubTaskResponse[]>('/api/ess/timesheets/subtasks', { params: { projectId, assignedOnly } })
    .then((r) => r.data)
}

// ---- Admin (clients) ----------------------------------------------------

export function listClientsAdmin() {
  return apiClient.get<ClientResponse[]>('/api/admin/clients').then((r) => r.data)
}

export interface SaveClientRequest {
  code: string
  name: string
  description?: string | null
  active?: boolean
}

export function createClient(req: SaveClientRequest) {
  return apiClient.post<ClientResponse>('/api/admin/clients', req).then((r) => r.data)
}

export function updateClient(id: number, req: Required<SaveClientRequest>) {
  return apiClient.put<ClientResponse>(`/api/admin/clients/${id}`, req).then((r) => r.data)
}

// ---- Admin (projects) -----------------------------------------------------

export function listProjectsAdmin() {
  return apiClient.get<ProjectResponse[]>('/api/admin/projects').then((r) => r.data)
}

export interface SaveProjectRequest {
  code: string
  name: string
  description?: string | null
  // Nullable/optional — see Project.client's own comment on the backend for
  // why a project can stay usable with no client at all.
  clientId?: number | null
  active?: boolean
}

export function createProject(req: SaveProjectRequest) {
  return apiClient.post<ProjectResponse>('/api/admin/projects', req).then((r) => r.data)
}

export function updateProject(id: number, req: Required<SaveProjectRequest>) {
  return apiClient.put<ProjectResponse>(`/api/admin/projects/${id}`, req).then((r) => r.data)
}

// ---- Admin (sub-tasks) ----------------------------------------------------

// Unfiltered when projectId is omitted, scoped to one project when supplied — mirrors AdminSubTaskController.list() on the backend.
export function listSubTasksAdmin(projectId?: number) {
  return apiClient
    .get<SubTaskResponse[]>('/api/admin/sub-tasks', { params: projectId ? { projectId } : {} })
    .then((r) => r.data)
}

export interface SaveSubTaskRequest {
  name: string
  description?: string | null
  active?: boolean
}

export function createSubTask(projectId: number, req: SaveSubTaskRequest) {
  return apiClient.post<SubTaskResponse>('/api/admin/sub-tasks', { projectId, ...req }).then((r) => r.data)
}

export function updateSubTask(id: number, req: Required<SaveSubTaskRequest>) {
  return apiClient.put<SubTaskResponse>(`/api/admin/sub-tasks/${id}`, req).then((r) => r.data)
}

// ---- Admin (client assignments) -------------------------------------------

// Restricts a client's projects/sub-tasks to a specific set of employees —
// see AdminClientAssignmentController's own comment on the backend for the
// "unrestricted until someone is explicitly assigned" default: a client
// with no assignments listed here is still open to everyone.
export function listClientAssignments(clientId: number) {
  return apiClient.get<ClientAssignmentResponse[]>(`/api/admin/clients/${clientId}/assignments`).then((r) => r.data)
}

export function assignEmployeeToClient(clientId: number, employeeId: number) {
  return apiClient
    .post<ClientAssignmentResponse>(`/api/admin/clients/${clientId}/assignments`, { employeeId })
    .then((r) => r.data)
}

export function unassignEmployeeFromClient(clientId: number, employeeId: number) {
  return apiClient.delete<void>(`/api/admin/clients/${clientId}/assignments/${employeeId}`).then(() => undefined)
}

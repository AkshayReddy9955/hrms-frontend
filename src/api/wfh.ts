import { apiClient } from './client'
import type { ApproverOption, Page, WfhRequestResponse } from './types'

export interface ApplyWfhRequest {
  startDate: string
  endDate: string
  reason?: string
  takeHomeAssetAllocationIds?: number[]
  requestedAssetCategoryIds?: number[]
  assetRequestNote?: string
  teamLeadId: number
  managerId: number
}

export function applyWfh(req: ApplyWfhRequest) {
  return apiClient.post<WfhRequestResponse>('/api/ess/wfh/apply', req).then((r) => r.data)
}

// Same shape/rationale as leaveTeamLeadOptions()/leaveManagerOptions() in
// api/leave.ts -- kept as separate WFH-specific endpoints (rather than
// reusing the leave ones) since WfhController's endpoint is what's
// ESS_ACCESS-gated here and the two modules are otherwise independent.
export function wfhTeamLeadOptions() {
  return apiClient.get<ApproverOption[]>('/api/ess/wfh/team-leads').then((r) => r.data)
}

export function wfhManagerOptions() {
  return apiClient.get<ApproverOption[]>('/api/ess/wfh/managers').then((r) => r.data)
}

export function cancelWfh(id: number) {
  return apiClient.post<WfhRequestResponse>(`/api/ess/wfh/${id}/cancel`).then((r) => r.data)
}

export function myWfhHistory(page = 0, size = 20) {
  return apiClient.get<Page<WfhRequestResponse>>('/api/ess/wfh/history', { params: { page, size } }).then((r) => r.data)
}

// ---- Admin (asset fulfillment queue) --------------------------------------

export function pendingWfhAssetFulfillment(page = 0, size = 20) {
  return apiClient
    .get<Page<WfhRequestResponse>>('/api/admin/wfh-asset-requests', { params: { page, size } })
    .then((r) => r.data)
}

export function markWfhAssetFulfilled(id: number, assetIds: number[]) {
  return apiClient
    .post<WfhRequestResponse>(`/api/admin/wfh-asset-requests/${id}/mark-fulfilled`, { assetIds })
    .then((r) => r.data)
}

// ---- Admin (asset return, once the employee is back from WFH) ------------

export function awaitingWfhAssetReturn(page = 0, size = 20) {
  return apiClient
    .get<Page<WfhRequestResponse>>('/api/admin/wfh-asset-requests/awaiting-return', { params: { page, size } })
    .then((r) => r.data)
}

export function returnWfhAssets(id: number) {
  return apiClient.post<WfhRequestResponse>(`/api/admin/wfh-asset-requests/${id}/return-assets`).then((r) => r.data)
}

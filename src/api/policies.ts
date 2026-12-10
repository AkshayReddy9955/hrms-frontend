import { apiClient } from './client'
import type { EmploymentType, PolicyAcknowledgementStatus, PolicyComplianceSummary, PolicyResponse } from './types'

// Company policies — see com.jaydu.hrms.core.web.EssPolicyController /
// AdminPolicyController on the backend. Publishing always creates a new
// Policy row (there's no update-in-place endpoint — HR republishes rather
// than silently rewriting a policy employees may have already read); pass
// supersedesPolicyId to explicitly link the new row into an existing
// version lineage (see Policy.groupId's own doc comment on the backend) —
// leave it undefined to start a brand-new policy.

// ---- ESS (read-only) -------------------------------------------------------

/** Every currently-active policy scoped to the signed-in employee's own department/location/employment type, each flagged with whether they've already acknowledged it — see EssPoliciesPage.tsx. */
export function myPolicies() {
  return apiClient.get<PolicyAcknowledgementStatus[]>('/api/ess/policies').then((r) => r.data)
}

/** Marks a policy as read/acknowledged by the signed-in employee. Idempotent — acknowledging twice just returns the existing record. */
export function acknowledgePolicy(policyId: number) {
  return apiClient.post<PolicyAcknowledgementStatus>(`/api/ess/policies/${policyId}/acknowledge`).then((r) => r.data)
}

/** Downloads a policy's attachment (if it has one) as the signed-in employee — 404s if the policy has none, isn't active, or isn't scoped to this employee. Uses apiClient (not a plain <a href>) so the Bearer token is attached — see exportAssetsCsv() in api/assets.ts for the same pattern. */
export async function downloadMyPolicyAttachment(policyId: number, fileName: string) {
  const res = await apiClient.get<Blob>(`/api/ess/policies/${policyId}/attachment`, { responseType: 'blob' })
  triggerBlobDownload(res.data, fileName)
}

// ---- Admin ------------------------------------------------------------------

/** Every policy, active and retired alike — see AdminPoliciesPage.tsx. */
export function listPoliciesAdmin() {
  return apiClient.get<PolicyResponse[]>('/api/admin/policies').then((r) => r.data)
}

export interface CreatePolicyRequest {
  title: string
  content: string
  version: number
  mandatory: boolean
  supersedesPolicyId?: number | null
  departmentId?: number | null
  locationId?: number | null
  employmentType?: EmploymentType | null
}

/** Always creates a NEW policy row — see this file's own top-of-file comment on why there's no update-in-place endpoint. */
export function createPolicy(req: CreatePolicyRequest) {
  return apiClient.post<PolicyResponse>('/api/admin/policies', req).then((r) => r.data)
}

/** Retires (active=false) or reactivates (active=true) a policy without deleting it — see Policy.active's own doc comment. */
export function setPolicyActive(id: number, active: boolean) {
  return apiClient.put<PolicyResponse>(`/api/admin/policies/${id}/active`, null, { params: { active } }).then((r) => r.data)
}

/** Every version sharing this policy's lineage, newest first — see Policy.groupId's own doc comment. */
export function policyVersionHistory(id: number) {
  return apiClient.get<PolicyResponse[]>(`/api/admin/policies/${id}/versions`).then((r) => r.data)
}

/** How many of the current active workforce within this policy's own audience have acknowledged it, and who hasn't yet — see OnboardingComplianceService.complianceSummary()'s own doc comment. */
export function policyCompliance(id: number) {
  return apiClient.get<PolicyComplianceSummary>(`/api/admin/policies/${id}/compliance`).then((r) => r.data)
}

/** One summary per currently active policy, company-wide — for the compliance overview card, sorted client-side by lowest completion first. */
export function policyComplianceOverview() {
  return apiClient.get<PolicyComplianceSummary[]>('/api/admin/policies/compliance-overview').then((r) => r.data)
}

/** Attaches (or replaces) a policy's authoritative file — a PDF/Word doc alongside its plain-text content. */
export function uploadPolicyAttachment(id: number, file: File) {
  const formData = new FormData()
  formData.append('file', file)
  return apiClient
    .post<PolicyResponse>(`/api/admin/policies/${id}/attachment`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((r) => r.data)
}

/** Downloads a policy's attachment as an admin — see myPolicyAttachment's own comment on the blob-download pattern. */
export async function downloadPolicyAttachmentAdmin(id: number, fileName: string) {
  const res = await apiClient.get<Blob>(`/api/admin/policies/${id}/attachment`, { responseType: 'blob' })
  triggerBlobDownload(res.data, fileName)
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

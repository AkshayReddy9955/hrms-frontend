import { apiClient } from './client'
import { LONG_REQUEST_TIMEOUT_MS } from './resilience'
import type { AssetAllocationResponse, AssetResponse, AssetStatus, Page } from './types'

export interface MyAssetAllocation {
  id: number
  asset: { id: number; assetTag: string; category: string; model: string | null }
  status: 'ALLOCATED' | 'RETURNED'
}

// The employee's own currently-and-previously-allocated assets — used to
// pick which one(s) to take home on a WFH request (EssWfhController's
// takeHomeAssetAllocationIds expects THIS allocation id, not the asset's
// own id — see AssetDtos.AllocationResponse on the backend).
export function myAssetAllocations(page = 0, size = 100) {
  return apiClient.get<Page<MyAssetAllocation>>('/api/ess/assets', { params: { page, size } }).then((r) => r.data)
}

export interface AssetCategoryOption {
  id: number
  name: string
}

// Read-only asset-category catalog any ess.access holder can browse — used
// to pick which category(ies) to request HR issue for a WFH request.
export function assetCategoriesEss() {
  return apiClient.get<AssetCategoryOption[]>('/api/ess/assets/categories').then((r) => r.data)
}

// ---- Admin: asset categories ----------------------------------------------

export function listAssetCategoriesAdmin() {
  return apiClient.get<AssetCategoryOption[]>('/api/admin/asset-categories').then((r) => r.data)
}

export function createAssetCategory(name: string) {
  return apiClient.post<AssetCategoryOption>('/api/admin/asset-categories', { name }).then((r) => r.data)
}

export function updateAssetCategory(id: number, name: string) {
  return apiClient.put<AssetCategoryOption>(`/api/admin/asset-categories/${id}`, { name }).then((r) => r.data)
}

// ---- Admin: assets ----------------------------------------------------

export interface ListAssetsParams {
  categoryId?: number
  status?: AssetStatus
  q?: string
  page?: number
  size?: number
}

export function listAssetsAdmin(params: ListAssetsParams = {}) {
  const { categoryId, status, q, page = 0, size = 20 } = params
  return apiClient
    .get<Page<AssetResponse>>('/api/admin/assets', { params: { categoryId, status, q, page, size } })
    .then((r) => r.data)
}

export function availableAssetsAdmin(page = 0, size = 500) {
  return apiClient.get<Page<AssetResponse>>('/api/admin/assets/available', { params: { page, size } }).then((r) => r.data)
}

export interface SaveAssetRequest {
  assetTag: string
  categoryId: number
  model?: string
  serialNumber?: string
  purchaseDate?: string | null
  purchaseCost?: number | null
  usefulLifeMonths?: number | null
  salvageValue?: number | null
}

export function createAsset(req: SaveAssetRequest) {
  return apiClient.post<AssetResponse>('/api/admin/assets', req).then((r) => r.data)
}

export function updateAsset(id: number, req: SaveAssetRequest) {
  return apiClient.put<AssetResponse>(`/api/admin/assets/${id}`, req).then((r) => r.data)
}

export interface AllocateAssetRequest {
  employeeId: number
  expectedReturnDate?: string | null
}

export function allocateAsset(assetId: number, req: AllocateAssetRequest) {
  return apiClient.post<AssetAllocationResponse>(`/api/admin/assets/${assetId}/allocate`, req).then((r) => r.data)
}

export interface ReturnAssetRequest {
  conditionNotes?: string
  sendToRepair: boolean
}

export function returnAsset(assetId: number, req: ReturnAssetRequest) {
  return apiClient.post<AssetAllocationResponse>(`/api/admin/assets/${assetId}/return`, req).then((r) => r.data)
}

export function markAssetAvailable(assetId: number) {
  return apiClient.post<AssetResponse>(`/api/admin/assets/${assetId}/mark-available`).then((r) => r.data)
}

export function retireAsset(assetId: number) {
  return apiClient.post<AssetResponse>(`/api/admin/assets/${assetId}/retire`).then((r) => r.data)
}

export function assetsDueForReturn(page = 0, size = 20) {
  return apiClient
    .get<Page<AssetAllocationResponse>>('/api/admin/assets/due-for-return', { params: { page, size } })
    .then((r) => r.data)
}

// Every asset currently allocated to one employee — the admin-facing
// counterpart to myAssetAllocations() above, used by AdminEmployeesPage's
// "Assets currently held" panel for whichever employee is selected.
export function assetsAllocatedToEmployee(employeeId: number, page = 0, size = 20) {
  return apiClient
    .get<Page<AssetAllocationResponse>>(`/api/admin/assets/employee/${employeeId}`, { params: { page, size } })
    .then((r) => r.data)
}

// Downloads the asset register as a CSV. Uses apiClient (not a plain <a
// href>) so the Bearer token from the axios interceptor is attached, then
// triggers the browser's normal save-file flow from the in-memory blob.
export async function exportAssetsCsv() {
  const res = await apiClient.get<Blob>('/api/admin/assets/export', {
    responseType: 'blob',
    timeout: LONG_REQUEST_TIMEOUT_MS, // the whole register, so allow longer than a normal page load
  })
  const url = window.URL.createObjectURL(res.data)
  const link = document.createElement('a')
  link.href = url
  link.download = 'asset-register.csv'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

// ---- Admin: warranty and purchase invoice ---------------------------------------

export interface SaveWarrantyRequest {
  /** Null = count from the purchase date. */
  startDate?: string | null
  /** Null clears the warranty. */
  months: number | null
  vendor?: string | null
}

export function saveAssetWarranty(assetId: number, req: SaveWarrantyRequest) {
  return apiClient.put<AssetResponse>(`/api/admin/assets/${assetId}/warranty`, req).then((r) => r.data)
}

export const INVOICE_MAX_BYTES = 10 * 1024 * 1024
export const INVOICE_ACCEPT = 'application/pdf,image/jpeg,image/png'

export function uploadAssetInvoice(assetId: number, file: File) {
  const body = new FormData()
  body.append('file', file)
  return apiClient
    .post<AssetResponse>(`/api/admin/assets/${assetId}/invoice`, body, { timeout: LONG_REQUEST_TIMEOUT_MS })
    .then((r) => r.data)
}

// Fetched through apiClient so the Bearer token is attached, then saved from the in-memory blob.
export async function downloadAssetInvoice(assetId: number, fileName: string) {
  const res = await apiClient.get<Blob>(`/api/admin/assets/${assetId}/invoice`, {
    responseType: 'blob',
    timeout: LONG_REQUEST_TIMEOUT_MS,
  })
  const url = window.URL.createObjectURL(res.data)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

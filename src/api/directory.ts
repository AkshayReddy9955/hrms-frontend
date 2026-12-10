import { apiClient } from './client'

/** One colleague in the company directory. Deliberately has no contact or personal details. */
export interface DirectoryEntry {
  id: number
  name: string
  employeeCode: string
  designationTitle: string | null
  departmentName: string | null
  locationName: string | null
  managerName: string | null
}

/** Typo-tolerant people search over name, employee code, job title and department (2+ characters). */
export function searchDirectory(q: string, limit = 8) {
  return apiClient.get<DirectoryEntry[]>('/api/ess/directory', { params: { q, limit } }).then((r) => r.data)
}

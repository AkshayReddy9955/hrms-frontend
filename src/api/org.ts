import { apiClient } from './client'
import type { DepartmentResponse, DesignationResponse } from './types'

// Backs the department/designation dropdowns on the "new employee" form
// (AdminEmployeesPage) -- there's no dedicated admin screen for managing
// departments/designations themselves yet (they're plain CRUD on the
// backend -- AdminDepartmentController/AdminDesignationController -- with
// no frontend page), so these are read-only lookups for now.
export function listDepartments() {
  return apiClient.get<DepartmentResponse[]>('/api/admin/departments').then((r) => r.data)
}

export function listDesignations() {
  return apiClient.get<DesignationResponse[]>('/api/admin/designations').then((r) => r.data)
}

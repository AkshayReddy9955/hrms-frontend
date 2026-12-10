import { apiClient } from './client'

export interface CostCenterOption {
  id: number
  name: string
  code: string
}

// Backs the cost center picker on the employee create form
// (AdminEmployeesPage) -- same small, unpaginated "list everything" shape
// as listLocations()/listJobGrades().
export function listCostCenters() {
  return apiClient.get<CostCenterOption[]>('/api/admin/cost-centers').then((r) => r.data)
}

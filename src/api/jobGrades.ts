import { apiClient } from './client'

export interface JobGradeOption {
  id: number
  code: string
  name: string
  rank: number
}

// Backs the job grade picker on the employee create form (AdminEmployeesPage)
// -- same small, unpaginated "list everything" shape as listLocations()/
// listCostCenters(), since job grades are a short, admin-managed catalog.
export function listJobGrades() {
  return apiClient.get<JobGradeOption[]>('/api/admin/job-grades').then((r) => r.data)
}

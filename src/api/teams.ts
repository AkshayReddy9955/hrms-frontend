import { apiClient } from './client'
import type { Page } from './types'

export interface TeamOption {
  id: number
  name: string
  code: string
  departmentId: number | null
  departmentName: string | null
}

// Backs the team picker on the employee create form (AdminEmployeesPage).
// Unlike locations/job grades/cost centers, AdminTeamController.list() is
// Pageable (teams can, in principle, be a longer list than the other three
// short catalogs) -- size: 100 matches the global
// spring.data.web.pageable.max-page-size cap, so this always returns
// everything the server will ever hand back in one call rather than
// silently truncating at the framework's own default page size.
export function listTeams() {
  return apiClient.get<Page<TeamOption>>('/api/admin/teams', { params: { size: 100 } }).then((r) => r.data.content)
}

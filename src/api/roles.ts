import { apiClient } from './client'
import type { RoleResponse } from './types'

// GET is reachable by anyone who can reach /api/admin/** at all (see
// AdminRoleController's own doc comment) — used to populate the roles
// checklist on AdminEmployeesPage. Mutating a role's own name/permissions
// isn't exposed in this app yet, only assigning existing roles to an
// employee (see updateEmployeeRoles in api/employees.ts).
export function listRoles() {
  return apiClient.get<RoleResponse[]>('/api/admin/roles').then((r) => r.data)
}

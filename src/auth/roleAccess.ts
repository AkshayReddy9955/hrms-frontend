// Single source of truth for which roles can reach which MSS/Admin routes --
// shared by App.tsx (route guards), Layout.tsx (sidebar nav), and
// HomePage.tsx (dashboard approval card), so the three can't drift out of
// sync with each other.
//
// mss.access/admin.access are coarse permissions (see
// com.jaydu.hrms.security.Permissions on the backend) -- the real
// enforcement is server-side (ApprovalWorkflowService.isEligibleApprover()
// for who can actually decide a given request; asset.manage for the admin
// asset endpoints). These lists exist purely so the UI doesn't route
// someone to, or show a nav link for, a screen that would only ever come
// back empty or 403 for them -- see RoleRoute's own doc comment.

export const MSS_GENERAL_ROLES = ['MANAGER', 'HR_ADMIN']
// TEAM_LEAD is eligible to decide overtime requests specifically (routed
// via Employee.teamLead, not the reporting-manager chain -- see
// ApprovalLevelApproverType.TEAM_LEAD on the backend). Regularization and
// timesheet stay manager-chain-only, so they're still under
// MSS_GENERAL_ROLES above.
export const MSS_OVERTIME_ROLES = ['MANAGER', 'HR_ADMIN', 'TEAM_LEAD']
// LEAVE/WFH became a two-level TEAM_LEAD-then-REPORTING_MANAGER policy (see
// the V72 migration's own comment) -- both a team lead and a manager need
// to reach these pages now, not just a manager. Kept as its own constant
// rather than folded into MSS_OVERTIME_ROLES above: the two happen to have
// identical membership today, but they're different ApprovalPolicy
// decisions that could diverge independently later.
export const MSS_LEAVE_WFH_ROLES = ['MANAGER', 'HR_ADMIN', 'TEAM_LEAD']

export const ADMIN_GENERAL_ROLES = ['HR_ADMIN']
// IT_MANAGER holds asset.manage but none of the other admin-scoped
// permissions (role.manage, payroll.manage, compliance.manage, etc.), so
// it's scoped to just the asset-related admin screens, not the whole Admin
// nav.
export const ADMIN_ASSET_ROLES = ['HR_ADMIN', 'IT_MANAGER']

const MSS_GENERAL_PATHS = ['/mss/dashboard', '/mss/regularizations', '/mss/timesheet', '/mss/approval-delegations']
const MSS_OVERTIME_PATHS = ['/mss/overtime']
const MSS_LEAVE_WFH_PATHS = ['/mss/leave', '/mss/wfh']

const ADMIN_GENERAL_PATHS = [
  '/admin/dashboard',
  '/admin/attendance',
  '/admin/holidays',
  '/admin/leave-types',
  '/admin/leave-balances',
  '/admin/shifts',
  '/admin/shift-assignments',
  '/admin/timesheet-catalog',
  '/admin/helpdesk',
  '/admin/helpdesk-categories',
  '/admin/employees',
  '/admin/policies',
]
const ADMIN_ASSET_PATHS = ['/admin/wfh-asset-requests', '/admin/asset-categories', '/admin/assets']

function hasAny(roles: string[], allowed: string[]): boolean {
  return roles.some((r) => allowed.includes(r))
}

export function visibleMssPaths(roles: string[]): Set<string> {
  const paths = new Set<string>()
  if (hasAny(roles, MSS_GENERAL_ROLES)) MSS_GENERAL_PATHS.forEach((p) => paths.add(p))
  if (hasAny(roles, MSS_OVERTIME_ROLES)) MSS_OVERTIME_PATHS.forEach((p) => paths.add(p))
  if (hasAny(roles, MSS_LEAVE_WFH_ROLES)) MSS_LEAVE_WFH_PATHS.forEach((p) => paths.add(p))
  return paths
}

export function visibleAdminPaths(roles: string[]): Set<string> {
  const paths = new Set<string>()
  if (hasAny(roles, ADMIN_GENERAL_ROLES)) ADMIN_GENERAL_PATHS.forEach((p) => paths.add(p))
  if (hasAny(roles, ADMIN_ASSET_ROLES)) ADMIN_ASSET_PATHS.forEach((p) => paths.add(p))
  return paths
}

export function canSeeMss(roles: string[]): boolean {
  return visibleMssPaths(roles).size > 0
}

export function canSeeAdmin(roles: string[]): boolean {
  return visibleAdminPaths(roles).size > 0
}

// Permission codes (see com.jaydu.hrms.security.Permissions on the
// backend), checked directly rather than through a role name -- unlike the
// coarse role-based route gating above (which only decides whether someone
// reaches a page at all), this selects a UI TREATMENT for someone who's
// already on one: active Approve/Reject controls, or a read-only one.
const APPROVAL_OVERRIDE = 'approval.override'
const APPROVAL_VIEW_ALL = 'approval.view_all'

/**
 * True for a company-wide VIEWER who lacks the AUTHORITY to actually decide
 * what they're looking at -- HR_ADMIN, as of
 * V78__hr_admin_approval_visibility_not_authority.sql on the backend, which
 * moved HR_ADMIN from approval.override (see everything AND can act on any
 * of it) to approval.view_all (see everything, can't act outside their own
 * direct reports). Every Mss*Page.tsx approval table calls this to swap its
 * Approve/Reject buttons for a read-only "view only" indicator instead of
 * showing controls that would just come back with a "you are not an
 * eligible approver" error from ApprovalWorkflowService.decide().
 *
 * A plain MANAGER/TEAM_LEAD (neither permission) or a genuine
 * approval.override holder (SUPER_ADMIN/FINANCE_MANAGER) is unaffected --
 * every row THEY see is already scoped to (or explicitly overridable as)
 * something they can actually decide, so their buttons stay active.
 */
export function isApprovalViewOnly(permissions: string[]): boolean {
  return permissions.includes(APPROVAL_VIEW_ALL) && !permissions.includes(APPROVAL_OVERRIDE)
}

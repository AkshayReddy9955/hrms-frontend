import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { HomePage } from './pages/HomePage'
import { ProtectedRoute } from './components/ProtectedRoute'
import { RoleRoute } from './components/RoleRoute'
import { LoginPage } from './pages/LoginPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { SsoCallbackPage } from './pages/SsoCallbackPage'
import { ADMIN_ASSET_ROLES, ADMIN_GENERAL_ROLES, MSS_GENERAL_ROLES, MSS_LEAVE_WFH_ROLES, MSS_OVERTIME_ROLES } from './auth/roleAccess'
import { EssProfilePage } from './pages/ess/EssProfilePage'
import { EssAttendancePage } from './pages/ess/EssAttendancePage'
import { EssLeavePage } from './pages/ess/EssLeavePage'
import { EssWfhPage } from './pages/ess/EssWfhPage'
import { EssRegularizationPage } from './pages/ess/EssRegularizationPage'
import { EssOvertimePage } from './pages/ess/EssOvertimePage'
import { EssAssetsPage } from './pages/ess/EssAssetsPage'
import { EssTimesheetPage } from './pages/ess/EssTimesheetPage'
import { EssHelpdeskPage } from './pages/ess/EssHelpdeskPage'
import { EssPoliciesPage } from './pages/ess/EssPoliciesPage'
import { EssOrgChartPage } from './pages/ess/EssOrgChartPage'
import { MssLeavePage } from './pages/mss/MssLeavePage'
import { MssWfhPage } from './pages/mss/MssWfhPage'
import { MssRegularizationPage } from './pages/mss/MssRegularizationPage'
import { MssOvertimePage } from './pages/mss/MssOvertimePage'
import { MssTimesheetPage } from './pages/mss/MssTimesheetPage'
import { MssDashboardPage } from './pages/mss/MssDashboardPage'
import { MssApprovalDelegationsPage } from './pages/mss/MssApprovalDelegationsPage'
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage'
import { AdminAttendancePage } from './pages/admin/AdminAttendancePage'
import { AdminHolidaysPage } from './pages/admin/AdminHolidaysPage'
import { AdminLeaveTypesPage } from './pages/admin/AdminLeaveTypesPage'
import { AdminLeaveBalancesPage } from './pages/admin/AdminLeaveBalancesPage'
import { AdminShiftsPage } from './pages/admin/AdminShiftsPage'
import { AdminShiftAssignmentsPage } from './pages/admin/AdminShiftAssignmentsPage'
import { AdminWfhAssetRequestsPage } from './pages/admin/AdminWfhAssetRequestsPage'
import { AdminAssetCategoriesPage } from './pages/admin/AdminAssetCategoriesPage'
import { AdminAssetsPage } from './pages/admin/AdminAssetsPage'
import { AdminTimesheetCatalogPage } from './pages/admin/AdminTimesheetCatalogPage'
import { AdminHelpdeskPage } from './pages/admin/AdminHelpdeskPage'
import { AdminHelpdeskCategoriesPage } from './pages/admin/AdminHelpdeskCategoriesPage'
import { AdminEmployeesPage } from './pages/admin/AdminEmployeesPage'
import { AdminPoliciesPage } from './pages/admin/AdminPoliciesPage'
import { EssProfileChangesPage } from './pages/ess/EssProfileChangesPage'
import { EssNotificationsPage } from './pages/ess/EssNotificationsPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/sso/callback" element={<SsoCallbackPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/ess/profile" element={<EssProfilePage />} />
          <Route path="/ess/attendance" element={<EssAttendancePage />} />
          <Route path="/ess/leave" element={<EssLeavePage />} />
          <Route path="/ess/wfh" element={<EssWfhPage />} />
          <Route path="/ess/regularization" element={<EssRegularizationPage />} />
          <Route path="/ess/overtime" element={<EssOvertimePage />} />
          <Route path="/ess/assets" element={<EssAssetsPage />} />
          <Route path="/ess/timesheet" element={<EssTimesheetPage />} />
          <Route path="/ess/helpdesk" element={<EssHelpdeskPage />} />
          <Route path="/ess/policies" element={<EssPoliciesPage />} />
          <Route path="/ess/org-chart" element={<EssOrgChartPage />} />
          <Route path="/ess/profile-changes" element={<EssProfileChangesPage />} />
          <Route path="/ess/notifications" element={<EssNotificationsPage />} />

          {/* mss.access: MANAGER, HR_ADMIN — see Layout.tsx's own comment */}
          <Route element={<RoleRoute roles={MSS_GENERAL_ROLES} />}>
            <Route path="/mss/dashboard" element={<MssDashboardPage />} />
            <Route path="/mss/regularizations" element={<MssRegularizationPage />} />
            <Route path="/mss/timesheet" element={<MssTimesheetPage />} />
            <Route path="/mss/approval-delegations" element={<MssApprovalDelegationsPage />} />
          </Route>

          {/* mss.access + eligible for the TEAM_LEAD approval level: MANAGER, HR_ADMIN, TEAM_LEAD -- LEAVE/WFH became a two-level TEAM_LEAD-then-REPORTING_MANAGER policy, see auth/roleAccess.ts */}
          <Route element={<RoleRoute roles={MSS_LEAVE_WFH_ROLES} />}>
            <Route path="/mss/leave" element={<MssLeavePage />} />
            <Route path="/mss/wfh" element={<MssWfhPage />} />
          </Route>

          {/* mss.access + eligible for the TEAM_LEAD approval level: MANAGER, HR_ADMIN, TEAM_LEAD — see auth/roleAccess.ts */}
          <Route element={<RoleRoute roles={MSS_OVERTIME_ROLES} />}>
            <Route path="/mss/overtime" element={<MssOvertimePage />} />
          </Route>

          {/* admin.access: HR_ADMIN only */}
          <Route element={<RoleRoute roles={ADMIN_GENERAL_ROLES} />}>
            <Route path="/admin/attendance" element={<AdminAttendancePage />} />
            <Route path="/admin/holidays" element={<AdminHolidaysPage />} />
            <Route path="/admin/leave-types" element={<AdminLeaveTypesPage />} />
            <Route path="/admin/leave-balances" element={<AdminLeaveBalancesPage />} />
            <Route path="/admin/shifts" element={<AdminShiftsPage />} />
            <Route path="/admin/shift-assignments" element={<AdminShiftAssignmentsPage />} />
            <Route path="/admin/timesheet-catalog" element={<AdminTimesheetCatalogPage />} />
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/helpdesk" element={<AdminHelpdeskPage />} />
            <Route path="/admin/helpdesk-categories" element={<AdminHelpdeskCategoriesPage />} />
            <Route path="/admin/employees" element={<AdminEmployeesPage />} />
            <Route path="/admin/policies" element={<AdminPoliciesPage />} />
          </Route>

          {/* asset.manage: HR_ADMIN, IT_MANAGER — see auth/roleAccess.ts */}
          <Route element={<RoleRoute roles={ADMIN_ASSET_ROLES} />}>
            <Route path="/admin/wfh-asset-requests" element={<AdminWfhAssetRequestsPage />} />
            <Route path="/admin/asset-categories" element={<AdminAssetCategoriesPage />} />
            <Route path="/admin/assets" element={<AdminAssetsPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

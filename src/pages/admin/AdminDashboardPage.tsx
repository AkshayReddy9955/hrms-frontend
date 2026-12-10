import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { dataQualityReport } from '../../api/adminProfile'
import { refreshAdminDashboard } from '../../api/adminDashboard'
import { getErrorMessage } from '../../api/client'
import { clearDataAsOf } from '../../api/dataFreshness'
import { listHelpdeskCasesAdmin } from '../../api/helpdesk'
import type { DataQualityReport } from '../../api/types'
import {
  AssetRequestsCard,
  AssetStatusCard,
  AttendanceTodayCard,
  HeadcountCard,
  HelpdeskCard,
  PolicyAcknowledgementCard,
  PunctualityCard,
  TimesheetWeekCard,
  WatchlistCard,
} from '../../components/AdminDashboardCards'
import { DashboardFreshness } from '../../components/DashboardFreshness'
import { DataQualitySection } from '../../components/DataQualitySection'

function Tile({ label, value, to }: { label: string; value: string | number | null; to?: string }) {
  const body = (
    <>
      <div className="stat-value">{value ?? '—'}</div>
      <div className="stat-label">{label}</div>
    </>
  )
  return to ? (
    <Link to={to} className="dashboard-stat-tile">
      {body}
    </Link>
  ) : (
    <div className="dashboard-stat-tile">{body}</div>
  )
}

/** HR's landing page: headline numbers up top, then the data-quality report. */
export function AdminDashboardPage() {
  // Refresh = tell the server to drop its cached cards, then remount the page so every card reloads.
  const [reloadKey, setReloadKey] = useState(0)
  const refresh = async () => {
    await refreshAdminDashboard()
    clearDataAsOf()
    setReloadKey((k) => k + 1)
  }
  return <AdminDashboardBody key={reloadKey} onRefresh={refresh} />
}

function AdminDashboardBody({ onRefresh }: { onRefresh: () => Promise<void> }) {
  const [report, setReport] = useState<DataQualityReport | null>(null)
  const [reportError, setReportError] = useState<string | null>(null)
  const [openCases, setOpenCases] = useState<number | null>(null)
  const [inProgressCases, setInProgressCases] = useState<number | null>(null)

  useEffect(() => {
    dataQualityReport()
      .then(setReport)
      .catch((err) => setReportError(getErrorMessage(err)))
    // totalElements of a one-row page is just the count, so this stays cheap.
    listHelpdeskCasesAdmin({ status: 'OPEN', size: 1 })
      .then((p) => setOpenCases(p.totalElements))
      .catch(() => setOpenCases(null))
    listHelpdeskCasesAdmin({ status: 'IN_PROGRESS', size: 1 })
      .then((p) => setInProgressCases(p.totalElements))
      .catch(() => setInProgressCases(null))
  }, [])

  return (
    <div>
      <div className="page-header">
        <h1>Admin Dashboard</h1>
        <p>Latest attendance, headcount, timesheets, helpdesk and data quality at a glance.</p>
        <DashboardFreshness onRefresh={onRefresh} />
      </div>

      <div className="card">
        <div className="dashboard-stat-grid">
          <Tile label="Employees" value={report?.employeeCount ?? null} to="/admin/employees" />
          <Tile label="Avg. profile completeness" value={report ? `${report.averageScore}%` : null} />
          <Tile label="Data issues found" value={report ? report.issues.length : null} />
          <Tile label="Open helpdesk cases" value={openCases} to="/admin/helpdesk" />
          <Tile label="In progress" value={inProgressCases} to="/admin/helpdesk" />
        </div>
      </div>

      <AttendanceTodayCard />
      <PunctualityCard />
      <WatchlistCard />
      <HeadcountCard />
      <TimesheetWeekCard />
      <HelpdeskCard />
      <AssetStatusCard />
      <AssetRequestsCard />
      <PolicyAcknowledgementCard />

      <DataQualitySection report={report} error={reportError} />
    </div>
  )
}

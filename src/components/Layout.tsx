import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { canSeeAdmin, canSeeMss, visibleAdminPaths, visibleMssPaths } from '../auth/roleAccess'
import { usePendingApprovalCounts, type PendingApprovalCounts } from '../hooks/usePendingApprovalCounts'
import { ConnectionBanner } from './ConnectionBanner'
import { ErrorBoundary } from './ErrorBoundary'
import { NotificationBell } from './NotificationBell'
import { TableExport } from './TableExport'
import { GlobalSearch, type SearchablePage } from './GlobalSearch'
import { Icon } from './Icon'
import { type NavEntry, SidebarNav, isNavGroup } from './SidebarNav'
import { fetchAccentColor } from '../api/preferences'
import { isHexColor, setPaletteColor } from '../utils/palette'
import { Avatar } from './Avatar'
import { PaletteMenu } from './PaletteMenu'

const ESS_NAV: NavEntry[] = [
  { to: '/', label: 'Home', icon: 'home' },
  {
    key: 'ess-attendance',
    label: 'Attendance',
    icon: 'clock',
    links: [
      { to: '/ess/attendance', label: 'Attendance', icon: 'clock' },
      { to: '/ess/leave', label: 'Leave', icon: 'calendar' },
      { to: '/ess/wfh', label: 'Work From Home', icon: 'laptop' },
      { to: '/ess/regularization', label: 'Regularization', icon: 'edit' },
      { to: '/ess/overtime', label: 'Overtime', icon: 'timer' },
    ],
  },
  { to: '/ess/assets', label: 'Assets', icon: 'package' },
  { to: '/ess/timesheet', label: 'Timesheet', icon: 'list' },
  { to: '/ess/helpdesk', label: 'Helpdesk', icon: 'helpCircle' },
  { to: '/ess/org-chart', label: 'Org Tree', icon: 'users' },
  { to: '/ess/policies', label: 'Policies', icon: 'building' },
]

// The full MSS nav as MANAGER/HR_ADMIN see it (mss.access — HR_ADMIN also
// gets this section for company-wide VISIBILITY (approval.view_all), not
// approval authority — see V78__hr_admin_approval_visibility_not_authority
// .sql and Permissions.APPROVAL_VIEW_ALL's own doc comment). TEAM_LEAD sees
// a filtered subset of this (Overtime Approvals only, for now) — see
// auth/roleAccess.ts's visibleMssPaths(), applied below.
const MSS_NAV: NavEntry[] = [
  { to: '/mss/dashboard', label: 'Team Dashboard', icon: 'pieChart' },
  {
    key: 'mss-attendance',
    label: 'Attendance Approvals',
    icon: 'clock',
    links: [
      { to: '/mss/leave', label: 'Leave Approvals', countKey: 'leave', icon: 'calendar' },
      { to: '/mss/wfh', label: 'WFH Approvals', countKey: 'wfh', icon: 'laptop' },
      { to: '/mss/regularizations', label: 'Regularization Approvals', countKey: 'regularizations', icon: 'edit' },
      { to: '/mss/overtime', label: 'Overtime Approvals', countKey: 'overtime', icon: 'timer' },
    ],
  },
  { to: '/mss/timesheet', label: 'Timesheet Approvals', countKey: 'timesheet', icon: 'list' },
  { to: '/mss/approval-delegations', label: 'Approval Delegation', icon: 'users' },
]

// The full Admin nav as HR_ADMIN sees it (admin.access). IT_MANAGER sees a
// filtered subset of this (the asset-related screens only) — see
// auth/roleAccess.ts's visibleAdminPaths(), applied below.
const ADMIN_NAV: NavEntry[] = [
  { to: '/admin/dashboard', label: 'Admin Dashboard', icon: 'pieChart' },
  {
    key: 'admin-attendance',
    label: 'Attendance',
    icon: 'clock',
    links: [
      { to: '/admin/attendance', label: 'Attendance Exceptions', icon: 'alert' },
      { to: '/admin/wfh-asset-requests', label: 'WFH Asset Requests', icon: 'package' },
    ],
  },
  {
    key: 'admin-leave-shifts',
    label: 'Leave & Shifts Setup',
    icon: 'calendarCheck',
    links: [
      { to: '/admin/holidays', label: 'Holidays', icon: 'calendarCheck' },
      { to: '/admin/leave-types', label: 'Leave Types', icon: 'tag' },
      { to: '/admin/leave-balances', label: 'Leave Balances', icon: 'pieChart' },
      { to: '/admin/shifts', label: 'Shifts', icon: 'sun' },
      { to: '/admin/shift-assignments', label: 'Shift Assignments', icon: 'users' },
    ],
  },
  {
    key: 'admin-assets',
    label: 'Assets',
    icon: 'archive',
    links: [
      { to: '/admin/asset-categories', label: 'Asset Categories', icon: 'tag' },
      { to: '/admin/assets', label: 'Assets', icon: 'archive' },
    ],
  },
  { to: '/admin/timesheet-catalog', label: 'Timesheet Catalog', icon: 'briefcase' },
  { to: '/admin/employees', label: 'Employees', icon: 'users' },
  { to: '/admin/helpdesk', label: 'Helpdesk Cases', icon: 'inbox' },
  { to: '/admin/helpdesk-categories', label: 'Helpdesk Categories', icon: 'tag' },
  { to: '/admin/policies', label: 'Policies', icon: 'building' },
]

const NAV_GROUPS: NavEntry[] = [...ESS_NAV, ...MSS_NAV, ...ADMIN_NAV]

// Reduces a NavEntry[] down to only the links `allowed` contains — a group
// keeps only its allowed links and disappears entirely if none remain, a
// standalone link disappears if it isn't allowed. Used to turn the "full"
// MSS_NAV/ADMIN_NAV above into what a specific signed-in role should
// actually see (see auth/roleAccess.ts).
function filterNav(entries: NavEntry[], allowed: Set<string>): NavEntry[] {
  const result: NavEntry[] = []
  for (const entry of entries) {
    if (isNavGroup(entry)) {
      const links = entry.links.filter((link) => allowed.has(link.to))
      if (links.length > 0) result.push({ ...entry, links })
    } else if (allowed.has(entry.to)) {
      result.push(entry)
    }
  }
  return result
}

// Flattens a nav tree into the list of pages the global search can jump to.
function toSearchPages(entries: NavEntry[], section: string): SearchablePage[] {
  const pages: SearchablePage[] = []
  for (const entry of entries) {
    if (isNavGroup(entry)) {
      entry.links.forEach((l) => pages.push({ to: l.to, label: l.label, section: `${section} · ${entry.label}`, icon: l.icon }))
    } else {
      pages.push({ to: entry.to, label: entry.label, section, icon: entry.icon })
    }
  }
  return pages
}

const EXPANDED_STORAGE_KEY = 'hrms-nav-expanded'

function loadExpanded(): Set<string> {
  try {
    const raw = localStorage.getItem(EXPANDED_STORAGE_KEY)
    if (raw) return new Set(JSON.parse(raw) as string[])
  } catch {
    // ignore malformed/unavailable storage
  }
  return new Set()
}

function saveExpanded(expanded: Set<string>) {
  try {
    localStorage.setItem(EXPANDED_STORAGE_KEY, JSON.stringify([...expanded]))
  } catch {
    // ignore unavailable storage
  }
}

function groupKeyForPath(pathname: string): string | undefined {
  for (const entry of NAV_GROUPS) {
    if (isNavGroup(entry) && entry.links.some((link) => pathname.startsWith(link.to))) {
      return entry.key
    }
  }
  return undefined
}

export function Layout() {
  // Pull the colour saved on the server (set on another browser, say) once after sign-in.
  useEffect(() => {
    fetchAccentColor()
      .then((color) => {
        if (isHexColor(color)) setPaletteColor(color.toLowerCase())
      })
      .catch(() => {})
  }, [])

  const { me, logout } = useAuth()
  const roles = me?.roles ?? []
  const showMss = canSeeMss(roles)
  const showAdmin = canSeeAdmin(roles)
  const mssNav = useMemo(() => filterNav(MSS_NAV, visibleMssPaths(roles)), [roles])
  const adminNav = useMemo(() => filterNav(ADMIN_NAV, visibleAdminPaths(roles)), [roles])
  const { counts } = usePendingApprovalCounts(showMss)
  const searchPages = useMemo(
    () => [{ to: '/ess/profile', label: 'My Profile', section: 'My Attendance', icon: 'user' as const },
      { to: '/ess/profile-changes', label: 'Profile Change Requests', section: 'My Attendance', icon: 'edit' as const },
      ...toSearchPages(ESS_NAV, 'My Attendance'), ...toSearchPages(mssNav, 'My Team'), ...toSearchPages(adminNav, 'Admin')],
    [mssNav, adminNav],
  )
  const isHelpdeskAdmin = visibleAdminPaths(roles).has('/admin/helpdesk')
  const location = useLocation()
  // Bumped by the connection banner's "Try again" so the current page loads its data afresh.
  const [reloadNonce, setReloadNonce] = useState(0)
  const [expanded, setExpanded] = useState<Set<string>>(() => loadExpanded())
  // While the search box is open with a query, the sidebar narrows to the
  // matching pages (groups auto-expanded); clearing/closing restores it.
  const [searchPaths, setSearchPaths] = useState<Set<string> | null>(null)
  const handlePageMatches = useCallback((paths: Set<string> | null) => setSearchPaths(paths), [])
  const essNavShown = searchPaths ? filterNav(ESS_NAV, searchPaths) : ESS_NAV
  const mssNavShown = searchPaths ? filterNav(mssNav, searchPaths) : mssNav
  const adminNavShown = searchPaths ? filterNav(adminNav, searchPaths) : adminNav
  const expandedShown = useMemo(
    () => (searchPaths ? new Set(NAV_GROUPS.filter(isNavGroup).map((g) => g.key)) : expanded),
    [searchPaths, expanded],
  )

  // Keep the current page's link visible in the sidebar after navigating (e.g. from a search result).
  useEffect(() => {
    const t = setTimeout(() => document.querySelector('.sidebar a.active')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 150)
    return () => clearTimeout(t)
  }, [location.pathname])

  // Search results can link to "/page#Section heading" — scroll to that heading.
  useEffect(() => {
    if (!location.hash) return
    const wanted = decodeURIComponent(location.hash.slice(1)).trim().toLowerCase()
    const timer = setTimeout(() => {
      const heading = Array.from(document.querySelectorAll<HTMLElement>('.page-content h2')).find(
        (h) => h.textContent?.trim().toLowerCase() === wanted,
      )
      if (!heading) return
      heading.scrollIntoView({ behavior: 'smooth', block: 'start' })
      heading.classList.add('search-flash')
      setTimeout(() => heading.classList.remove('search-flash'), 2000)
    }, 350)
    return () => clearTimeout(timer)
  }, [location.pathname, location.hash])

  useEffect(() => {
    const activeGroupKey = groupKeyForPath(location.pathname)
    if (!activeGroupKey) return
    setExpanded((prev) => {
      if (prev.has(activeGroupKey)) return prev
      const next = new Set(prev)
      next.add(activeGroupKey)
      saveExpanded(next)
      return next
    })
  }, [location.pathname])

  function toggleGroup(key: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      saveExpanded(next)
      return next
    })
  }

  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          // A plain #hash link would fight the router; move focus to the page content directly.
          e.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
      >
        Skip to main content
      </a>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-icon">
            <Icon name="building" size={18} />
          </span>
          <span>HRMS</span>
        </div>
        {essNavShown.length > 0 && (
          <>
            <div className="sidebar-section-label">My Attendance</div>
            <SidebarNav entries={essNavShown} counts={counts} expanded={expandedShown} onToggleGroup={toggleGroup} />
          </>
        )}

        {showMss && mssNavShown.length > 0 && (
          <>
            <div className="sidebar-section-label">My Team</div>
            <SidebarNav entries={mssNavShown} counts={counts} expanded={expandedShown} onToggleGroup={toggleGroup} />
          </>
        )}

        {showAdmin && adminNavShown.length > 0 && (
          <>
            <div className="sidebar-section-label">Admin</div>
            <SidebarNav entries={adminNavShown} counts={counts} expanded={expandedShown} onToggleGroup={toggleGroup} />
          </>
        )}
        {searchPaths && essNavShown.length + mssNavShown.length + adminNavShown.length === 0 && (
          <div className="sidebar-section-label">No matching pages</div>
        )}
      </aside>
      <div className="main-area">
        <header className="topbar">
          <GlobalSearch pages={searchPages} isHelpdeskAdmin={isHelpdeskAdmin} onPageMatches={handlePageMatches} />
          <div className="topbar-user">
            <Link to="/ess/profile" className="topbar-profile" title="View my profile" aria-label="My profile">
              <Avatar className="avatar" employeeId={me?.id} name={me?.name} />
              <strong>{me?.name ?? '—'}</strong>
            </Link>
            {me?.roles && me.roles.length > 0 && (
              <span className="roles-pill">
                {me.roles.map((r) => (
                  <span key={r} className="pill">
                    {r}
                  </span>
                ))}
              </span>
            )}
            <NotificationBell canMss={showMss} canHelpdeskAdmin={isHelpdeskAdmin} />
            <PaletteMenu />
            <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>
              <Icon name="logout" size={14} />
              Log out
            </button>
          </div>
        </header>
        <TableExport enabled={location.pathname.startsWith('/admin') || location.pathname.startsWith('/mss')} />
        <ConnectionBanner onRetry={() => setReloadNonce((n) => n + 1)} />
        <main className="page-content" id="main-content" tabIndex={-1}>
          <div key={location.pathname} className="page-transition">
            <ErrorBoundary key={location.pathname}>
              <Fragment key={reloadNonce}>
                <Outlet />
              </Fragment>
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  )
}

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { listHelpdeskCasesAdmin, myHelpdeskCases } from '../api/helpdesk'
import { searchDirectory, type DirectoryEntry } from '../api/directory'
import type { HelpdeskCaseResponse } from '../api/types'
import { fuzzyMatch } from '../utils/fuzzy'
import { Icon, type IconName } from './Icon'

export interface SearchablePage {
  to: string
  label: string
  section: string
  icon?: IconName
}

// Extra words people type when they are looking for a page but don't know what
// it is called ("payslip", "laptop", "sick leave" ...). Only used for matching.
const PAGE_KEYWORDS: Record<string, string> = {
  '/ess/profile': 'profile bank details address phone personal info documents certificates celebrations birthday anniversary photo',
  '/ess/notifications': 'notifications updates alerts inbox unread what is new bell messages',
  '/ess/attendance': 'attendance punch clock in out check in working hours late absent present daily',
  '/ess/leave': 'leave vacation sick casual holiday time off apply leave balance',
  '/ess/wfh': 'work from home remote wfh',
  '/ess/regularization': 'regularize regularise missed punch correct attendance forgot',
  '/ess/overtime': 'overtime extra hours comp off',
  '/ess/assets': 'assets laptop device equipment mouse monitor allocated return',
  '/ess/timesheet': 'timesheet time log hours project task billable',
  '/ess/helpdesk': 'helpdesk ticket support issue complaint request raise problem',
  '/ess/org-chart': 'org tree organisation organization chart reporting manager team who',
  '/ess/policies': 'policies policy handbook rules guidelines acknowledge',
  '/mss/dashboard': 'team dashboard overview reports',
  '/mss/leave': 'approve leave requests team',
  '/mss/wfh': 'approve work from home requests',
  '/mss/regularizations': 'approve regularization requests',
  '/mss/overtime': 'approve overtime requests',
  '/mss/timesheet': 'approve timesheets',
  '/mss/approval-delegations': 'delegate approvals out of office proxy',
  '/admin/dashboard': 'admin dashboard overview headcount attendance today present absent late early watch-list timesheet submission helpdesk data quality gaps incomplete profiles',
  '/admin/attendance': 'attendance exceptions import essl biometric punches upload file',
  '/admin/holidays': 'holidays calendar',
  '/admin/leave-types': 'leave types policy',
  '/admin/leave-balances': 'leave balances credit adjust',
  '/admin/shifts': 'shifts timings',
  '/admin/shift-assignments': 'shift roster assign',
  '/admin/wfh-asset-requests': 'wfh asset requests',
  '/admin/asset-categories': 'asset categories',
  '/admin/assets': 'assets inventory allocate laptop serial tag',
  '/admin/timesheet-catalog': 'timesheet catalog projects tasks clients',
  '/admin/employees': 'employees people directory add employee onboard departments designations',
  '/admin/helpdesk': 'helpdesk cases tickets sla profile changes bank details approvals',
  '/admin/helpdesk-categories': 'helpdesk categories routing rules',
  '/admin/policies': 'policies publish documents',
}


// Individual options/sections inside pages ("Apply for leave", "Bank details"...).
// `heading` is the exact <h2> text on that page: choosing the result opens the
// page and scrolls straight to it. Shown only when the user can open `page`.
interface PageAction {
  page: string
  label: string
  heading?: string
  keywords?: string
}

const PAGE_ACTIONS: PageAction[] = [
  { page: '/', label: 'Home – Today', heading: 'Today', keywords: 'dashboard welcome' },
  { page: '/', label: 'Home – Leave balance', heading: 'Leave balance', keywords: 'how many leaves left' },
  { page: '/', label: 'Home – Upcoming holidays', heading: 'Upcoming holidays', keywords: 'next holiday' },
  { page: '/ess/profile', label: 'Profile completeness', heading: 'Profile completeness', keywords: 'missing details fill profile' },
  { page: '/ess/profile', label: 'About you', heading: 'About you', keywords: 'bio photo summary' },
  { page: '/ess/profile', label: 'Contact details', heading: 'Contact details', keywords: 'phone email address update' },
  { page: '/ess/profile', label: 'Personal details', heading: 'Personal details', keywords: 'date of birth marital blood group nationality' },
  { page: '/ess/profile', label: 'Bank details', heading: 'Bank details', keywords: 'bank account ifsc salary change request' },
  { page: '/ess/profile', label: 'Emergency contacts', heading: 'Emergency contacts', keywords: 'emergency family contact' },
  { page: '/ess/profile', label: 'Change password', heading: 'Change password', keywords: 'password reset security' },
  { page: '/ess/profile-changes', label: 'Profile change requests', keywords: 'request change bank pending approval' },
  { page: '/ess/attendance', label: 'Clock in / clock out (Today)', heading: 'Today', keywords: 'punch in out check in check out mark attendance' },
  { page: '/ess/attendance', label: 'Attendance history', heading: 'History', keywords: 'past attendance late absent' },
  { page: '/ess/leave', label: 'Apply for leave', heading: 'Apply for leave', keywords: 'take leave vacation sick casual time off' },
  { page: '/ess/leave', label: 'Leave balance', heading: 'Balance', keywords: 'remaining leaves' },
  { page: '/ess/leave', label: 'Leave history', heading: 'History', keywords: 'past leave cancel leave' },
  { page: '/ess/wfh', label: 'Request work from home', heading: 'New request', keywords: 'wfh remote' },
  { page: '/ess/wfh', label: 'Work from home history', heading: 'History', keywords: 'wfh past cancel' },
  { page: '/ess/regularization', label: 'Request attendance regularization', heading: 'New request', keywords: 'missed punch correction forgot to punch' },
  { page: '/ess/regularization', label: 'Regularization history', heading: 'History' },
  { page: '/ess/overtime', label: 'Request overtime', heading: 'New request', keywords: 'extra hours' },
  { page: '/ess/overtime', label: 'Overtime history', heading: 'History' },
  { page: '/ess/assets', label: 'My allocated assets', heading: 'Allocations', keywords: 'laptop mouse monitor equipment' },
  { page: '/ess/timesheet', label: 'Log time (timesheet)', heading: 'Log time', keywords: 'fill timesheet add hours' },
  { page: '/ess/timesheet', label: 'Timesheet history', heading: 'History', keywords: 'submitted rejected' },
  { page: '/ess/helpdesk', label: 'Raise a helpdesk ticket', heading: 'Raise a ticket', keywords: 'new ticket issue complaint support' },
  { page: '/ess/helpdesk', label: 'My tickets', heading: 'My tickets', keywords: 'ticket status rate reopen' },
  { page: '/mss/dashboard', label: 'Pending approvals right now', heading: 'Pending approvals right now' },
  { page: '/mss/dashboard', label: 'Approval backlog trend', heading: 'Approval backlog trend' },
  { page: '/mss/timesheet', label: 'Pending timesheets', heading: 'Pending', keywords: 'approve reject timesheet' },
  { page: '/mss/timesheet', label: 'Team timesheet completion', heading: 'Team completion', keywords: 'who has not filled' },
  { page: '/mss/timesheet', label: 'Timesheet audit', heading: 'Timesheet Audit', keywords: 'decided past approvals' },
  { page: '/admin/dashboard', label: 'Data quality – most common gaps', keywords: 'missing fields employees not filled' },
  { page: '/admin/attendance', label: 'Import eSSL attendance file', keywords: 'upload biometric csv excel punches daily' },
  { page: '/admin/attendance', label: 'Attendance exception drill-down', heading: 'Exception drill-down', keywords: 'late absent missing punch' },
  { page: '/admin/leave-balances', label: 'Set leave balance', heading: 'Set balance', keywords: 'adjust credit leave' },
  { page: '/admin/employees', label: 'Add a new employee', heading: 'New employee', keywords: 'onboard create hire' },
  { page: '/admin/employees', label: 'Employee directory', heading: 'Employee directory', keywords: 'find employee search roles manager team lead reset password exit' },
  { page: '/admin/assets', label: 'Add an asset', heading: 'Add an asset', keywords: 'new laptop register' },
  { page: '/admin/assets', label: 'Allocate an asset', heading: 'Allocate an asset', keywords: 'issue give laptop' },
  { page: '/admin/assets', label: 'Return an asset', heading: 'Return an asset', keywords: 'collect take back' },
  { page: '/admin/assets', label: 'Assets due for return', heading: 'Due for return', keywords: 'overdue' },
  { page: '/admin/assets', label: 'Asset register', heading: 'Asset register', keywords: 'inventory all assets' },
  { page: '/admin/policies', label: 'Publish a policy', heading: 'Publish a policy', keywords: 'new policy upload' },
  { page: '/admin/policies', label: 'Policy acknowledgement overview', heading: 'Compliance overview', keywords: 'who acknowledged' },
  { page: '/admin/helpdesk', label: 'Helpdesk category routing rules', heading: 'Category routing rules', keywords: 'auto assign' },
]

type ResultKind = 'page' | 'option' | 'person' | 'ticket'
interface Result {
  key: string
  kind: ResultKind
  group: string
  title: string
  subtitle?: string
  /** A second, smaller line under the title (used for people: who they report to and where they sit). */
  meta?: string
  to: string
  icon: IconName
}

const MAX_PER_KIND = 6

export function GlobalSearch({
  pages,
  isHelpdeskAdmin,
  onPageMatches,
}: {
  pages: SearchablePage[]
  isHelpdeskAdmin: boolean
  /** Reports the pages matching the current query (null when not searching) so the sidebar can follow along. */
  onPageMatches?: (paths: Set<string> | null) => void
}) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [people, setPeople] = useState<DirectoryEntry[]>([])
  const [myTickets, setMyTickets] = useState<HelpdeskCaseResponse[]>([])
  const [adminTickets, setAdminTickets] = useState<HelpdeskCaseResponse[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const listId = useId()

  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
    setActive(0)
    // Hand focus back to whatever had it before the search opened.
    const opener = openerRef.current
    openerRef.current = null
    if (opener && opener.isConnected) setTimeout(() => opener.focus(), 0)
  }, [])

  // Ctrl/Cmd+K (or "/" outside a text field) opens the search from anywhere.
  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(true)
      } else if (e.key === '/' && !typing && !open) {
        e.preventDefault()
        setOpen(true)
      } else if (e.key === 'Escape') {
        close()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])

  // Each time the search opens: remember where focus was, focus the box, and load the user's own tickets.
  useEffect(() => {
    if (!open) return
    if (!openerRef.current && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      openerRef.current = document.activeElement
    }
    inputRef.current?.focus()
    myHelpdeskCases({ size: 50 })
      .then((p) => setMyTickets(p.content))
      .catch(() => undefined)
  }, [open])

  // People come from the server's company directory (typo-tolerant there), so the whole org tree is never downloaded just to search it.
  useEffect(() => {
    const q = query.trim()
    if (!open || q.length < 2) {
      setPeople([])
      return
    }
    let cancelled = false
    const timer = setTimeout(() => {
      searchDirectory(q)
        .then((rows) => !cancelled && setPeople(rows))
        .catch(() => !cancelled && setPeople([]))
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [open, query])

  // Helpdesk agents also search every case server-side (typo-tolerant there too).
  useEffect(() => {
    if (!open || !isHelpdeskAdmin || query.trim().length < 2) {
      setAdminTickets([])
      return
    }
    const timer = setTimeout(() => {
      listHelpdeskCasesAdmin({ q: query.trim(), size: MAX_PER_KIND })
        .then((p) => setAdminTickets(p.content))
        .catch(() => setAdminTickets([]))
    }, 250)
    return () => clearTimeout(timer)
  }, [open, isHelpdeskAdmin, query])

  const results = useMemo<Result[]>(() => {
    const q = query.trim()
    // Rank by how well the query hits the page name (best), then its
    // keywords/section, so an admin page is never pushed out by earlier
    // sidebar sections. No query => every page the user can open, grouped by section.
    const score = (p: SearchablePage, extra?: string) => {
      if (!q) return 0
      const label = p.label.toLowerCase()
      const lq = q.toLowerCase()
      if (label === lq) return 100
      if (label.startsWith(lq)) return 90
      if (label.includes(lq)) return 80
      if (fuzzyMatch(p.label, q)) return 60
      if (fuzzyMatch(`${p.section} ${extra ?? ''}`, q)) return 40
      if (fuzzyMatch(`${p.label} ${p.section} ${extra ?? ''}`, q)) return 30
      return -1
    }
    const pageResults: Result[] = pages
      .map((p) => ({ p, sc: score(p, PAGE_KEYWORDS[p.to]) }))
      .filter((x) => !q || x.sc >= 0)
      .sort((a, b) => b.sc - a.sc)
      .slice(0, q ? 12 : 100)
      .map(({ p }) => ({
        key: `page:${p.to}`,
        kind: 'page' as const,
        group: q ? 'Pages' : p.section.split(' · ')[0],
        title: p.label,
        subtitle: q ? p.section : undefined,
        to: p.to,
        icon: p.icon ?? 'list',
      }))
    if (!q) return pageResults

    const available = new Set(pages.map((p) => p.to))
    const optionResults: Result[] = PAGE_ACTIONS.filter((a) => available.has(a.page))
      .filter((a) => fuzzyMatch(`${a.label} ${a.keywords ?? ''}`, q))
      .slice(0, 12)
      .map((a) => ({
        key: `option:${a.page}:${a.label}`,
        kind: 'option',
        group: 'Options & sections',
        title: a.label,
        subtitle: pages.find((p) => p.to === a.page)?.label,
        to: a.heading ? `${a.page}#${encodeURIComponent(a.heading)}` : a.page,
        icon: pages.find((p) => p.to === a.page)?.icon ?? 'list',
      }))

    const personResults: Result[] = people.map((n) => ({
      key: `person:${n.id}`,
      kind: 'person',
      group: 'People',
      title: n.name,
      subtitle: [n.employeeCode, n.designationTitle, n.departmentName].filter(Boolean).join(' · '),
      meta: [n.managerName ? `Reports to ${n.managerName}` : null, n.locationName].filter(Boolean).join(' · ') || undefined,
      to: `/ess/org-chart?q=${encodeURIComponent(n.name)}`,
      icon: 'user',
    }))

    const seen = new Set<number>()
    const ticketResults: Result[] = []
    const base = isHelpdeskAdmin ? '/admin/helpdesk' : '/ess/helpdesk'
    for (const t of [...adminTickets, ...myTickets.filter((c) => fuzzyMatch(`${c.ticketNumber} ${c.subject} ${c.category}`, q))]) {
      if (seen.has(t.id) || ticketResults.length >= MAX_PER_KIND) continue
      seen.add(t.id)
      const own = myTickets.some((m) => m.id === t.id)
      ticketResults.push({
        key: `ticket:${t.id}`,
        kind: 'ticket',
        group: 'Helpdesk tickets',
        title: `${t.ticketNumber} · ${t.subject}`,
        subtitle: `${t.status.replace('_', ' ')} · ${t.category}`,
        to: `${own && !isHelpdeskAdmin ? '/ess/helpdesk' : base}?case=${t.id}`,
        icon: 'inbox',
      })
    }
    return [...pageResults, ...optionResults, ...personResults, ...ticketResults]
  }, [query, pages, people, myTickets, adminTickets, isHelpdeskAdmin])

  useEffect(() => setActive(0), [query])

  useEffect(() => {
    if (!onPageMatches) return
    if (!open || !query.trim()) {
      onPageMatches(null)
      return
    }
    onPageMatches(new Set(results.filter((r) => r.kind === 'page' || r.kind === 'option').map((r) => r.to.split('#')[0])))
  }, [open, query, results, onPageMatches])

  useEffect(() => () => onPageMatches?.(null), [onPageMatches])

  function go(r: Result) {
    close()
    navigate(r.to)
  }

  // Keep the highlighted option in view while arrowing through a long list.
  useEffect(() => {
    document.getElementById(`${listId}-opt-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active, listId])

  function onInputKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Tab') {
      // The dialog has one control (this box); options are chosen with the arrow keys, so Tab must not leave it.
      e.preventDefault()
    } else if (e.key === 'Home' && results.length > 0 && e.ctrlKey) {
      e.preventDefault()
      setActive(0)
    } else if (e.key === 'End' && results.length > 0 && e.ctrlKey) {
      e.preventDefault()
      setActive(results.length - 1)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault()
      go(results[active])
    }
  }

  return (
    <>
      <button type="button" className="global-search-trigger" onClick={() => setOpen(true)} aria-label="Search">
        <Icon name="search" size={15} />
        <span>Search…</span>
        <kbd>Ctrl K</kbd>
      </button>
      {open && (
        <div className="modal-overlay global-search-overlay" onMouseDown={close}>
          <div className="global-search" role="dialog" aria-modal="true" aria-label="Search" onMouseDown={(e) => e.stopPropagation()}>
            <div className="global-search-input">
              <Icon name="search" size={16} />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onInputKey}
                placeholder="Search pages, people, tickets… (typos are fine)"
                role="combobox"
                aria-label="Search pages, people and tickets"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={results.length > 0 ? `${listId}-opt-${active}` : undefined}
                autoComplete="off"
              />
            </div>
            <p className="sr-only" role="status" aria-live="polite">
              {query.trim() ? (results.length === 0 ? 'No results' : `${results.length} result${results.length === 1 ? '' : 's'}`) : ''}
            </p>
            <ul className="global-search-results" id={listId} role="listbox" aria-label="Search results">
              {results.length === 0 && (
                <li className="global-search-empty" role="presentation">
                  Nothing found for “{query.trim()}”.
                </li>
              )}
              {results.map((r, i) => (
                <li key={r.key} role="presentation">
                  {(i === 0 || results[i - 1].group !== r.group) && (
                    <div className="global-search-group" role="presentation">
                      {r.group}
                    </div>
                  )}
                  <button
                    type="button"
                    id={`${listId}-opt-${i}`}
                    role="option"
                    aria-selected={i === active}
                    tabIndex={-1}
                    className={i === active ? 'global-search-item active' : 'global-search-item'}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(r)}
                  >
                    <Icon name={r.icon} size={16} />
                    <span className="gs-main">
                      <span className="gs-title">{r.title}</span>
                      {r.meta && <span className="gs-meta">{r.meta}</span>}
                    </span>
                    {r.subtitle && <span className="gs-sub">{r.subtitle}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  )
}

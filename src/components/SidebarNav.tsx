import { NavLink, useLocation } from 'react-router-dom'
import type { PendingApprovalCounts } from '../hooks/usePendingApprovalCounts'
import { Icon, type IconName } from './Icon'

export interface NavLeaf {
  to: string
  label: string
  icon: IconName
  countKey?: keyof PendingApprovalCounts
}

export interface NavGroup {
  key: string
  label: string
  icon: IconName
  links: NavLeaf[]
}

export type NavEntry = NavLeaf | NavGroup

export function isNavGroup(entry: NavEntry): entry is NavGroup {
  return 'links' in entry
}

interface SidebarNavProps {
  entries: NavEntry[]
  counts: PendingApprovalCounts
  expanded: Set<string>
  onToggleGroup: (key: string) => void
}

function groupBadgeCount(group: NavGroup, counts: PendingApprovalCounts): number {
  return group.links.reduce((sum, link) => sum + (link.countKey ? counts[link.countKey] : 0), 0)
}

export function SidebarNav({ entries, counts, expanded, onToggleGroup }: SidebarNavProps) {
  const location = useLocation()

  return (
    <nav>
      {entries.map((entry) => {
        if (isNavGroup(entry)) {
          const isExpanded = expanded.has(entry.key)
          const badgeCount = groupBadgeCount(entry, counts)
          const hasActiveChild = entry.links.some((link) => location.pathname.startsWith(link.to))
          return (
            <div className="nav-group" key={entry.key}>
              <button
                type="button"
                className={`nav-group-header${isExpanded ? ' expanded' : ''}${hasActiveChild ? ' has-active' : ''}`}
                onClick={() => onToggleGroup(entry.key)}
                aria-expanded={isExpanded}
              >
                <span className="nav-link-content">
                  <Icon name={entry.icon} size={17} />
                  <span>{entry.label}</span>
                </span>
                <span className="nav-group-header-right">
                  {badgeCount > 0 && <span className="nav-badge">{badgeCount}</span>}
                  <Icon name="chevronRight" size={15} className="nav-group-chevron" />
                </span>
              </button>
              <div className={`nav-group-links-wrap${isExpanded ? ' expanded' : ''}`}>
                <div className="nav-group-links">
                  {entry.links.map((link) => (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      className={({ isActive }) => `nav-group-link${isActive ? ' active' : ''}`}
                    >
                      <span className="nav-link-content">
                        <Icon name={link.icon} size={16} />
                        <span>{link.label}</span>
                      </span>
                      {link.countKey && counts[link.countKey] > 0 && (
                        <span className="nav-badge">{counts[link.countKey]}</span>
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            </div>
          )
        }

        return (
          <NavLink key={entry.to} to={entry.to} end={entry.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            <span className="nav-link-content">
              <Icon name={entry.icon} size={17} />
              <span>{entry.label}</span>
            </span>
            {entry.countKey && counts[entry.countKey] > 0 && <span className="nav-badge">{counts[entry.countKey]}</span>}
          </NavLink>
        )
      })}
    </nav>
  )
}

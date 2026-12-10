interface StatusBadgeProps {
  status: string | null | undefined
}

const CLASS_BY_STATUS: Record<string, string> = {
  PENDING: 'badge-pending',
  APPROVED: 'badge-approved',
  PRESENT: 'badge-present',
  WFH: 'badge-approved',
  ON_LEAVE: 'badge-neutral',
  ACTIVE: 'badge-active',
  REJECTED: 'badge-rejected',
  ABSENT: 'badge-absent',
  CANCELLED: 'badge-cancelled',
  HALF_DAY: 'badge-pending',
  // Timesheet
  WITHDRAWN: 'badge-cancelled',
  // Asset / allocation
  AVAILABLE: 'badge-neutral',
  ALLOCATED: 'badge-approved',
  IN_REPAIR: 'badge-pending',
  RETIRED: 'badge-cancelled',
  RETURNED: 'badge-neutral',
  // Helpdesk case status
  OPEN: 'badge-pending',
  IN_PROGRESS: 'badge-info',
  RESOLVED: 'badge-approved',
  CLOSED: 'badge-neutral',
  // Helpdesk priority (reuses StatusBadge for a quick visual cue)
  LOW: 'badge-neutral',
  MEDIUM: 'badge-pending',
  HIGH: 'badge-rejected',
}

export function StatusBadge({ status }: StatusBadgeProps) {
  if (!status) return <span className="badge badge-neutral">&mdash;</span>
  const cls = CLASS_BY_STATUS[status] ?? 'badge-neutral'
  return <span className={`badge ${cls}`}>{status.replaceAll('_', ' ')}</span>
}

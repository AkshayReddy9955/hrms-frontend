import type { NotificationItem, NotificationType } from '../api/notifications'
import type { IconName } from '../components/Icon'

export const NOTIFICATION_TYPE_LABEL: Record<NotificationType, string> = {
  APPROVAL_PENDING: 'Needs your approval',
  APPROVAL_DECISION: 'Request decision',
  HELPDESK_UPDATE: 'Helpdesk',
  PERFORMANCE_REVIEW: 'Performance',
  LEARNING: 'Learning',
  ENGAGEMENT: 'Engagement',
  DOCUMENT_REQUEST: 'Documents',
  POLICY: 'Policy',
  GENERAL: 'General',
}

export function notificationIcon(type: NotificationType): IconName {
  switch (type) {
    case 'APPROVAL_PENDING':
    case 'APPROVAL_DECISION':
      return 'calendarCheck'
    case 'HELPDESK_UPDATE':
      return 'inbox'
    case 'POLICY':
      return 'building'
    case 'DOCUMENT_REQUEST':
      return 'archive'
    default:
      return 'bell'
  }
}

const ESS_PAGE_FOR_REQUEST: Record<string, string> = {
  LEAVE: '/ess/leave',
  WFH: '/ess/wfh',
  REGULARIZATION: '/ess/regularization',
  OVERTIME: '/ess/overtime',
  TIMESHEET: '/ess/timesheet',
  ASSIGNMENT_CHANGE: '/ess/profile',
}
const MSS_PAGE_FOR_REQUEST: Record<string, string> = {
  LEAVE: '/mss/leave',
  WFH: '/mss/wfh',
  REGULARIZATION: '/mss/regularizations',
  OVERTIME: '/mss/overtime',
  TIMESHEET: '/mss/timesheet',
}

/** Where clicking a notification should take the user, or null when there is no page for it. */
export function notificationLink(n: NotificationItem, opts: { canMss: boolean; canHelpdeskAdmin: boolean }): string | null {
  const ref = n.referenceType ?? ''
  if (n.type === 'APPROVAL_PENDING') {
    return (opts.canMss && MSS_PAGE_FOR_REQUEST[ref]) || null
  }
  if (n.type === 'APPROVAL_DECISION') return ESS_PAGE_FOR_REQUEST[ref] ?? null
  switch (ref) {
    case 'HELPDESK_CASE': {
      const mine = /^(your|new reply on your)/i.test(n.title)
      const base = opts.canHelpdeskAdmin && !mine ? '/admin/helpdesk' : '/ess/helpdesk'
      return n.referenceId ? `${base}?case=${n.referenceId}` : base
    }
    case 'POLICY':
      return '/ess/policies'
    case 'ASSET_ALLOCATION':
      return '/ess/assets'
    case 'ASSET_WARRANTY':
      return '/admin/assets'
    case 'TIMESHEET_REMINDER':
      return '/ess/timesheet'
    default:
      return null
  }
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const hrs = Math.floor(min / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}

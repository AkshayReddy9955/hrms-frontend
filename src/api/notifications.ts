import { apiClient } from './client'
import type { Page } from './types'

export type NotificationType =
  | 'APPROVAL_PENDING'
  | 'APPROVAL_DECISION'
  | 'HELPDESK_UPDATE'
  | 'PERFORMANCE_REVIEW'
  | 'LEARNING'
  | 'ENGAGEMENT'
  | 'DOCUMENT_REQUEST'
  | 'POLICY'
  | 'GENERAL'

// Mirrors com.jaydu.hrms.notification.web.dto.NotificationResponse.
export interface NotificationItem {
  id: number
  type: NotificationType
  title: string
  message: string | null
  referenceType: string | null
  referenceId: number | null
  read: boolean
  createdAt: string
}

export function listNotifications(page = 0, size = 20) {
  return apiClient
    .get<Page<NotificationItem>>('/api/ess/notifications', { params: { page, size } })
    .then((r) => r.data)
}

export function unreadNotificationCount() {
  return apiClient.get<number>('/api/ess/notifications/unread-count').then((r) => r.data)
}

export function markNotificationRead(id: number) {
  return apiClient.post<NotificationItem>(`/api/ess/notifications/${id}/read`).then((r) => r.data)
}

export function markAllNotificationsRead() {
  return apiClient.post<number>('/api/ess/notifications/read-all').then((r) => r.data)
}

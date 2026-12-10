import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { canSeeMss, visibleAdminPaths } from '../../auth/roleAccess'
import { getErrorMessage } from '../../api/client'
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from '../../api/notifications'
import type { Page } from '../../api/types'
import { Alert } from '../../components/Alert'
import { Icon } from '../../components/Icon'
import { Pagination } from '../../components/Pagination'
import { NOTIFICATION_TYPE_LABEL, notificationIcon, notificationLink, timeAgo } from '../../utils/notifications'

export function EssNotificationsPage() {
  const { me } = useAuth()
  const navigate = useNavigate()
  const roles = me?.roles ?? []
  const canMss = canSeeMss(roles)
  const canHelpdeskAdmin = visibleAdminPaths(roles).has('/admin/helpdesk')

  const [data, setData] = useState<Page<NotificationItem> | null>(null)
  const [page, setPage] = useState(0)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const load = useCallback(
    (p: number) => {
      setLoading(true)
      setError(null)
      // The API pages the full inbox; "unread only" is applied to the fetched page, so fetch a roomy page then.
      listNotifications(p, unreadOnly ? 100 : 20)
        .then((d) => {
          setData(d)
          setPage(p)
        })
        .catch((err) => setError(getErrorMessage(err)))
        .finally(() => setLoading(false))
    },
    [unreadOnly],
  )

  useEffect(() => load(0), [load])

  function open(n: NotificationItem) {
    if (!n.read) {
      markNotificationRead(n.id)
        .then((updated) => setData((d) => d && { ...d, content: d.content.map((x) => (x.id === n.id ? updated : x)) }))
        .catch(() => undefined)
    }
    const link = notificationLink(n, { canMss, canHelpdeskAdmin })
    if (link) navigate(link)
  }

  function markAll() {
    markAllNotificationsRead()
      .then(() => load(page))
      .catch((err) => setError(getErrorMessage(err)))
  }

  const rows = (data?.content ?? []).filter((n) => !unreadOnly || !n.read)
  const unreadCount = (data?.content ?? []).filter((n) => !n.read).length

  return (
    <div>
      <div className="page-header">
        <h1>Notifications</h1>
        <p>Everything that happened on your requests, approvals, helpdesk tickets and company announcements.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <div className="card">
        <div className="notif-toolbar">
          <div className="notif-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={!unreadOnly} className={!unreadOnly ? 'active' : ''} onClick={() => setUnreadOnly(false)}>
              All
            </button>
            <button type="button" role="tab" aria-selected={unreadOnly} className={unreadOnly ? 'active' : ''} onClick={() => setUnreadOnly(true)}>
              Unread
            </button>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={markAll} disabled={unreadCount === 0}>
            Mark all as read
          </button>
        </div>

        {loading && !data && <p className="hint">Loading…</p>}
        {data && rows.length === 0 && (
          <div className="empty-state">{unreadOnly ? 'No unread notifications.' : "You're all caught up — no notifications yet."}</div>
        )}

        <ul className="notif-full-list">
          {rows.map((n) => {
            const link = notificationLink(n, { canMss, canHelpdeskAdmin })
            return (
              <li key={n.id}>
                <button type="button" className={n.read ? 'notif-row' : 'notif-row unread'} onClick={() => open(n)} disabled={!link && n.read}>
                  <span className="notif-icon">
                    <Icon name={notificationIcon(n.type)} size={16} />
                  </span>
                  <span className="notif-body">
                    <span className="notif-title">{n.title}</span>
                    {n.message && <span className="notif-msg">{n.message}</span>}
                    <span className="notif-meta">
                      <span className="pill">{NOTIFICATION_TYPE_LABEL[n.type]}</span> {timeAgo(n.createdAt)}
                    </span>
                  </span>
                  {!n.read && <span className="notif-dot" aria-hidden="true" />}
                </button>
              </li>
            )
          })}
        </ul>

        {data && !unreadOnly && (
          <Pagination page={page} totalPages={data.totalPages} totalElements={data.totalElements} onChange={load} />
        )}
      </div>
    </div>
  )
}

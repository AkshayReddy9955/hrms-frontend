import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  unreadNotificationCount,
  type NotificationItem,
} from '../api/notifications'
import { notificationIcon, notificationLink, timeAgo } from '../utils/notifications'
import { Icon } from './Icon'

interface Props {
  canMss: boolean
  canHelpdeskAdmin: boolean
}

const POLL_MS = 60_000

export function NotificationBell({ canMss, canHelpdeskAdmin }: Props) {
  const navigate = useNavigate()
  const location = useLocation()
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  const refreshCount = useCallback(() => {
    unreadNotificationCount()
      .then(setUnread)
      .catch(() => undefined)
  }, [])

  // Badge: on mount, every minute, when the tab regains focus, and after each navigation.
  useEffect(() => {
    refreshCount()
    const timer = setInterval(refreshCount, POLL_MS)
    window.addEventListener('focus', refreshCount)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refreshCount)
    }
  }, [refreshCount])
  useEffect(refreshCount, [location.pathname, refreshCount])

  useEffect(() => {
    if (!open) return
    setLoading(true)
    listNotifications(0, 8)
      .then((p) => setItems(p.content))
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
    function onDown(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function openItem(n: NotificationItem) {
    setOpen(false)
    if (!n.read) {
      markNotificationRead(n.id)
        .then(refreshCount)
        .catch(() => undefined)
    }
    const link = notificationLink(n, { canMss, canHelpdeskAdmin })
    navigate(link ?? '/ess/notifications')
  }

  function markAll() {
    markAllNotificationsRead()
      .then(() => {
        setItems((prev) => prev.map((n) => ({ ...n, read: true })))
        setUnread(0)
      })
      .catch(() => undefined)
  }

  return (
    <div className="notif-bell" ref={boxRef}>
      <button
        type="button"
        className="btn btn-secondary btn-sm notif-bell-btn"
        onClick={() => setOpen((o) => !o)}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        title="Notifications"
      >
        <Icon name="bell" size={15} />
        {unread > 0 && <span className="notif-badge">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="notif-panel" role="dialog" aria-label="Notifications">
          <div className="notif-panel-head">
            <strong>Notifications</strong>
            <button type="button" className="link-button" onClick={markAll} disabled={unread === 0}>
              Mark all as read
            </button>
          </div>
          <ul className="notif-list">
            {loading && items.length === 0 && <li className="notif-empty">Loading…</li>}
            {!loading && items.length === 0 && <li className="notif-empty">You're all caught up.</li>}
            {items.map((n) => (
              <li key={n.id}>
                <button type="button" className={n.read ? 'notif-item' : 'notif-item unread'} onClick={() => openItem(n)}>
                  <span className="notif-icon">
                    <Icon name={notificationIcon(n.type)} size={15} />
                  </span>
                  <span className="notif-body">
                    <span className="notif-title">{n.title}</span>
                    {n.message && <span className="notif-msg">{n.message}</span>}
                    <span className="notif-time">{timeAgo(n.createdAt)}</span>
                  </span>
                  {!n.read && <span className="notif-dot" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
          <div className="notif-panel-foot">
            <button
              type="button"
              className="link-button"
              onClick={() => {
                setOpen(false)
                navigate('/ess/notifications')
              }}
            >
              View all notifications
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { photoObjectUrl, usePhotoVersion, type PhotoSize } from '../api/photos'

export function initialsOf(name: string | undefined | null): string {
  if (!name) return '—'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '—'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/** The person's photo when they have one, otherwise their initials. The caller's CSS class sets the size and shape. */
export function Avatar({ employeeId, name, className, size = 'thumb' }: { employeeId: number | null | undefined; name: string | null | undefined; className: string; size?: PhotoSize }) {
  const version = usePhotoVersion(employeeId)
  // The loaded image is remembered with the (person, version) it belongs to, so a stale one is never shown.
  // Only fetch once the avatar is actually on screen -- "Expand all" on a big org chart would otherwise request every photo at once.
  const ref = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (visible || !el) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [visible])

  const [loaded, setLoaded] = useState<{ key: string; url: string | null } | null>(null)
  const key = visible && employeeId != null && version !== undefined ? `${employeeId}:${version}:${size}` : null

  useEffect(() => {
    if (employeeId == null || version === undefined || key === null) return
    let cancelled = false
    photoObjectUrl(employeeId, version, size).then((u) => {
      if (!cancelled) setLoaded({ key, url: u })
    })
    return () => {
      cancelled = true
    }
  }, [employeeId, version, size, key])

  const url = loaded && loaded.key === key ? loaded.url : null

  return (
    <span className={className} ref={ref}>
      {url ? <img src={url} alt="" className="avatar-img" /> : initialsOf(name)}
    </span>
  )
}

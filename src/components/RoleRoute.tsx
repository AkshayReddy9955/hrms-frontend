import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

interface RoleRouteProps {
  roles: string[]
}

/**
 * Gates a nested route tree to whichever of these role names the signed-in
 * account holds. This is a client-side convenience only — the backend's own
 * ess.access/mss.access/admin.access checks (SecurityConfig) are the real
 * enforcement; this just avoids routing someone to a screen that would only
 * ever 403 for them, and keeps it out of the sidebar (see Layout.tsx).
 */
export function RoleRoute({ roles }: RoleRouteProps) {
  const { me } = useAuth()
  const allowed = me ? me.roles.some((r) => roles.includes(r)) : false

  if (!allowed) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { fetchMe, login as loginRequest, type LoginRequest } from '../api/auth'
import { clearAuth, getStoredExpiry, getStoredToken, registerUnauthorizedHandler, storeAuth } from '../api/client'
import type { EmployeeMe } from '../api/types'

interface AuthContextValue {
  me: EmployeeMe | null
  loading: boolean
  isAuthenticated: boolean
  login: (req: LoginRequest) => Promise<void>
  /** Stores a bearer token issued by an SSO redirect (SAML2 or OIDC — see SsoCallbackPage) and loads the profile it belongs to, the same way login() does for a password login. */
  loginWithToken: (token: string, expiresAt: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function tokenIsUsable(): boolean {
  const token = getStoredToken()
  const expiresAt = getStoredExpiry()
  if (!token || !expiresAt) return false
  return new Date(expiresAt).getTime() > Date.now()
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<EmployeeMe | null>(null)
  const [loading, setLoading] = useState(true)

  const logout = useCallback(() => {
    clearAuth()
    setMe(null)
  }, [])

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setMe(null)
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    async function bootstrap() {
      if (!tokenIsUsable()) {
        clearAuth()
        setLoading(false)
        return
      }
      try {
        const profile = await fetchMe()
        if (!cancelled) setMe(profile)
      } catch {
        clearAuth()
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    bootstrap()
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (req: LoginRequest) => {
    const result = await loginRequest(req)
    storeAuth(result.token, result.expiresAt)
    const profile = await fetchMe()
    setMe(profile)
  }, [])

  const loginWithToken = useCallback(async (token: string, expiresAt: string) => {
    storeAuth(token, expiresAt)
    const profile = await fetchMe()
    setMe(profile)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ me, loading, isAuthenticated: me !== null, login, loginWithToken, logout }),
    [me, loading, login, loginWithToken, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}

import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Alert } from '../components/Alert'

/**
 * Where the backend redirects a browser after an SSO login attempt — SAML2
 * (SsoAuthenticationSuccessHandler) or OIDC (OidcAuthenticationSuccessHandler/
 * OidcAuthenticationFailureHandler), both of which append either
 * "?token=...&expiresAt=..." on success or "?error=..." on failure to
 * whatever HRMS_SSO_FRONTEND_CALLBACK_URL is set to. This route is meant to
 * be that URL — see the README's "Enterprise SSO" section.
 */
export function SsoCallbackPage() {
  const { loginWithToken, isAuthenticated } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const ranRef = useRef(false)

  useEffect(() => {
    if (ranRef.current) return
    ranRef.current = true

    const token = searchParams.get('token')
    const expiresAt = searchParams.get('expiresAt')
    const ssoError = searchParams.get('error')

    if (ssoError) {
      setError(ssoError)
      return
    }
    if (!token || !expiresAt) {
      setError('SSO sign-in did not complete — no token was returned. Please try again.')
      return
    }

    loginWithToken(token, expiresAt)
      .then(() => navigate('/', { replace: true }))
      .catch(() => setError('Signed in with Microsoft, but could not load your HRMS profile. Please try again.'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (isAuthenticated && !error) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>HRMS</h1>
        {error ? (
          <>
            <Alert kind="error">{error}</Alert>
            <button type="button" className="btn" onClick={() => navigate('/login', { replace: true })}>
              Back to sign in
            </button>
          </>
        ) : (
          <p className="subtitle">Signing you in…</p>
        )}
      </div>
    </div>
  )
}

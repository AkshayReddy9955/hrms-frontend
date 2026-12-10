import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { confirmPasswordReset } from '../api/auth'
import { getErrorMessage } from '../api/client'
import { Alert } from '../components/Alert'
import { PaletteMenu } from '../components/PaletteMenu'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [token, setToken] = useState(searchParams.get('token') ?? '')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match')
      return
    }
    setSubmitting(true)
    try {
      await confirmPasswordReset({ token: token.trim(), newPassword })
      setDone(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-theme-toggle">
        <PaletteMenu />
      </div>
      <div className="login-card">
        <h1>HRMS</h1>
        <p className="subtitle">Enter the reset code we emailed you, along with a new password</p>
        {error && <Alert kind="error">{error}</Alert>}
        {done ? (
          <>
            <Alert kind="success">Your password has been reset. You can sign in with it now.</Alert>
            <button type="button" className="btn" onClick={() => navigate('/login', { replace: true })}>
              Back to sign in
            </button>
          </>
        ) : (
          <>
            <form onSubmit={handleSubmit}>
              <div className="form-field">
                <label htmlFor="token">Reset code</label>
                <input
                  id="token"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  autoComplete="one-time-code"
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="newPassword">New password</label>
                <input
                  id="newPassword"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="confirmPassword">Confirm new password</label>
                <input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
              <p className="login-hint">
                At least 8 characters, with an uppercase letter, a lowercase letter, a digit, and a special
                character.
              </p>
              <button type="submit" className="btn" disabled={submitting}>
                {submitting ? 'Resetting…' : 'Reset password'}
              </button>
            </form>
            <p className="login-forgot-link">
              <Link to="/forgot-password">Need a new code?</Link>
            </p>
            <p className="login-forgot-link">
              <Link to="/login">Back to sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  )
}

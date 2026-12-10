import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { requestPasswordReset } from '../api/auth'
import { getErrorMessage } from '../api/client'
import { Alert } from '../components/Alert'
import { PaletteMenu } from '../components/PaletteMenu'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await requestPasswordReset({ email })
      // The backend responds identically whether or not this email belongs
      // to an account (see PublicPasswordResetController) so the UI can't
      // reveal that either — always show the same generic confirmation.
      setSubmitted(true)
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
        <p className="subtitle">Reset your password</p>
        {error && <Alert kind="error">{error}</Alert>}
        {submitted ? (
          <>
            <Alert kind="success">
              If that email belongs to an HRMS account, we&apos;ve sent a reset code to it. The code expires in 30
              minutes.
            </Alert>
            <p className="login-forgot-link">
              <Link to="/reset-password">I already have a reset code</Link>
            </p>
            <p className="login-forgot-link">
              <Link to="/login">Back to sign in</Link>
            </p>
          </>
        ) : (
          <>
            <form onSubmit={handleSubmit}>
              <div className="form-field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn" disabled={submitting}>
                {submitting ? 'Sending…' : 'Send reset code'}
              </button>
            </form>
            <p className="login-forgot-link">
              <Link to="/login">Back to sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  )
}

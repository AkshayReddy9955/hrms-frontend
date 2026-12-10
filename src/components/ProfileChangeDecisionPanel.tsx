import { useEffect, useState } from 'react'
import { approveCaseProfileChange, helpdeskCaseProfileChange, rejectCaseProfileChange } from '../api/adminProfile'
import { getErrorMessage } from '../api/client'
import type { ProfileChangeRequestResponse } from '../api/types'
import { Alert } from './Alert'
import { StatusBadge } from './StatusBadge'

/**
 * Shown inside a helpdesk case whose sourceType is PROFILE_CHANGE: lists the
 * fields the employee wants changed and lets HR approve (applies the values
 * to the profile) or reject (needs a note). Deciding also resolves the case.
 */
export function ProfileChangeDecisionPanel({ caseId, onDecided }: { caseId: number; onDecided: () => void }) {
  const [request, setRequest] = useState<ProfileChangeRequestResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setRequest(null)
    setError(null)
    setNote('')
    helpdeskCaseProfileChange(caseId)
      .then(setRequest)
      .catch((err) => setError(getErrorMessage(err)))
  }, [caseId])

  async function decide(approve: boolean) {
    setError(null)
    if (!approve && !note.trim()) {
      setError('Add a note explaining why the change is rejected — the employee will see it.')
      return
    }
    setBusy(true)
    try {
      const updated = approve
        ? await approveCaseProfileChange(caseId, note.trim() || undefined)
        : await rejectCaseProfileChange(caseId, note.trim())
      setRequest(updated)
      onDecided()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card" style={{ marginTop: 12 }}>
      <h3>
        Requested profile changes {request && <StatusBadge status={request.status} />}
      </h3>
      {error && <Alert kind="error">{error}</Alert>}
      {!request && !error && <p className="hint">Loading…</p>}
      {request && (
        <>
          <ul className="upcoming-list">
            {request.items.map((i) => (
              <li key={i.field}>
                <strong>{i.label}:</strong>&nbsp;<span className="changelog-old">{i.oldValue ?? '—'}</span>&nbsp;&rarr;&nbsp;
                <span className="changelog-new">{i.newValue ?? '—'}</span>
              </li>
            ))}
          </ul>
          {request.reason && <p className="hint">Reason given: {request.reason}</p>}
          {request.status === 'PENDING' ? (
            <>
              <div className="form-field">
                <label htmlFor="profileChangeNote">Note (required to reject)</label>
                <input
                  id="profileChangeNote"
                  value={note}
                  maxLength={255}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Visible to the employee"
                />
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-sm" disabled={busy} onClick={() => decide(true)}>
                  Approve &amp; apply
                </button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => decide(false)}>
                  Reject
                </button>
              </div>
            </>
          ) : (
            <p className="hint">
              {request.status === 'APPROVED' ? 'Approved' : request.status === 'REJECTED' ? 'Rejected' : 'Cancelled'}
              {request.approverName ? ` by ${request.approverName}` : ''}
              {request.decisionNote ? ` — ${request.decisionNote}` : ''}
            </p>
          )}
        </>
      )}
    </div>
  )
}

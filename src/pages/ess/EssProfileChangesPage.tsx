import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import {
  cancelProfileChangeRequest,
  myProfile,
  myProfileChangeRequests,
  submitProfileChangeRequest,
} from '../../api/profile'
import type { EmployeeResponse, Page, ProfileChangeRequestResponse, ProfileFieldKey } from '../../api/types'
import { Alert } from '../../components/Alert'
import { Pagination } from '../../components/Pagination'
import { StatusBadge } from '../../components/StatusBadge'
import { formatDateTime } from '../../utils/format'

interface FieldDef {
  key: ProfileFieldKey
  label: string
  kind: 'text' | 'date' | 'select'
  options?: string[]
  hint?: string
  current: (p: EmployeeResponse) => string | null
}

const GENDERS = ['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']
const MARITAL = ['SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED', 'PREFER_NOT_TO_SAY']

const FIELDS: FieldDef[] = [
  { key: 'NAME', label: 'Name', kind: 'text', hint: 'Needs a reason', current: (p) => p.name },
  { key: 'DATE_OF_BIRTH', label: 'Date of birth', kind: 'date', hint: 'Needs a reason', current: (p) => p.dateOfBirth },
  { key: 'GENDER', label: 'Gender', kind: 'select', options: GENDERS, current: (p) => p.gender },
  { key: 'MARITAL_STATUS', label: 'Marital status', kind: 'select', options: MARITAL, current: (p) => p.maritalStatus },
  { key: 'PHONE_COUNTRY_CODE', label: 'Phone country code', kind: 'text', hint: 'Digits only, e.g. 91', current: (p) => p.phoneCountryCode },
  { key: 'PHONE', label: 'Phone number', kind: 'text', hint: '10 digits', current: (p) => p.phone },
  { key: 'ADDRESS', label: 'Address', kind: 'text', current: (p) => p.address },
  { key: 'BANK_ACCOUNT_NUMBER', label: 'Bank account number', kind: 'text', hint: '6–20 digits', current: (p) => p.bankAccountNumber },
  { key: 'BANK_NAME', label: 'Bank name', kind: 'text', current: (p) => p.bankName },
  { key: 'BANK_IFSC_CODE', label: 'IFSC code', kind: 'text', hint: 'e.g. HDFC0001234', current: (p) => p.bankIfscCode },
  { key: 'BANK_BRANCH', label: 'Bank branch', kind: 'text', current: (p) => p.bankBranch },
]

/** Mask all but the last 4 characters of a bank account number shown on screen. */
function display(field: ProfileFieldKey, value: string | null): string {
  if (!value) return '—'
  if (field === 'BANK_ACCOUNT_NUMBER' && value.length > 4) return `****${value.slice(-4)}`
  return value.replaceAll('_', ' ')
}

/**
 * Ask HR to change details on my own profile. Nothing changes until HR
 * approves; while a request is pending a new one can't be submitted (the
 * server enforces this too).
 */
export function EssProfileChangesPage() {
  const [profile, setProfile] = useState<EmployeeResponse | null>(null)
  const [requests, setRequests] = useState<Page<ProfileChangeRequestResponse> | null>(null)
  const [page, setPage] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [selected, setSelected] = useState<Set<ProfileFieldKey>>(new Set())
  const [values, setValues] = useState<Partial<Record<ProfileFieldKey, string>>>({})
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadRequests = useCallback((p: number) => {
    myProfileChangeRequests(p, 10)
      .then(setRequests)
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    myProfile()
      .then(setProfile)
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    loadRequests(page)
  }, [page, loadRequests])

  const hasPending = requests?.content.some((r) => r.status === 'PENDING') ?? false

  function toggle(key: ProfileFieldKey) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    const changes: Partial<Record<ProfileFieldKey, string>> = {}
    for (const key of selected) {
      const value = (values[key] ?? '').trim()
      if (!value) {
        setError('Enter a new value for every field you ticked.')
        return
      }
      changes[key] = value
    }
    if (Object.keys(changes).length === 0) {
      setError('Tick at least one field to change.')
      return
    }
    setSubmitting(true)
    try {
      await submitProfileChangeRequest(changes, reason.trim() || null)
      setSuccess('Request sent to HR. You will be notified when it is decided.')
      setSelected(new Set())
      setValues({})
      setReason('')
      setPage(0)
      loadRequests(0)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancel(id: number) {
    setError(null)
    setSuccess(null)
    try {
      await cancelProfileChangeRequest(id)
      setSuccess('Request cancelled.')
      loadRequests(page)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Profile Change Requests</h1>
        <p>
          Ask HR to correct your name or date of birth, or change bank details. Each request opens a case in{' '}
          <Link to="/ess/helpdesk">Helpdesk</Link> (category Profile Changes), where HR reviews it and you can follow or
          reply. For quick edits to contact details, use <Link to="/ess/profile">My Profile</Link>.
        </p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>New request</h2>
        {hasPending && (
          <Alert kind="info">You already have a request awaiting HR. Wait for it to be decided, or cancel it below.</Alert>
        )}
        {!profile ? (
          <div className="empty-state">Loading…</div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Change</th>
                    <th>Field</th>
                    <th>Current value</th>
                    <th>New value</th>
                  </tr>
                </thead>
                <tbody>
                  {FIELDS.map((f) => {
                    const on = selected.has(f.key)
                    return (
                      <tr key={f.key}>
                        <td>
                          <input
                            type="checkbox"
                            checked={on}
                            disabled={hasPending}
                            onChange={() => toggle(f.key)}
                            aria-label={`Change ${f.label}`}
                          />
                        </td>
                        <td>
                          {f.label}
                          {f.hint && <div className="hint">{f.hint}</div>}
                        </td>
                        <td>{display(f.key, f.current(profile))}</td>
                        <td>
                          {on &&
                            (f.kind === 'select' ? (
                              <select
                                value={values[f.key] ?? ''}
                                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                              >
                                <option value="">Select…</option>
                                {f.options?.map((o) => (
                                  <option key={o} value={o}>
                                    {o.replaceAll('_', ' ')}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type={f.kind}
                                value={values[f.key] ?? ''}
                                onChange={(e) =>
                                  setValues((v) => ({
                                    ...v,
                                    [f.key]: f.key === 'BANK_IFSC_CODE' ? e.target.value.toUpperCase() : e.target.value,
                                  }))
                                }
                                maxLength={f.key === 'ADDRESS' ? 255 : 150}
                              />
                            ))}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="form-field" style={{ marginTop: 12 }}>
              <label htmlFor="pcrReason">Reason</label>
              <textarea
                id="pcrReason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
                rows={2}
                placeholder="Required for a name or date of birth correction"
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn" disabled={submitting || hasPending}>
                {submitting ? 'Submitting…' : 'Submit for approval'}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="card">
        <h2>My requests</h2>
        {!requests && !error && <div className="empty-state">Loading…</div>}
        {requests && requests.content.length === 0 && <div className="empty-state">You haven&apos;t submitted any requests.</div>}
        {requests && requests.content.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Submitted</th>
                    <th>Changes</th>
                    <th>Status</th>
                    <th>Decision</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {requests.content.map((r) => (
                    <tr key={r.id}>
                      <td>{formatDateTime(r.requestedAt)}</td>
                      <td>
                        {r.items.map((i) => (
                          <div key={i.field}>
                            <strong>{i.label}:</strong> {display(i.field, i.oldValue)} &rarr; {display(i.field, i.newValue)}
                          </div>
                        ))}
                        {r.reason && <div className="hint">Reason: {r.reason}</div>}
                      </td>
                      <td>
                        <StatusBadge status={r.status} />
                        {r.helpdeskCaseId && (
                          <div className="hint">
                            <Link to="/ess/helpdesk">Helpdesk case #{r.helpdeskCaseId}</Link>
                          </div>
                        )}
                      </td>
                      <td>
                        {r.approverName ? `${r.approverName}` : '—'}
                        {r.decidedAt && <div className="hint">{formatDateTime(r.decidedAt)}</div>}
                        {r.decisionNote && <div className="hint">{r.decisionNote}</div>}
                      </td>
                      <td>
                        {r.status === 'PENDING' && (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCancel(r.id)}>
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={requests.number}
              totalPages={requests.totalPages}
              totalElements={requests.totalElements}
              onChange={setPage}
            />
          </>
        )}
      </div>
    </div>
  )
}

import { Fragment, useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { listLocations, type LocationOption } from '../../api/locations'
import { listDepartments } from '../../api/org'
import {
  createPolicy,
  downloadPolicyAttachmentAdmin,
  listPoliciesAdmin,
  policyComplianceOverview,
  policyCompliance,
  policyVersionHistory,
  setPolicyActive,
  uploadPolicyAttachment,
  type CreatePolicyRequest,
} from '../../api/policies'
import { getErrorMessage } from '../../api/client'
import type { DepartmentResponse, EmploymentType, PolicyComplianceSummary, PolicyResponse } from '../../api/types'
import { Alert } from '../../components/Alert'

const EMPTY_FORM: CreatePolicyRequest = {
  title: '',
  content: '',
  version: 1,
  mandatory: false,
  supersedesPolicyId: null,
  departmentId: null,
  locationId: null,
  employmentType: null,
}

const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: 'Full time',
  PART_TIME: 'Part time',
  CONTRACT: 'Contract',
  INTERN: 'Intern',
  CONSULTANT: 'Consultant',
}

function preview(content: string, max = 300): string {
  if (content.length <= max) return content
  return content.slice(0, max).trimEnd() + '…'
}

function audienceSummary(p: PolicyResponse): string {
  const parts: string[] = []
  if (p.departmentName) parts.push(p.departmentName)
  if (p.locationName) parts.push(p.locationName)
  if (p.employmentType) parts.push(EMPLOYMENT_TYPE_LABELS[p.employmentType])
  return parts.length > 0 ? parts.join(', ') : 'All employees'
}

function completionBadgeClass(pct: number): string {
  if (pct >= 80) return 'badge-active'
  if (pct >= 40) return 'badge-pending'
  return 'badge-rejected'
}

export function AdminPoliciesPage() {
  const [policies, setPolicies] = useState<PolicyResponse[]>([])
  const [departments, setDepartments] = useState<DepartmentResponse[]>([])
  const [locations, setLocations] = useState<LocationOption[]>([])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [form, setForm] = useState<CreatePolicyRequest>(EMPTY_FORM)
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)

  const [detailsOpenId, setDetailsOpenId] = useState<number | null>(null)
  const [detailsLoadingId, setDetailsLoadingId] = useState<number | null>(null)
  const [complianceData, setComplianceData] = useState<Record<number, PolicyComplianceSummary>>({})
  const [historyData, setHistoryData] = useState<Record<number, PolicyResponse[]>>({})

  const [overview, setOverview] = useState<PolicyComplianceSummary[] | null>(null)
  const [overviewOpenId, setOverviewOpenId] = useState<number | null>(null)

  function load() {
    listPoliciesAdmin()
      .then(setPolicies)
      .catch((err) => setError(getErrorMessage(err)))
    policyComplianceOverview()
      .then(setOverview)
      .catch((err) => setError(getErrorMessage(err)))
  }

  useEffect(load, [])
  useEffect(() => {
    Promise.all([listDepartments(), listLocations()])
      .then(([d, l]) => {
        setDepartments(d)
        setLocations(l)
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  // Selecting a policy to supersede pre-fills its title, next version
  // number, and audience/mandatory settings — all still editable, just a
  // sensible starting point for "republish this with updates". See
  // Policy.groupId's own doc comment on the backend for what this
  // relationship actually is now (no longer a title-matching heuristic).
  function handleSupersedesChange(value: string) {
    const supersedesPolicyId = value ? Number(value) : null
    setForm((f) => {
      if (supersedesPolicyId == null) return { ...f, supersedesPolicyId: null }
      const target = policies.find((p) => p.id === supersedesPolicyId)
      if (!target) return { ...f, supersedesPolicyId }
      return {
        ...f,
        supersedesPolicyId,
        title: target.title,
        version: target.version + 1,
        mandatory: target.mandatory,
        departmentId: target.departmentId,
        locationId: target.locationId,
        employmentType: target.employmentType,
      }
    })
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setAttachmentFile(e.target.files && e.target.files.length > 0 ? e.target.files[0] : null)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setSubmitting(true)
    try {
      const created = await createPolicy(form)
      if (attachmentFile) {
        await uploadPolicyAttachment(created.id, attachmentFile)
      }
      setSuccess('Policy published.')
      setForm(EMPTY_FORM)
      setAttachmentFile(null)
      load()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function toggleActive(p: PolicyResponse) {
    setError(null)
    setSuccess(null)
    setBusyId(p.id)
    try {
      await setPolicyActive(p.id, !p.active)
      load()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  async function toggleDetails(policyId: number) {
    if (detailsOpenId === policyId) {
      setDetailsOpenId(null)
      return
    }
    setDetailsOpenId(policyId)
    if (complianceData[policyId] && historyData[policyId]) return
    setError(null)
    setDetailsLoadingId(policyId)
    try {
      const [compliance, history] = await Promise.all([policyCompliance(policyId), policyVersionHistory(policyId)])
      setComplianceData((prev) => ({ ...prev, [policyId]: compliance }))
      setHistoryData((prev) => ({ ...prev, [policyId]: history }))
    } catch (err) {
      setError(getErrorMessage(err))
      setDetailsOpenId(null)
    } finally {
      setDetailsLoadingId(null)
    }
  }

  async function handleDownloadAttachment(p: PolicyResponse) {
    if (!p.attachmentFileName) return
    setError(null)
    try {
      await downloadPolicyAttachmentAdmin(p.id, p.attachmentFileName)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const activePoliciesForSupersedes = policies.filter((p) => p.active)
  const sortedOverview = overview
    ? [...overview].sort((a, b) => {
        const pctA = a.totalEmployees > 0 ? a.acknowledgedCount / a.totalEmployees : 1
        const pctB = b.totalEmployees > 0 ? b.acknowledgedCount / b.totalEmployees : 1
        return pctA - pctB
      })
    : null

  return (
    <div>
      <div className="page-header">
        <h1>Policies</h1>
        <p>Publish company policies for employees to view (Employee Self-Service &rarr; Company Policies).</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>Compliance overview</h2>
        <p className="hint">Every currently active policy, lowest completion first.</p>
        {sortedOverview === null && <div className="empty-state">Loading&hellip;</div>}
        {sortedOverview && sortedOverview.length === 0 && (
          <div className="empty-state">No active policies yet.</div>
        )}
        {sortedOverview && sortedOverview.length > 0 && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Acknowledged</th>
                  <th>Completion</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sortedOverview.map((s) => {
                  const pct = s.totalEmployees > 0 ? Math.round((s.acknowledgedCount / s.totalEmployees) * 100) : 100
                  const open = overviewOpenId === s.policyId
                  return (
                    <Fragment key={s.policyId}>
                      <tr>
                        <td>{s.title}</td>
                        <td>
                          {s.acknowledgedCount}/{s.totalEmployees}
                        </td>
                        <td>
                          <span className={`badge ${completionBadgeClass(pct)}`}>{pct}%</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setOverviewOpenId(open ? null : s.policyId)}
                          >
                            {open ? 'Hide' : 'Details'}
                          </button>
                        </td>
                      </tr>
                      {open && (
                        <tr>
                          <td colSpan={4}>
                            {s.unacknowledged.length > 0 ? (
                              <p style={{ margin: 0 }}>
                                {s.unacknowledged.map((e) => `${e.name} (${e.employeeCode})`).join(', ')}
                              </p>
                            ) : (
                              <p className="hint" style={{ margin: 0 }}>
                                Everyone has acknowledged this policy.
                              </p>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h2>Publish a policy</h2>
        <p className="hint">
          Publishing always creates a new policy row — there's no in-place edit, so employees who already read an
          older version aren't silently shown different text under the same acknowledgement.
        </p>
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="supersedes">New version of (optional)</label>
            <select
              id="supersedes"
              value={form.supersedesPolicyId ?? ''}
              onChange={(e) => handleSupersedesChange(e.target.value)}
            >
              <option value="">None — this is a new policy</option>
              {activePoliciesForSupersedes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} (v{p.version})
                </option>
              ))}
            </select>
          </div>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="title">Title</label>
              <input
                id="title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="version">Version</label>
              <input
                id="version"
                type="number"
                min={1}
                value={form.version}
                onChange={(e) => setForm((f) => ({ ...f, version: Number(e.target.value) }))}
                required
              />
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="content">Content</label>
            <textarea
              id="content"
              rows={8}
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              maxLength={8000}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="attachment">Attachment (optional — PDF, Word doc, or image)</label>
            <input id="attachment" type="file" onChange={handleFileChange} />
          </div>
          <p className="hint">Audience — leave any of these unset to apply to everyone along that dimension.</p>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="department">Department</label>
              <select
                id="department"
                value={form.departmentId ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value ? Number(e.target.value) : null }))}
              >
                <option value="">All departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="location">Location</label>
              <select
                id="location"
                value={form.locationId ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, locationId: e.target.value ? Number(e.target.value) : null }))}
              >
                <option value="">All locations</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="employmentType">Employment type</label>
              <select
                id="employmentType"
                value={form.employmentType ?? ''}
                onChange={(e) =>
                  setForm((f) => ({ ...f, employmentType: (e.target.value || null) as EmploymentType | null }))
                }
              >
                <option value="">All employment types</option>
                {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-actions">
            <label>
              <input
                type="checkbox"
                checked={form.mandatory}
                onChange={(e) => setForm((f) => ({ ...f, mandatory: e.target.checked }))}
              />{' '}
              Required reading — flagged for employees until they acknowledge it
            </label>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Publishing…' : 'Publish policy'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>All policies</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Version</th>
                <th>Audience</th>
                <th>Status</th>
                <th>Required</th>
                <th></th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {policies.map((p) => {
                const compliance = complianceData[p.id]
                const history = historyData[p.id]
                const open = detailsOpenId === p.id
                return (
                  <Fragment key={p.id}>
                    <tr>
                      <td>{p.title}</td>
                      <td>v{p.version}</td>
                      <td>{audienceSummary(p)}</td>
                      <td>
                        <span className={`badge ${p.active ? 'badge-active' : 'badge-neutral'}`}>
                          {p.active ? 'Active' : 'Retired'}
                        </span>
                      </td>
                      <td>
                        {p.mandatory ? (
                          <span className="badge badge-pending">Required</span>
                        ) : (
                          <span className="badge badge-neutral">Optional</span>
                        )}
                      </td>
                      <td>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleDetails(p.id)}>
                          {detailsLoadingId === p.id ? 'Loading…' : open ? 'Hide' : 'Details'}
                        </button>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={busyId === p.id}
                          onClick={() => toggleActive(p)}
                        >
                          {busyId === p.id ? 'Saving…' : p.active ? 'Retire' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                    {open && compliance && history && (
                      <tr>
                        <td colSpan={7}>
                          <div style={{ padding: '8px 4px' }}>
                            <p style={{ whiteSpace: 'pre-wrap', margin: '0 0 12px' }}>{preview(p.content)}</p>

                            <p style={{ margin: '0 0 4px' }}>
                              <strong>Attachment:</strong>{' '}
                              {p.attachmentFileName ? (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => handleDownloadAttachment(p)}
                                >
                                  Download {p.attachmentFileName}
                                </button>
                              ) : (
                                <span className="hint">None</span>
                              )}
                            </p>

                            <p style={{ margin: '12px 0 4px' }}>
                              <strong>
                                {compliance.acknowledgedCount} of {compliance.totalEmployees}
                              </strong>{' '}
                              employees within this policy's audience have acknowledged it
                              {compliance.totalEmployees > 0 &&
                                ` (${Math.round((compliance.acknowledgedCount / compliance.totalEmployees) * 100)}%)`}
                              .
                            </p>
                            {compliance.unacknowledged.length > 0 ? (
                              <p style={{ margin: '0 0 12px' }}>
                                <span className="hint">Haven&rsquo;t acknowledged yet: </span>
                                {compliance.unacknowledged.map((e) => `${e.name} (${e.employeeCode})`).join(', ')}
                              </p>
                            ) : (
                              <p className="hint" style={{ margin: '0 0 12px' }}>
                                Everyone has acknowledged this policy.
                              </p>
                            )}

                            <p style={{ margin: '0 0 4px' }}>
                              <strong>Version history:</strong>
                            </p>
                            <p style={{ margin: 0 }}>
                              {history.map((v) => (
                                <span key={v.id} className={`badge ${v.active ? 'badge-active' : 'badge-neutral'}`} style={{ marginRight: 6 }}>
                                  v{v.version} {v.active ? '(active)' : '(retired)'}
                                </span>
                              ))}
                            </p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
          {policies.length === 0 && <div className="empty-state">No policies published yet.</div>}
        </div>
      </div>
    </div>
  )
}

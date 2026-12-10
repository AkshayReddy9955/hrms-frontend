import { useEffect, useState } from 'react'
import { acknowledgePolicy, downloadMyPolicyAttachment, myPolicies } from '../../api/policies'
import { getErrorMessage } from '../../api/client'
import type { PolicyAcknowledgementStatus } from '../../api/types'
import { Alert } from '../../components/Alert'

/** Every currently-active company policy scoped to the signed-in employee, in full, with an acknowledge action per policy — see EssPolicyController.acknowledge() on the backend. */
export function EssPoliciesPage() {
  const [policies, setPolicies] = useState<PolicyAcknowledgementStatus[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [acknowledgingId, setAcknowledgingId] = useState<number | null>(null)
  const [downloadingId, setDownloadingId] = useState<number | null>(null)

  useEffect(() => {
    myPolicies()
      .then(setPolicies)
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  async function handleAcknowledge(policyId: number) {
    setError(null)
    setAcknowledgingId(policyId)
    try {
      await acknowledgePolicy(policyId)
      setPolicies((prev) => prev?.map((p) => (p.policyId === policyId ? { ...p, acknowledged: true } : p)) ?? prev)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setAcknowledgingId(null)
    }
  }

  async function handleDownload(p: PolicyAcknowledgementStatus) {
    if (!p.attachmentFileName) return
    setError(null)
    setDownloadingId(p.policyId)
    try {
      await downloadMyPolicyAttachment(p.policyId, p.attachmentFileName)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setDownloadingId(null)
    }
  }

  const pendingRequired = policies?.filter((p) => p.mandatory && !p.acknowledged) ?? []

  return (
    <div>
      <div className="page-header">
        <h1>Company Policies</h1>
        <p>Please read each policy below and acknowledge it.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {pendingRequired.length > 0 && (
        <Alert kind="info">
          You have {pendingRequired.length} required {pendingRequired.length === 1 ? 'policy' : 'policies'} to
          acknowledge: {pendingRequired.map((p) => p.title).join(', ')}.
        </Alert>
      )}
      {!policies && !error && <div className="empty-state">Loading&hellip;</div>}
      {policies && policies.length === 0 && (
        <div className="card">
          <div className="empty-state">No policies have been published yet.</div>
        </div>
      )}

      {policies?.map((p) => (
        <div className="card" key={p.policyId}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <h2 style={{ margin: 0 }}>{p.title}</h2>
            <span className="badge badge-neutral">v{p.version}</span>
            {p.mandatory && !p.acknowledged && <span className="badge badge-pending">Required</span>}
            {p.acknowledged && <span className="badge badge-active">Acknowledged</span>}
          </div>
          <p style={{ whiteSpace: 'pre-wrap', color: 'var(--color-text)', margin: '0 0 12px' }}>
            {p.content || 'No content provided for this policy yet.'}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            {!p.acknowledged && (
              <button
                type="button"
                className="btn"
                disabled={acknowledgingId === p.policyId}
                onClick={() => handleAcknowledge(p.policyId)}
              >
                {acknowledgingId === p.policyId ? 'Saving…' : 'I have read and understood'}
              </button>
            )}
            {p.attachmentFileName && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={downloadingId === p.policyId}
                onClick={() => handleDownload(p)}
              >
                {downloadingId === p.policyId ? 'Downloading…' : `Download ${p.attachmentFileName}`}
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

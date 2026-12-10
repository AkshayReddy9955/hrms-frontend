import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { applyWfh, cancelWfh, myWfhHistory, wfhManagerOptions, wfhTeamLeadOptions } from '../../api/wfh'
import { assetCategoriesEss, myAssetAllocations } from '../../api/assets'
import { getErrorMessage } from '../../api/client'
import type { AssetCategoryOption, MyAssetAllocation } from '../../api/assets'
import type { ApproverOption, Page, WfhRequestResponse } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { Alert } from '../../components/Alert'
import { Modal } from '../../components/Modal'
import { MultiSearchSelect } from '../../components/MultiSearchSelect'
import { SearchSelect, type SearchSelectOption } from '../../components/SearchSelect'
import { Pagination } from '../../components/Pagination'
import { StatusBadge } from '../../components/StatusBadge'
import { WfhRequestDetails } from '../../components/WfhRequestDetails'
import { todayIso } from '../../utils/format'

export function EssWfhPage() {
  const { me } = useAuth()

  const [startDate, setStartDate] = useState(todayIso())
  const [endDate, setEndDate] = useState(todayIso())
  const [reason, setReason] = useState('')
  // Pre-filled from the employee's own profile (teamLeadId/managerId, if
  // set), but editable -- same "per-request pick drives approval" rule as
  // EssLeavePage. See WfhService.routingOwnerFor()'s own doc comment.
  const [teamLeadId, setTeamLeadId] = useState('')
  const [managerId, setManagerId] = useState('')
  const [teamLeadOptions, setTeamLeadOptions] = useState<ApproverOption[]>([])
  const [teamLeadOptionsError, setTeamLeadOptionsError] = useState<string | null>(null)
  const [managerOptions, setManagerOptions] = useState<ApproverOption[]>([])
  const [managerOptionsError, setManagerOptionsError] = useState<string | null>(null)
  const [takeHomeIds, setTakeHomeIds] = useState<string[]>([])
  const [requestedCategoryIds, setRequestedCategoryIds] = useState<string[]>([])
  const [assetNote, setAssetNote] = useState('')
  const [showAssetFields, setShowAssetFields] = useState(false)

  const [myAllocations, setMyAllocations] = useState<MyAssetAllocation[]>([])
  const [allocationsError, setAllocationsError] = useState<string | null>(null)
  const [categories, setCategories] = useState<AssetCategoryOption[]>([])
  const [categoriesError, setCategoriesError] = useState<string | null>(null)

  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [page, setPage] = useState(0)
  const [history, setHistory] = useState<Page<WfhRequestResponse> | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)

  const [selectedRequest, setSelectedRequest] = useState<WfhRequestResponse | null>(null)

  const loadHistory = useCallback((pageToLoad: number) => {
    myWfhHistory(pageToLoad)
      .then((data) => {
        setHistory(data)
        setPage(pageToLoad)
      })
      .catch((err) => setHistoryError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    loadHistory(0)
  }, [loadHistory])

  useEffect(() => {
    wfhTeamLeadOptions()
      .then(setTeamLeadOptions)
      .catch((err) => setTeamLeadOptionsError(getErrorMessage(err)))
    wfhManagerOptions()
      .then(setManagerOptions)
      .catch((err) => setManagerOptionsError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    if (me?.teamLeadId && !teamLeadId && teamLeadOptions.some((o) => o.id === me.teamLeadId)) {
      setTeamLeadId(String(me.teamLeadId))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, teamLeadOptions])

  useEffect(() => {
    if (me?.managerId && !managerId && managerOptions.some((o) => o.id === me.managerId)) {
      setManagerId(String(me.managerId))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, managerOptions])

  const teamLeadSelectOptions: SearchSelectOption[] = teamLeadOptions.map((o) => ({
    value: String(o.id),
    label: o.name,
    sublabel: o.employeeCode,
  }))

  const managerSelectOptions: SearchSelectOption[] = managerOptions.map((o) => ({
    value: String(o.id),
    label: o.name,
    sublabel: o.employeeCode,
  }))

  // Only fetched once the asset section is actually opened — most WFH
  // requests don't need it, so there's no point asking for this on every
  // page load.
  useEffect(() => {
    if (!showAssetFields || myAllocations.length > 0 || categories.length > 0) return
    myAssetAllocations(0, 100)
      .then((p) => setMyAllocations(p.content.filter((a) => a.status === 'ALLOCATED')))
      .catch((err) => setAllocationsError(getErrorMessage(err)))
    assetCategoriesEss()
      .then(setCategories)
      .catch((err) => setCategoriesError(getErrorMessage(err)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAssetFields])

  const takeHomeOptions: SearchSelectOption[] = myAllocations.map((a) => ({
    value: String(a.id),
    label: a.asset.assetTag,
    sublabel: a.asset.model ? `${a.asset.category} — ${a.asset.model}` : a.asset.category,
  }))

  const categoryOptions: SearchSelectOption[] = categories.map((c) => ({
    value: String(c.id),
    label: c.name,
  }))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (endDate < startDate) {
      setError('End date cannot be before start date.')
      return
    }
    if (!teamLeadId) {
      setError('Please choose a team lead for this request.')
      return
    }
    if (!managerId) {
      setError('Please choose a manager for this request.')
      return
    }
    setSubmitting(true)
    try {
      await applyWfh({
        startDate,
        endDate,
        reason: reason || undefined,
        takeHomeAssetAllocationIds: takeHomeIds.length > 0 ? takeHomeIds.map(Number) : undefined,
        requestedAssetCategoryIds: requestedCategoryIds.length > 0 ? requestedCategoryIds.map(Number) : undefined,
        assetRequestNote: assetNote || undefined,
        teamLeadId: Number(teamLeadId),
        managerId: Number(managerId),
      })
      setSuccess('WFH request submitted.')
      setReason('')
      setTakeHomeIds([])
      setRequestedCategoryIds([])
      setAssetNote('')
      loadHistory(0)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancel(id: number) {
    if (!window.confirm('Cancel this WFH request?')) return
    setError(null)
    try {
      await cancelWfh(id)
      loadHistory(page)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Work From Home</h1>
        <p>Request to work from home for a date range, optionally tagging assets you&apos;re taking home.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>New request</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="startDate">Start date</label>
              <input id="startDate" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="endDate">End date</label>
              <input id="endDate" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
            </div>
            <div className="form-field">
              <label htmlFor="teamLeadId">Team lead</label>
              <SearchSelect
                id="teamLeadId"
                options={teamLeadSelectOptions}
                value={teamLeadId}
                onChange={setTeamLeadId}
                placeholder="Search team leads…"
                emptyMessage={teamLeadOptions.length === 0 ? 'No team leads available' : undefined}
              />
              {teamLeadOptionsError && <p className="hint">Couldn&apos;t load team leads: {teamLeadOptionsError}</p>}
            </div>
            <div className="form-field">
              <label htmlFor="managerId">Manager</label>
              <SearchSelect
                id="managerId"
                options={managerSelectOptions}
                value={managerId}
                onChange={setManagerId}
                placeholder="Search managers…"
                emptyMessage={managerOptions.length === 0 ? 'No managers available' : undefined}
              />
              {managerOptionsError && <p className="hint">Couldn&apos;t load managers: {managerOptionsError}</p>}
            </div>
          </div>
          <div className="form-field" style={{ marginTop: 12 }}>
            <label htmlFor="reason">Reason</label>
            <textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAssetFields((v) => !v)}>
              {showAssetFields ? 'Hide' : 'Taking assets home / need one issued?'}
            </button>
          </div>

          {showAssetFields && (
            <div className="form-grid" style={{ marginTop: 8 }}>
              <div className="form-field">
                <label htmlFor="takeHomeIds">Your assets to take home</label>
                <MultiSearchSelect
                  id="takeHomeIds"
                  options={takeHomeOptions}
                  values={takeHomeIds}
                  onChange={setTakeHomeIds}
                  placeholder="Search your allocated assets…"
                  emptyMessage={myAllocations.length === 0 ? 'No assets currently allocated to you' : undefined}
                />
                {allocationsError && <p className="hint">Couldn&apos;t load your assets: {allocationsError}</p>}
              </div>
              <div className="form-field">
                <label htmlFor="requestedCategoryIds">Asset categories you&apos;d like issued</label>
                <MultiSearchSelect
                  id="requestedCategoryIds"
                  options={categoryOptions}
                  values={requestedCategoryIds}
                  onChange={setRequestedCategoryIds}
                  placeholder="Search asset categories…"
                />
                {categoriesError && <p className="hint">Couldn&apos;t load categories: {categoriesError}</p>}
              </div>
              <div className="form-field">
                <label htmlFor="assetNote">Note for HR</label>
                <input id="assetNote" value={assetNote} onChange={(e) => setAssetNote(e.target.value)} maxLength={255} />
              </div>
            </div>
          )}

          <div className="form-actions">
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit request'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>History</h2>
        {historyError && <Alert kind="error">{historyError}</Alert>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Start</th>
                <th>End</th>
                <th>Status</th>
                <th>Approver</th>
                <th>Asset request</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {history?.content.map((r) => (
                <tr key={r.id}>
                  <td>{r.startDate}</td>
                  <td>{r.endDate}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td>{r.approverName ?? '—'}</td>
                  <td>
                    {r.requestedAssetCategories.length > 0
                      ? `${r.requestedAssetCategories.join(', ')} ${r.assetRequestFulfilled ? '(fulfilled)' : '(pending)'}`
                      : '—'}
                  </td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedRequest(r)}>
                      View
                    </button>
                    {r.status === 'PENDING' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginLeft: 6 }}
                        onClick={() => handleCancel(r.id)}
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {history && history.content.length === 0 && <div className="empty-state">No WFH requests yet.</div>}
        </div>
        {history && (
          <Pagination page={page} totalPages={history.totalPages} totalElements={history.totalElements} onChange={loadHistory} />
        )}
      </div>

      <Modal open={selectedRequest !== null} onClose={() => setSelectedRequest(null)} title="WFH request details">
        {selectedRequest && <WfhRequestDetails request={selectedRequest} />}
      </Modal>
    </div>
  )
}

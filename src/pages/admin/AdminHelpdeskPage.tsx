import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  addHelpdeskCommentAdmin,
  addHelpdeskInternalNote,
  assignHelpdeskCase,
  deleteHelpdeskCategoryRule,
  getHelpdeskCaseAdmin,
  helpdeskCaseCommentsAdmin,
  listHelpdeskCasesAdmin,
  listHelpdeskCategoriesAdmin,
  listHelpdeskCategoryRules,
  reopenHelpdeskCase,
  setHelpdeskCategoryRule,
  updateHelpdeskCaseStatus,
} from '../../api/helpdesk'
import { searchEmployeeOptions, type EmployeeOption } from '../../api/employees'
import { getErrorMessage } from '../../api/client'
import type {
  HelpdeskCaseCommentResponse,
  HelpdeskCasePriority,
  HelpdeskCaseResponse,
  HelpdeskCaseStatus,
  HelpdeskCategoryAssignmentRuleResponse,
  HelpdeskCategoryResponse,
  Page,
} from '../../api/types'
import { Alert } from '../../components/Alert'
import { Modal } from '../../components/Modal'
import { ProfileChangeDecisionPanel } from '../../components/ProfileChangeDecisionPanel'
import { Pagination } from '../../components/Pagination'
import { SearchSelect, type SearchSelectOption } from '../../components/SearchSelect'
import { StatusBadge } from '../../components/StatusBadge'
import { formatDateTime } from '../../utils/format'
import { helpdeskCategoryLabel } from '../../utils/helpdeskCategories'

function toEmployeeOption(e: EmployeeOption): SearchSelectOption {
  return {
    value: String(e.id),
    label: e.name,
    sublabel: `${e.employeeCode}${e.department ? ' · ' + e.department : ''}`,
  }
}

const DECIDABLE_STATUSES: HelpdeskCaseStatus[] = ['IN_PROGRESS', 'RESOLVED', 'CLOSED']

export function AdminHelpdeskPage() {
  const [employeesError, setEmployeesError] = useState<string | null>(null)

  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [filterStatus, setFilterStatus] = useState<HelpdeskCaseStatus | ''>('')
  const [filterCategoryId, setFilterCategoryId] = useState('')
  const [filterPriority, setFilterPriority] = useState<HelpdeskCasePriority | ''>('')
  const [filterAssignedToId, setFilterAssignedToId] = useState('')
  const [filterQ, setFilterQ] = useState('')
  const [page, setPage] = useState(0)
  const [cases, setCases] = useState<Page<HelpdeskCaseResponse> | null>(null)

  const [searchParams] = useSearchParams()
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const fromLink = Number(searchParams.get('case'))
    return Number.isFinite(fromLink) && fromLink > 0 ? fromLink : null
  })
  const [selected, setSelected] = useState<HelpdeskCaseResponse | null>(null)
  const [comments, setComments] = useState<HelpdeskCaseCommentResponse[]>([])
  const [detailError, setDetailError] = useState<string | null>(null)

  const [newComment, setNewComment] = useState('')
  const [commentBusy, setCommentBusy] = useState(false)
  const [newNote, setNewNote] = useState('')
  const [noteBusy, setNoteBusy] = useState(false)
  const [assigneeId, setAssigneeId] = useState('')
  const [assignBusy, setAssignBusy] = useState(false)
  const [nextStatus, setNextStatus] = useState<HelpdeskCaseStatus>('IN_PROGRESS')
  const [statusBusy, setStatusBusy] = useState(false)
  const [reopenBusy, setReopenBusy] = useState(false)

  const [rules, setRules] = useState<HelpdeskCategoryAssignmentRuleResponse[]>([])
  const [rulesError, setRulesError] = useState<string | null>(null)
  const [categories, setCategories] = useState<HelpdeskCategoryResponse[]>([])
  const [ruleCategoryId, setRuleCategoryId] = useState('')
  const [ruleAssigneeId, setRuleAssigneeId] = useState('')
  const [ruleBusy, setRuleBusy] = useState(false)

  const loadCases = useCallback(
    (pageToLoad: number) => {
      listHelpdeskCasesAdmin({
        status: filterStatus || undefined,
        categoryId: filterCategoryId ? Number(filterCategoryId) : undefined,
        priority: filterPriority || undefined,
        assignedToId: filterAssignedToId ? Number(filterAssignedToId) : undefined,
        q: filterQ || undefined,
        page: pageToLoad,
      })
        .then((data) => {
          setCases(data)
          setPage(pageToLoad)
        })
        .catch((err) => setError(getErrorMessage(err)))
    },
    [filterStatus, filterCategoryId, filterPriority, filterAssignedToId, filterQ],
  )

  const loadRules = useCallback(() => {
    listHelpdeskCategoryRules()
      .then(setRules)
      .catch((err) => setRulesError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    listHelpdeskCategoriesAdmin()
      .then(setCategories)
      .catch((err) => setRulesError(getErrorMessage(err)))
    loadRules()
  }, [loadRules])

  useEffect(() => {
    loadCases(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterStatus, filterCategoryId, filterPriority, filterAssignedToId, filterQ])

  const loadDetail = useCallback((id: number) => {
    setDetailError(null)
    Promise.all([getHelpdeskCaseAdmin(id), helpdeskCaseCommentsAdmin(id)])
      .then(([caseData, commentPage]) => {
        setSelected(caseData)
        setComments(commentPage.content)
        setAssigneeId('')
      })
      .catch((err) => setDetailError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    if (selectedId !== null) {
      loadDetail(selectedId)
    } else {
      // Clears the previous case's detail the moment the modal closes
      // (Escape/backdrop/x-button all funnel through setSelectedId(null))
      // rather than leaving it in state -- without this, reopening on a
      // different row would flash the last-viewed case's subject/comments
      // for the instant before the fresh loadDetail() call above resolves.
      setSelected(null)
      setComments([])
    }
  }, [selectedId, loadDetail])

  // Server-side typeahead (see SearchSelect's loadOptions doc comment) — no
  // seed needed on any of the three pickers below: filterAssignedToId,
  // assigneeId, and ruleAssigneeId all only ever get set by picking an
  // option out of their own dropdown (the *current* assignee elsewhere on
  // this page is shown as plain text via assignedToName, not through a
  // SearchSelect value).
  const loadEmployeeOptions = useCallback((query: string) => {
    return searchEmployeeOptions(query)
      .then((opts) => {
        setEmployeesError(null)
        return opts.map(toEmployeeOption)
      })
      .catch((err) => {
        setEmployeesError(getErrorMessage(err))
        return []
      })
  }, [])

  function refreshAfterMutation() {
    loadCases(page)
    if (selectedId !== null) loadDetail(selectedId)
  }

  async function handleAddComment() {
    if (selectedId === null || !newComment.trim()) return
    setCommentBusy(true)
    setDetailError(null)
    try {
      await addHelpdeskCommentAdmin(selectedId, newComment.trim())
      setNewComment('')
      loadDetail(selectedId)
    } catch (err) {
      setDetailError(getErrorMessage(err))
    } finally {
      setCommentBusy(false)
    }
  }

  async function handleAddNote() {
    if (selectedId === null || !newNote.trim()) return
    setNoteBusy(true)
    setDetailError(null)
    try {
      await addHelpdeskInternalNote(selectedId, newNote.trim())
      setNewNote('')
      loadDetail(selectedId)
    } catch (err) {
      setDetailError(getErrorMessage(err))
    } finally {
      setNoteBusy(false)
    }
  }

  async function handleAssign() {
    if (selectedId === null || !assigneeId) return
    setAssignBusy(true)
    setDetailError(null)
    try {
      await assignHelpdeskCase(selectedId, Number(assigneeId))
      setAssigneeId('')
      refreshAfterMutation()
    } catch (err) {
      setDetailError(getErrorMessage(err))
    } finally {
      setAssignBusy(false)
    }
  }

  async function handleUpdateStatus() {
    if (selectedId === null) return
    setStatusBusy(true)
    setDetailError(null)
    try {
      // Same message box the "Send reply" button above uses — whatever is
      // typed there goes along with the status change in this one request,
      // so closing/resolving a case with a note to the employee is a single
      // click on "Update status", not "type it once, then click twice"
      // (once for "Send reply", once for "Update status"). The backend
      // posts it as a normal reply comment when the transition is into
      // RESOLVED/CLOSED (see HelpdeskService.updateStatus()'s own doc).
      await updateHelpdeskCaseStatus(selectedId, nextStatus, newComment.trim() || undefined)
      setNewComment('')
      setSuccess(`Case marked ${helpdeskCategoryLabel(nextStatus)}.`)
      refreshAfterMutation()
    } catch (err) {
      setDetailError(getErrorMessage(err))
    } finally {
      setStatusBusy(false)
    }
  }

  async function handleReopen() {
    if (selectedId === null) return
    if (!window.confirm('Reopen this case?')) return
    setReopenBusy(true)
    setDetailError(null)
    try {
      await reopenHelpdeskCase(selectedId)
      refreshAfterMutation()
    } catch (err) {
      setDetailError(getErrorMessage(err))
    } finally {
      setReopenBusy(false)
    }
  }

  async function handleSetRule(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!ruleAssigneeId) {
      setError('Please choose a default assignee for the routing rule.')
      return
    }
    if (!ruleCategoryId) {
      setError('Please choose a category for the routing rule.')
      return
    }
    setRuleBusy(true)
    try {
      await setHelpdeskCategoryRule(Number(ruleCategoryId), Number(ruleAssigneeId))
      setSuccess('Routing rule saved.')
      setRuleAssigneeId('')
      loadRules()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setRuleBusy(false)
    }
  }

  async function handleDeleteRule(categoryId: number, categoryName: string) {
    if (!window.confirm(`Remove the routing rule for ${categoryName}?`)) return
    setError(null)
    try {
      await deleteHelpdeskCategoryRule(categoryId)
      loadRules()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Helpdesk Cases</h1>
        <p>HR/IT&apos;s queue of employee tickets — triage, assign, and resolve.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}
      {employeesError && <Alert kind="error">Could not search employees: {employeesError}</Alert>}

      <div className="card">
        <h2>Filters</h2>
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="filterStatus">Status</label>
            <select id="filterStatus" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as HelpdeskCaseStatus | '')}>
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="filterCategory">Category</label>
            <select id="filterCategory" value={filterCategoryId} onChange={(e) => setFilterCategoryId(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="filterPriority">Priority</label>
            <select id="filterPriority" value={filterPriority} onChange={(e) => setFilterPriority(e.target.value as HelpdeskCasePriority | '')}>
              <option value="">All priorities</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="filterAssignedTo">Assigned to</label>
            <SearchSelect
              id="filterAssignedTo"
              options={[]}
              loadOptions={loadEmployeeOptions}
              value={filterAssignedToId}
              onChange={setFilterAssignedToId}
              placeholder="Anyone"
            />
          </div>
          <div className="form-field">
            <label htmlFor="filterQ">Search</label>
            <input id="filterQ" value={filterQ} onChange={(e) => setFilterQ(e.target.value)} placeholder="Ticket ID (HD-000042), subject or description…" />
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Cases</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Subject</th>
                <th>Raised by</th>
                <th>Category</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Assigned to</th>
                <th>Raised</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {cases?.content.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.ticketNumber}</strong></td>
                  <td>{c.subject}</td>
                  <td>{c.raisedByName}</td>
                  <td>{helpdeskCategoryLabel(c.category)}</td>
                  <td>
                    <StatusBadge status={c.priority} />
                  </td>
                  <td>
                    <StatusBadge status={c.status} />
                  </td>
                  <td>{c.assignedToName ?? '—'}</td>
                  <td>{formatDateTime(c.createdAt)}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedId(c.id)}>
                      {selectedId === c.id ? 'Viewing' : 'View'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {cases && cases.content.length === 0 && <div className="empty-state">No cases match these filters.</div>}
        </div>
        {cases && (
          <Pagination page={page} totalPages={cases.totalPages} totalElements={cases.totalElements} onChange={loadCases} />
        )}
      </div>

      <Modal
        open={selectedId !== null}
        onClose={() => setSelectedId(null)}
        title={selected ? `${selected.ticketNumber} · ${selected.subject}` : 'Loading…'}
      >
        {detailError && <Alert kind="error">{detailError}</Alert>}
        {selected && (
          <>
            <p className="hint">
              Raised by {selected.raisedByName} &middot; <StatusBadge status={selected.status} /> &middot;{' '}
              <StatusBadge status={selected.priority} /> &middot; {helpdeskCategoryLabel(selected.category)} &middot; assigned to{' '}
              {selected.assignedToName ?? 'nobody yet'}
            </p>
            {selected.description && <p>{selected.description}</p>}
            {selected.resolutionNotes && <Alert kind="success">Resolution: {selected.resolutionNotes}</Alert>}
            {selected.sourceType === 'PROFILE_CHANGE' && (
              <ProfileChangeDecisionPanel caseId={selected.id} onDecided={refreshAfterMutation} />
            )}

            <h3 style={{ marginTop: 16 }}>Conversation</h3>
            <ul className="upcoming-list">
              {comments.map((c) => (
                <li key={c.id} style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 2 }}>
                  <span>
                    <strong>{c.authorName}</strong> &middot; {formatDateTime(c.createdAt)}
                    {c.internal && <span className="badge badge-pending" style={{ marginLeft: 8 }}>Internal</span>}
                  </span>
                  <span>{c.message}</span>
                </li>
              ))}
              {comments.length === 0 && <li>No messages yet.</li>}
            </ul>

            <div className="dashboard-grid" style={{ marginTop: 12 }}>
              <div>
                <div className="form-field">
                  <label htmlFor="newComment">Message to employee (optional)</label>
                  <textarea id="newComment" value={newComment} onChange={(e) => setNewComment(e.target.value)} maxLength={2000} />
                  <p className="hint">
                    Send it now with &quot;Send reply&quot;, or leave it here and it goes out automatically when you
                    click &quot;Update status&quot; below — no need to do both.
                  </p>
                </div>
                <div className="form-actions">
                  <button type="button" className="btn btn-sm" disabled={commentBusy || !newComment.trim()} onClick={handleAddComment}>
                    {commentBusy ? 'Sending…' : 'Send reply'}
                  </button>
                </div>
              </div>
              <div>
                <div className="form-field">
                  <label htmlFor="newNote">Internal note (HR/IT only)</label>
                  <textarea id="newNote" value={newNote} onChange={(e) => setNewNote(e.target.value)} maxLength={2000} />
                </div>
                <div className="form-actions">
                  <button type="button" className="btn btn-secondary btn-sm" disabled={noteBusy || !newNote.trim()} onClick={handleAddNote}>
                    {noteBusy ? 'Saving…' : 'Add internal note'}
                  </button>
                </div>
              </div>
            </div>

            <div className="dashboard-grid" style={{ marginTop: 16 }}>
              <div>
                <h3>Assign</h3>
                <SearchSelect
                  id="assignee"
                  options={[]}
                  loadOptions={loadEmployeeOptions}
                  value={assigneeId}
                  onChange={setAssigneeId}
                  placeholder="Search employees…"
                />
                <div className="form-actions">
                  <button type="button" className="btn btn-sm" disabled={assignBusy || !assigneeId} onClick={handleAssign}>
                    {assignBusy ? 'Assigning…' : 'Assign'}
                  </button>
                </div>
              </div>
              <div>
                <h3>Update status</h3>
                <div className="form-field">
                  <label htmlFor="nextStatus">New status</label>
                  <select id="nextStatus" value={nextStatus} onChange={(e) => setNextStatus(e.target.value as HelpdeskCaseStatus)}>
                    {DECIDABLE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {helpdeskCategoryLabel(s)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-actions" style={{ marginTop: 8 }}>
                  <button type="button" className="btn btn-sm" disabled={statusBusy} onClick={handleUpdateStatus}>
                    {statusBusy ? 'Saving…' : 'Update status'}
                  </button>
                  {selected.status === 'RESOLVED' && (
                    <button type="button" className="btn btn-secondary btn-sm" disabled={reopenBusy} onClick={handleReopen}>
                      {reopenBusy ? 'Reopening…' : 'Reopen'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </Modal>

      <div className="card">
        <h2>Category routing rules</h2>
        <p className="hint">A new case in a category with a rule is auto-assigned to that default agent.</p>
        {rulesError && <Alert kind="error">{rulesError}</Alert>}
        <form onSubmit={handleSetRule}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="ruleCategory">Category</label>
              <select id="ruleCategory" value={ruleCategoryId} onChange={(e) => setRuleCategoryId(e.target.value)}>
                <option value="">Choose a category…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="ruleAssignee">Default assignee</label>
              <SearchSelect
                id="ruleAssignee"
                options={[]}
                loadOptions={loadEmployeeOptions}
                value={ruleAssigneeId}
                onChange={setRuleAssigneeId}
                placeholder="Search employees…"
              />
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-sm" disabled={ruleBusy}>
              {ruleBusy ? 'Saving…' : 'Save rule'}
            </button>
          </div>
        </form>

        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Default assignee</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id}>
                  <td>{r.categoryName}</td>
                  <td>{r.defaultAssigneeName}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDeleteRule(r.categoryId, r.categoryName)}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rules.length === 0 && <div className="empty-state">No routing rules configured — new cases go unassigned.</div>}
        </div>
      </div>
    </div>
  )
}

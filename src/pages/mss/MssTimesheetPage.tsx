import { useCallback, useEffect, useState } from 'react'
import {
  approveTimesheet,
  approveTimesheetsBatch,
  myTeam,
  pendingTimesheetsForTeam,
  rejectTimesheet,
  rejectTimesheetsBatch,
  searchDecidedTimesheets,
  teamTimesheetCompletion,
} from '../../api/mss'
import { activeClientsEss, activeProjectsEss, activeSubTasksEss } from '../../api/timesheet'
import { getErrorMessage } from '../../api/client'
import type {
  ClientResponse,
  EmployeeResponse,
  Page,
  ProjectResponse,
  SubTaskResponse,
  TimesheetCompletionResponse,
  TimesheetResponse,
  TimesheetStatus,
} from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { isApprovalViewOnly } from '../../auth/roleAccess'
import { Alert } from '../../components/Alert'
import { Modal } from '../../components/Modal'
import { Pagination } from '../../components/Pagination'
import { TimesheetEntryDetails } from '../../components/TimesheetEntryDetails'
import { daysAgoIso, todayIso } from '../../utils/format'

export function MssTimesheetPage() {
  const { me } = useAuth()
  // Note/Team completion's own "always scoped to your own direct
  // reports, no company-wide bypass" comment on
  // MssTimesheetController.teamCompletion() still holds -- viewOnly
  // only affects the Pending table below, which DOES get the
  // company-wide listing for a view-all holder.
  const viewOnly = isApprovalViewOnly(me?.permissions ?? [])
  const [pending, setPending] = useState<Page<TimesheetResponse> | null>(null)
  const [pendingPage, setPendingPage] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [busyId, setBusyId] = useState<number | null>(null)
  const [selectedEntry, setSelectedEntry] = useState<TimesheetResponse | null>(null)

  // Bulk-decide: an independent selection + shared note, separate from the
  // per-row notes above — a manager approving/rejecting several entries at
  // once typically wants one note ("weekly batch approved"), not to fill in
  // ten identical ones.
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [bulkNote, setBulkNote] = useState('')
  const [bulkBusy, setBulkBusy] = useState(false)

  const [from, setFrom] = useState(daysAgoIso(7))
  const [to, setTo] = useState(todayIso())
  const [completion, setCompletion] = useState<TimesheetCompletionResponse[] | null>(null)
  const [completionError, setCompletionError] = useState<string | null>(null)
  const [completionLoading, setCompletionLoading] = useState(false)

  const loadPending = useCallback((page: number) => {
    pendingTimesheetsForTeam(page)
      .then((d) => {
        setPending(d)
        setPendingPage(page)
        setSelected(new Set())
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    loadPending(0)
  }, [loadPending])

  // --- Self-audit: search entries I've decided (approved or rejected) ---
  const [team, setTeam] = useState<EmployeeResponse[]>([])
  const [projects, setProjects] = useState<ProjectResponse[]>([])
  const [clients, setClients] = useState<ClientResponse[]>([])
  const [subTasks, setSubTasks] = useState<SubTaskResponse[]>([])
  const [refDataError, setRefDataError] = useState<string | null>(null)

  const [searchEmployeeId, setSearchEmployeeId] = useState('')
  const [searchProjectId, setSearchProjectId] = useState('')
  const [searchSubTaskId, setSearchSubTaskId] = useState('')
  const [searchClientId, setSearchClientId] = useState('')
  const [searchStatus, setSearchStatus] = useState<'' | TimesheetStatus>('')
  const [searchFrom, setSearchFrom] = useState('')
  const [searchTo, setSearchTo] = useState('')
  const [decided, setDecided] = useState<Page<TimesheetResponse> | null>(null)
  const [decidedPage, setDecidedPage] = useState(0)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [searchLoading, setSearchLoading] = useState(false)

  useEffect(() => {
    Promise.all([myTeam(), activeProjectsEss(), activeClientsEss()])
      .then(([teamPage, projectList, clientList]) => {
        setTeam(teamPage.content)
        setProjects(projectList)
        setClients(clientList)
      })
      .catch((err) => setRefDataError(getErrorMessage(err)))
  }, [])

  // Narrows to the chosen project's sub-tasks, same cascade as the ESS
  // submission form -- clearing any sub-task selection that no longer
  // belongs to the newly chosen project (or to "any project").
  useEffect(() => {
    if (!searchProjectId) {
      setSubTasks([])
      setSearchSubTaskId('')
      return
    }
    activeSubTasksEss(Number(searchProjectId))
      .then(setSubTasks)
      .catch((err) => setRefDataError(getErrorMessage(err)))
    setSearchSubTaskId('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchProjectId])

  const loadDecided = useCallback(
    (page: number) => {
      setSearchError(null)
      setSearchLoading(true)
      searchDecidedTimesheets({
        status: searchStatus || undefined,
        employeeId: searchEmployeeId ? Number(searchEmployeeId) : undefined,
        projectId: searchProjectId ? Number(searchProjectId) : undefined,
        subTaskId: searchSubTaskId ? Number(searchSubTaskId) : undefined,
        clientId: searchClientId ? Number(searchClientId) : undefined,
        from: searchFrom || undefined,
        to: searchTo || undefined,
        page,
      })
        .then((d) => {
          setDecided(d)
          setDecidedPage(page)
        })
        .catch((err) => setSearchError(getErrorMessage(err)))
        .finally(() => setSearchLoading(false))
    },
    [searchStatus, searchEmployeeId, searchProjectId, searchSubTaskId, searchClientId, searchFrom, searchTo],
  )

  // Loads the manager's most recent decisions on first render, same as the
  // Pending table above -- the filters below then narrow it further.
  useEffect(() => {
    loadDecided(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function clearDecidedFilters() {
    setSearchEmployeeId('')
    setSearchProjectId('')
    setSearchSubTaskId('')
    setSearchClientId('')
    setSearchStatus('')
    setSearchFrom('')
    setSearchTo('')
  }

  async function handleDecision(id: number, approve: boolean) {
    if (!approve && !window.confirm('Reject this timesheet entry?')) return
    setError(null)
    setSuccess(null)
    setBusyId(id)
    try {
      const note = notes[id]?.trim() || undefined
      if (approve) {
        await approveTimesheet(id, note)
      } else {
        await rejectTimesheet(id, note)
      }
      setSuccess(`Entry ${approve ? 'approved' : 'rejected'}.`)
      setNotes((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      loadPending(pendingPage)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  function toggleSelected(id: number) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    const ids = pending?.content.map((t) => t.id) ?? []
    setSelected((prev) => (prev.size === ids.length ? new Set() : new Set(ids)))
  }

  async function handleBulkDecision(approve: boolean) {
    if (selected.size === 0) return
    if (!approve && !window.confirm(`Reject ${selected.size} selected timesheet entries?`)) return
    setError(null)
    setSuccess(null)
    setBulkBusy(true)
    try {
      const ids = Array.from(selected)
      // The bulk note box above is the one note that goes on every selected
      // entry, separate from each row's own per-row note input — but a
      // manager who typed a note into a row before selecting it and hitting
      // "Reject selected" (instead of that row's own Reject button) has
      // every reason to expect that note to be used, not to be told a note
      // is required when they already gave one. Bulk note wins when set;
      // otherwise, if every selected row shares one note (most commonly
      // just the one row a manager filled in before selecting it), reuse
      // it rather than rejecting the whole batch for a note mismatch.
      let note = bulkNote.trim() || undefined
      if (!note) {
        const rowNotes = new Set(ids.map((id) => notes[id]?.trim()).filter((n): n is string => !!n))
        if (rowNotes.size === 1) {
          note = rowNotes.values().next().value
        }
      }
      const result = approve ? await approveTimesheetsBatch(ids, note) : await rejectTimesheetsBatch(ids, note)
      const verb = approve ? 'approved' : 'rejected'
      if (result.failed.length === 0) {
        setSuccess(`${result.succeeded.length} ${result.succeeded.length === 1 ? 'entry' : 'entries'} ${verb}.`)
      } else {
        setError(
          `${result.succeeded.length} ${verb}, ${result.failed.length} failed: ` +
            result.failed.map((f) => `#${f.id} (${f.reason ?? 'unknown error'})`).join('; '),
        )
      }
      setBulkNote('')
      loadPending(pendingPage)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBulkBusy(false)
    }
  }

  async function handleCheckCompletion() {
    if (to < from) {
      setCompletionError('End date cannot be before start date.')
      return
    }
    setCompletionError(null)
    setCompletionLoading(true)
    try {
      const data = await teamTimesheetCompletion(from, to)
      setCompletion(data)
    } catch (err) {
      setCompletionError(getErrorMessage(err))
    } finally {
      setCompletionLoading(false)
    }
  }

  const allOnPageSelected = (pending?.content.length ?? 0) > 0 && selected.size === pending?.content.length

  return (
    <div>
      <div className="page-header">
        <h1>Timesheet Approvals</h1>
        <p>Pending timesheet entries from your direct reports, and who still owes hours for a date range.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>Pending</h2>
        {!pending && !error && <div className="empty-state">Loading&hellip;</div>}

        {pending && pending.content.length > 0 && !viewOnly && (
          <div className="bulk-actions-bar">
            <span className="hint">{selected.size} selected</span>
            <input
              type="text"
              className="entry-row-input"
              placeholder="Note for ALL selected entries (required to reject)"
              value={bulkNote}
              onChange={(e) => setBulkNote(e.target.value)}
              maxLength={500}
              style={{ maxWidth: 280 }}
            />
            <button
              type="button"
              className="btn btn-sm"
              disabled={selected.size === 0 || bulkBusy}
              onClick={() => handleBulkDecision(true)}
            >
              {bulkBusy ? 'Saving…' : `Approve selected (${selected.size})`}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={selected.size === 0 || bulkBusy}
              onClick={() => handleBulkDecision(false)}
            >
              Reject selected ({selected.size})
            </button>
          </div>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>
                  {pending && pending.content.length > 0 && !viewOnly && (
                    <input type="checkbox" checked={allOnPageSelected} onChange={toggleSelectAll} aria-label="Select all" />
                  )}
                </th>
                <th>Employee</th>
                <th>Project</th>
                <th>Sub-task</th>
                <th>Date</th>
                <th>Hours</th>
                <th>Description</th>
                <th>Note</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {pending?.content.map((t) => (
                <tr key={t.id}>
                  <td>
                    {!viewOnly && (
                      <input
                        type="checkbox"
                        checked={selected.has(t.id)}
                        onChange={() => toggleSelected(t.id)}
                        aria-label={`Select entry ${t.id}`}
                      />
                    )}
                  </td>
                  <td>
                    {t.employee.name} ({t.employee.employeeCode})
                  </td>
                  <td>
                    {t.project.code} — {t.project.name}
                  </td>
                  <td>{t.subTask?.name ?? '—'}</td>
                  <td>{t.workDate}</td>
                  <td>{t.hours}</td>
                  <td>{t.description ?? '—'}</td>
                  <td>
                    {viewOnly ? (
                      <span className="hint">—</span>
                    ) : (
                      <textarea
                        className="note-input"
                        placeholder="Optional note"
                        value={notes[t.id] ?? ''}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [t.id]: e.target.value }))}
                      />
                    )}
                  </td>
                  <td className="row-actions">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedEntry(t)}>
                      View
                    </button>
                    {viewOnly ? (
                      <span
                        className="hint"
                        style={{ marginLeft: 6 }}
                        title="You can see every pending entry, but approval authority stays with the team lead/manager."
                      >
                        View only
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ marginLeft: 6 }}
                          disabled={busyId === t.id}
                          onClick={() => handleDecision(t.id, true)}
                        >
                          {busyId === t.id ? 'Saving…' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ marginLeft: 6 }}
                          disabled={busyId === t.id}
                          onClick={() => handleDecision(t.id, false)}
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pending && pending.content.length === 0 && <div className="empty-state">No pending timesheet entries.</div>}
        </div>
        {pending && (
          <Pagination
            page={pendingPage}
            totalPages={pending.totalPages}
            totalElements={pending.totalElements}
            onChange={loadPending}
          />
        )}
      </div>

      <div className="card">
        <h2>Team completion</h2>
        <p className="hint">See who on your team hasn&apos;t logged hours for a date range yet.</p>
        {completionError && <Alert kind="error">{completionError}</Alert>}
        <div className="form-grid" style={{ maxWidth: 480 }}>
          <div className="form-field">
            <label htmlFor="from">From</label>
            <input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="to">To</label>
            <input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-sm" disabled={completionLoading} onClick={handleCheckCompletion}>
            {completionLoading ? 'Checking…' : 'Check completion'}
          </button>
        </div>

        {completion && (
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Total hours</th>
                  <th>Complete</th>
                </tr>
              </thead>
              <tbody>
                {completion.map((row) => (
                  <tr key={row.employee.id}>
                    <td>
                      {row.employee.name} ({row.employee.employeeCode})
                    </td>
                    <td>{row.totalHours}</td>
                    <td>
                      <span className={`badge ${row.complete ? 'badge-approved' : 'badge-pending'}`}>
                        {row.complete ? 'Complete' : 'Incomplete'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {completion.length === 0 && <div className="empty-state">No direct reports found.</div>}
          </div>
        )}
      </div>

      <div className="card">
        <h2>Timesheet Audit</h2>
        <p className="hint">
          Search timesheet entries you&apos;ve personally approved or rejected — by employee, project, sub-task,
          client, status, or date range. Any combination of filters is fine; leave a field blank to not filter on it.
          Leaving both dates blank shows the last 90 days — set a &quot;Date from&quot; to search further back.
        </p>
        {refDataError && <Alert kind="error">Could not load filter options: {refDataError}</Alert>}
        {searchError && <Alert kind="error">{searchError}</Alert>}

        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="decidedEmployee">Employee</label>
            <select id="decidedEmployee" value={searchEmployeeId} onChange={(e) => setSearchEmployeeId(e.target.value)}>
              <option value="">Any employee</option>
              {team.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.employeeCode})
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="decidedProject">Project</label>
            <select id="decidedProject" value={searchProjectId} onChange={(e) => setSearchProjectId(e.target.value)}>
              <option value="">Any project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="decidedSubTask">Sub-task</label>
            <select
              id="decidedSubTask"
              value={searchSubTaskId}
              onChange={(e) => setSearchSubTaskId(e.target.value)}
              disabled={!searchProjectId}
            >
              <option value="">{searchProjectId ? 'Any sub-task' : 'Choose a project first'}</option>
              {subTasks.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="decidedClient">Client</label>
            <select id="decidedClient" value={searchClientId} onChange={(e) => setSearchClientId(e.target.value)}>
              <option value="">Any client</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="decidedStatus">Decision</label>
            <select
              id="decidedStatus"
              value={searchStatus}
              onChange={(e) => setSearchStatus(e.target.value as '' | TimesheetStatus)}
            >
              <option value="">Approved or rejected</option>
              <option value="APPROVED">Approved only</option>
              <option value="REJECTED">Rejected only</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="decidedFrom">Date from</label>
            <input id="decidedFrom" type="date" value={searchFrom} onChange={(e) => setSearchFrom(e.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="decidedTo">Date to</label>
            <input id="decidedTo" type="date" value={searchTo} onChange={(e) => setSearchTo(e.target.value)} />
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-sm" disabled={searchLoading} onClick={() => loadDecided(0)}>
            {searchLoading ? 'Searching…' : 'Search'}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={clearDecidedFilters}>
            Clear filters
          </button>
        </div>

        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Project</th>
                <th>Sub-task</th>
                <th>Client</th>
                <th>Date</th>
                <th>Hours</th>
                <th>Status</th>
                <th>Decided at</th>
                <th>Note</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {decided?.content.map((t) => (
                <tr key={t.id}>
                  <td>
                    {t.employee.name} ({t.employee.employeeCode})
                  </td>
                  <td>
                    {t.project.code} — {t.project.name}
                  </td>
                  <td>{t.subTask?.name ?? '—'}</td>
                  <td>{t.project.clientName ?? '—'}</td>
                  <td>{t.workDate}</td>
                  <td>{t.hours}</td>
                  <td>
                    <span className={`badge ${t.status === 'APPROVED' ? 'badge-approved' : 'badge-rejected'}`}>
                      {t.status}
                    </span>
                  </td>
                  <td>{t.decidedAt ? new Date(t.decidedAt).toLocaleString() : '—'}</td>
                  <td>{t.decisionNote ?? '—'}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedEntry(t)}>
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {decided && decided.content.length === 0 && (
            <div className="empty-state">No decided entries match these filters.</div>
          )}
        </div>
        {decided && (
          <Pagination
            page={decidedPage}
            totalPages={decided.totalPages}
            totalElements={decided.totalElements}
            onChange={loadDecided}
          />
        )}
      </div>

      <Modal open={selectedEntry !== null} onClose={() => setSelectedEntry(null)} title="Timesheet entry details">
        {selectedEntry && <TimesheetEntryDetails entry={selectedEntry} />}
      </Modal>
    </div>
  )
}

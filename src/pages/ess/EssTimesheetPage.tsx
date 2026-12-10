import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { getErrorMessage } from '../../api/client'
import {
  activeClientsEss,
  activeProjectsEss,
  activeSubTasksEss,
  myTimesheetEntriesInRange,
  myTimesheetHistory,
  submitTimesheetBatch,
  withdrawTimesheet,
  type SubmitTimesheetRequest,
} from '../../api/timesheet'
import type { ClientResponse, Page, ProjectResponse, SubTaskResponse, TimesheetResponse } from '../../api/types'
import { Alert } from '../../components/Alert'
import { Modal } from '../../components/Modal'
import { Pagination } from '../../components/Pagination'
import { SearchSelect, type SearchSelectOption } from '../../components/SearchSelect'
import { StatusBadge } from '../../components/StatusBadge'
import { TimesheetEntryDetails } from '../../components/TimesheetEntryDetails'
import { shiftIsoDate, todayIso } from '../../utils/format'

// One row of the "log time" grid below — a client-side-only shape, not sent
// as-is: handleSubmit() turns every non-empty row into a
// SubmitTimesheetRequest. clientId narrows the Project picker (see
// projectOptionsFor()) but isn't itself submitted — TimesheetEntry has no
// direct client reference, only via project -> client (see
// Project.client's own comment on the backend).
interface EntryRow {
  key: string
  clientId: string
  projectId: string
  subTaskId: string
  workDate: string
  hours: string
  description: string
}

let rowKeySeq = 0
function newRow(workDate: string): EntryRow {
  rowKeySeq += 1
  return { key: `row-${rowKeySeq}`, clientId: '', projectId: '', subTaskId: '', workDate, hours: '', description: '' }
}

// A still-empty trailing row — same check handleSubmit() uses to skip it
// rather than forcing it to be removed, reused by the "Copy last day/week"
// handlers below to decide whether to replace the single default blank row
// instead of appending after it.
function rowIsBlank(row: EntryRow): boolean {
  return !row.projectId && !row.hours && !row.description
}

// One copied-forward row from a past TimesheetResponse — workDate is
// whatever the caller resolves it to (today for "copy last day", the
// corresponding day this week for "copy last week"), everything else
// (client/project/sub-task/hours/description) carried over unchanged so the
// employee only has to review, not re-enter, before submitting.
function copiedRow(entry: TimesheetResponse, workDate: string): EntryRow {
  rowKeySeq += 1
  return {
    key: `row-${rowKeySeq}`,
    clientId: entry.project.clientId ? String(entry.project.clientId) : '',
    projectId: String(entry.project.id),
    subTaskId: entry.subTask ? String(entry.subTask.id) : '',
    workDate,
    hours: String(entry.hours),
    description: entry.description ?? '',
  }
}

export function EssTimesheetPage() {
  const [clients, setClients] = useState<ClientResponse[]>([])
  const [projects, setProjects] = useState<ProjectResponse[]>([])
  const [catalogError, setCatalogError] = useState<string | null>(null)

  // Sub-tasks are project-scoped, so they're fetched lazily per project the
  // moment a row picks one, rather than all up front — cached here so
  // switching back to an already-seen project on another row is instant.
  const [subTasksByProject, setSubTasksByProject] = useState<Record<number, SubTaskResponse[]>>({})
  const [loadingSubTasksFor, setLoadingSubTasksFor] = useState<Set<number>>(new Set())

  const [rows, setRows] = useState<EntryRow[]>(() => [newRow(todayIso())])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [copying, setCopying] = useState(false)

  const [page, setPage] = useState(0)
  const [history, setHistory] = useState<Page<TimesheetResponse> | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  const [selectedEntry, setSelectedEntry] = useState<TimesheetResponse | null>(null)

  const loadHistory = useCallback((pageToLoad: number) => {
    myTimesheetHistory(pageToLoad)
      .then((data) => {
        setHistory(data)
        setPage(pageToLoad)
      })
      .catch((err) => setHistoryError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    Promise.all([activeClientsEss(true), activeProjectsEss(true)])
      .then(([loadedClients, loadedProjects]) => {
        setClients(loadedClients)
        setProjects(loadedProjects)
      })
      .catch((err) => setCatalogError(getErrorMessage(err)))
    loadHistory(0)
  }, [loadHistory])

  function ensureSubTasksLoaded(projectId: number) {
    if (subTasksByProject[projectId] || loadingSubTasksFor.has(projectId)) return
    setLoadingSubTasksFor((prev) => new Set(prev).add(projectId))
    activeSubTasksEss(projectId, true)
      .then((subTasks) => {
        setSubTasksByProject((prev) => ({ ...prev, [projectId]: subTasks }))
      })
      .catch((err) => setCatalogError(getErrorMessage(err)))
      .finally(() => {
        setLoadingSubTasksFor((prev) => {
          const next = new Set(prev)
          next.delete(projectId)
          return next
        })
      })
  }

  function updateRow(key: string, patch: Partial<EntryRow>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  function handleClientChange(key: string, clientId: string) {
    // Narrowing (or clearing) the client invalidates a previously chosen
    // project/sub-task from a different client.
    updateRow(key, { clientId, projectId: '', subTaskId: '' })
  }

  function handleProjectChange(key: string, projectId: string) {
    updateRow(key, { projectId, subTaskId: '' })
    if (projectId) ensureSubTasksLoaded(Number(projectId))
  }

  function addRow() {
    setRows((prev) => [...prev, newRow(todayIso())])
  }

  function removeRow(key: string) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev))
  }

  const clientOptions: SearchSelectOption[] = clients.map((c) => ({ value: String(c.id), label: `${c.code} — ${c.name}` }))

  function projectOptionsFor(row: EntryRow): SearchSelectOption[] {
    const scoped = row.clientId ? projects.filter((p) => p.clientId === Number(row.clientId)) : projects
    return scoped.map((p) => ({ value: String(p.id), label: `${p.code} — ${p.name}` }))
  }

  function subTaskOptionsFor(row: EntryRow): SearchSelectOption[] {
    if (!row.projectId) return []
    const subTasks = subTasksByProject[Number(row.projectId)] ?? []
    return subTasks.map((s) => ({ value: String(s.id), label: s.name }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    const entries: SubmitTimesheetRequest[] = []
    for (const row of rows) {
      if (rowIsBlank(row)) continue // skip a still-empty trailing row rather than forcing it to be removed
      if (!row.projectId) {
        setError('Every row needs a project.')
        return
      }
      if (!row.workDate) {
        setError('Every row needs a date.')
        return
      }
      const hoursNum = Number(row.hours)
      if (!row.hours || Number.isNaN(hoursNum) || hoursNum <= 0) {
        setError('Every row needs a valid number of hours.')
        return
      }
      entries.push({
        projectId: Number(row.projectId),
        subTaskId: row.subTaskId ? Number(row.subTaskId) : undefined,
        workDate: row.workDate,
        hours: hoursNum,
        description: row.description || undefined,
      })
    }
    if (entries.length === 0) {
      setError('Add at least one entry before submitting.')
      return
    }

    setSubmitting(true)
    try {
      await submitTimesheetBatch(entries)
      setSuccess(`${entries.length} timesheet ${entries.length === 1 ? 'entry' : 'entries'} submitted.`)
      setRows([newRow(todayIso())])
      loadHistory(0)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  // Pulls entries for [from, to] and pre-fills new rows from them, shifted
  // to targetWorkDate(entry) -- "copy last day" passes a constant (today);
  // "copy last week" shifts each entry's own workDate forward by 7 days so
  // the whole week's pattern lands on the matching day this week rather
  // than everything collapsing onto one date. Replaces the grid instead of
  // appending when it's still just the single untouched default row (see
  // rowIsBlank()), so copying onto a fresh page doesn't leave an orphaned
  // empty row above the copied ones.
  async function copyEntries(from: string, to: string, targetWorkDate: (entry: TimesheetResponse) => string, emptyMessage: string) {
    setError(null)
    setSuccess(null)
    setCopying(true)
    try {
      const entries = await myTimesheetEntriesInRange(from, to)
      if (entries.length === 0) {
        setError(emptyMessage)
        return
      }
      const newRows = entries.map((entry) => copiedRow(entry, targetWorkDate(entry)))
      setRows((prev) => (prev.length === 1 && rowIsBlank(prev[0]) ? newRows : [...prev, ...newRows]))
      // Dedupe project ids first -- ensureSubTasksLoaded()'s own in-flight/
      // already-loaded guard reads from state that only updates on the next
      // render, so calling it once per entry in a tight loop (common for
      // "copy last week", where the same project is often logged on
      // several days) would fire one redundant GET /subtasks per repeat
      // before that guard has a chance to catch up.
      const projectIds = new Set(entries.map((entry) => entry.project.id))
      for (const projectId of projectIds) {
        ensureSubTasksLoaded(projectId)
      }
      setSuccess(`Copied ${newRows.length} ${newRows.length === 1 ? 'entry' : 'entries'} — review before submitting.`)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setCopying(false)
    }
  }

  function handleCopyLastDay() {
    const yesterday = shiftIsoDate(todayIso(), -1)
    copyEntries(yesterday, yesterday, () => todayIso(), 'No timesheet entries found for yesterday to copy.')
  }

  function handleCopyLastWeek() {
    const from = shiftIsoDate(todayIso(), -7)
    const to = shiftIsoDate(todayIso(), -1)
    copyEntries(from, to, (entry) => shiftIsoDate(entry.workDate, 7), 'No timesheet entries found for last week to copy.')
  }

  async function handleWithdraw(id: number) {
    if (!window.confirm('Withdraw this timesheet entry?')) return
    setError(null)
    setBusyId(id)
    try {
      await withdrawTimesheet(id)
      loadHistory(page)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Timesheet</h1>
        <p>Log hours against a client, project and sub-task. Add as many rows as you need — any mix of days, clients and projects — and submit them all with one click. Use "Copy last day"/"Copy last week" to pre-fill rows from your own recent entries instead of re-typing them.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}
      {catalogError && <Alert kind="error">Could not load clients/projects: {catalogError}</Alert>}

      <div className="card">
        <h2>Log time</h2>
        <form onSubmit={handleSubmit}>
          <div className="table-wrap">
            <table className="data-table entry-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Project</th>
                  <th>Sub-task</th>
                  <th>Date</th>
                  <th>Hours</th>
                  <th>Description</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key}>
                    <td className="entry-cell">
                      <SearchSelect
                        options={clientOptions}
                        value={row.clientId}
                        onChange={(v) => handleClientChange(row.key, v)}
                        placeholder="Any client…"
                        emptyMessage="No active clients"
                      />
                    </td>
                    <td className="entry-cell">
                      <SearchSelect
                        options={projectOptionsFor(row)}
                        value={row.projectId}
                        onChange={(v) => handleProjectChange(row.key, v)}
                        placeholder="Search projects…"
                        emptyMessage="No open projects"
                      />
                    </td>
                    <td className="entry-cell">
                      <SearchSelect
                        options={subTaskOptionsFor(row)}
                        value={row.subTaskId}
                        onChange={(v) => updateRow(row.key, { subTaskId: v })}
                        placeholder={row.projectId ? 'Optional…' : 'Pick a project first'}
                        disabled={!row.projectId}
                        loading={row.projectId ? loadingSubTasksFor.has(Number(row.projectId)) : false}
                        emptyMessage="No sub-tasks for this project"
                      />
                    </td>
                    <td>
                      <input
                        type="date"
                        className="entry-row-input"
                        value={row.workDate}
                        onChange={(e) => updateRow(row.key, { workDate: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        className="entry-row-input entry-row-input-hours"
                        min="0.1"
                        step="0.1"
                        max="999.9"
                        value={row.hours}
                        onChange={(e) => updateRow(row.key, { hours: e.target.value })}
                      />
                    </td>
                    <td className="entry-cell">
                      <input
                        type="text"
                        className="entry-row-input"
                        maxLength={500}
                        value={row.description}
                        onChange={(e) => updateRow(row.key, { description: e.target.value })}
                      />
                    </td>
                    <td className="row-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={rows.length === 1}
                        onClick={() => removeRow(row.key)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={addRow}>
              + Add row
            </button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={copying} onClick={handleCopyLastDay}>
              {copying ? 'Copying…' : 'Copy last day'}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={copying} onClick={handleCopyLastWeek}>
              {copying ? 'Copying…' : 'Copy last week'}
            </button>
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit all'}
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
                <th>Date</th>
                <th>Project</th>
                <th>Sub-task</th>
                <th>Hours</th>
                <th>Description</th>
                <th>Status</th>
                <th>Decided by</th>
                <th>Note</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {history?.content.map((t) => (
                <tr key={t.id}>
                  <td>{t.workDate}</td>
                  <td>
                    {t.project.code} — {t.project.name}
                  </td>
                  <td>{t.subTask?.name ?? '—'}</td>
                  <td>{t.hours}</td>
                  <td>{t.description ?? '—'}</td>
                  <td>
                    <StatusBadge status={t.status} />
                  </td>
                  <td>{t.decidedBy?.name ?? '—'}</td>
                  <td>{t.decisionNote ?? '—'}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedEntry(t)}>
                      View
                    </button>
                    {t.status === 'PENDING' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ marginLeft: 6 }}
                        disabled={busyId === t.id}
                        onClick={() => handleWithdraw(t.id)}
                      >
                        {busyId === t.id ? 'Withdrawing…' : 'Withdraw'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {history && history.content.length === 0 && <div className="empty-state">No timesheet entries yet.</div>}
        </div>
        {history && (
          <Pagination page={page} totalPages={history.totalPages} totalElements={history.totalElements} onChange={loadHistory} />
        )}
      </div>

      <Modal open={selectedEntry !== null} onClose={() => setSelectedEntry(null)} title="Timesheet entry details">
        {selectedEntry && <TimesheetEntryDetails entry={selectedEntry} />}
      </Modal>
    </div>
  )
}

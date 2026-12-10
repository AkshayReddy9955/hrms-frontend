import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  assignEmployeeToClient,
  createClient,
  createProject,
  createSubTask,
  listClientAssignments,
  listClientsAdmin,
  listProjectsAdmin,
  listSubTasksAdmin,
  unassignEmployeeFromClient,
  updateClient,
  updateProject,
  updateSubTask,
} from '../../api/timesheet'
import { getErrorMessage } from '../../api/client'
import { searchEmployeeOptions } from '../../api/employees'
import type { ClientAssignmentResponse, ClientResponse, ProjectResponse, SubTaskResponse } from '../../api/types'
import { Alert } from '../../components/Alert'
import { SearchSelect, type SearchSelectOption } from '../../components/SearchSelect'

type TabKey = 'clients' | 'projects' | 'subtasks' | 'assignments'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'clients', label: 'Clients' },
  { key: 'projects', label: 'Projects' },
  { key: 'subtasks', label: 'Sub-tasks' },
  { key: 'assignments', label: 'Client Assignments' },
]

/**
 * One place for the whole Client -> Project -> Sub-task timesheet catalog
 * (see Client's own class doc on the backend for that hierarchy), plus who
 * is allowed to log time against a restricted client — previously three
 * separate nav links/pages (AdminClientsPage/AdminProjectsPage/
 * AdminSubTasksPage) and no employee-to-client assignment page at all.
 * Each tab below is the same form+table content those pages had; nothing
 * about the create/edit/list behavior itself changed, only where it lives.
 */
export function AdminTimesheetCatalogPage() {
  const [tab, setTab] = useState<TabKey>('clients')

  return (
    <div>
      <div className="page-header">
        <h1>Timesheet Catalog</h1>
        <p>
          Clients, projects and sub-tasks employees can log timesheet hours against, and which employees may access
          a client whose access has been restricted.
        </p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={tab === t.key ? 'btn' : 'btn btn-secondary'}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'clients' && <ClientsTab />}
      {tab === 'projects' && <ProjectsTab />}
      {tab === 'subtasks' && <SubTasksTab />}
      {tab === 'assignments' && <ClientAssignmentsTab />}
    </div>
  )
}

const CLIENT_EMPTY_FORM = { code: '', name: '', description: '', active: true }

function ClientsTab() {
  const [clients, setClients] = useState<ClientResponse[]>([])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(CLIENT_EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)

  function load() {
    listClientsAdmin()
      .then(setClients)
      .catch((err) => setError(getErrorMessage(err)))
  }

  useEffect(load, [])

  function startEdit(c: ClientResponse) {
    setEditingId(c.id)
    setForm({ code: c.code, name: c.name, description: c.description ?? '', active: c.active })
  }

  function resetForm() {
    setEditingId(null)
    setForm(CLIENT_EMPTY_FORM)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!form.code.trim() || !form.name.trim()) {
      setError('Please enter a client code and name.')
      return
    }
    setSubmitting(true)
    try {
      if (editingId !== null) {
        await updateClient(editingId, {
          code: form.code.trim(),
          name: form.name.trim(),
          description: form.description || null,
          active: form.active,
        })
        setSuccess('Client updated.')
      } else {
        await createClient({ code: form.code.trim(), name: form.name.trim(), description: form.description || undefined })
        setSuccess('Client created.')
      }
      resetForm()
      load()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>{editingId !== null ? 'Edit client' : 'New client'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="clientCode">Code</label>
              <input id="clientCode" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} required />
            </div>
            <div className="form-field">
              <label htmlFor="clientName">Name</label>
              <input id="clientName" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
            </div>
          </div>
          <div className="form-field" style={{ marginTop: 12 }}>
            <label htmlFor="clientDescription">Description</label>
            <textarea
              id="clientDescription"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          {editingId !== null && (
            <div className="form-actions">
              <label>
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                />{' '}
                Active
              </label>
            </div>
          )}
          <div className="form-actions">
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Saving…' : editingId !== null ? 'Save changes' : 'Create client'}
            </button>
            {editingId !== null && (
              <button type="button" className="btn btn-secondary" onClick={resetForm}>
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h2>All clients</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Description</th>
                <th>Active</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.id}>
                  <td>{c.code}</td>
                  <td>{c.name}</td>
                  <td>{c.description ?? '—'}</td>
                  <td>{c.active ? 'Yes' : 'No'}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(c)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {clients.length === 0 && <div className="empty-state">No clients configured yet.</div>}
        </div>
      </div>
    </div>
  )
}

const PROJECT_EMPTY_FORM = { code: '', name: '', description: '', clientId: '', active: true }

function ProjectsTab() {
  const [projects, setProjects] = useState<ProjectResponse[]>([])
  const [clients, setClients] = useState<ClientResponse[]>([])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(PROJECT_EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)

  function load() {
    listProjectsAdmin()
      .then(setProjects)
      .catch((err) => setError(getErrorMessage(err)))
    listClientsAdmin()
      .then(setClients)
      .catch((err) => setError(getErrorMessage(err)))
  }

  useEffect(load, [])

  const clientOptions: SearchSelectOption[] = clients.map((c) => ({ value: String(c.id), label: `${c.code} — ${c.name}` }))

  function startEdit(p: ProjectResponse) {
    setEditingId(p.id)
    setForm({
      code: p.code,
      name: p.name,
      description: p.description ?? '',
      clientId: p.clientId != null ? String(p.clientId) : '',
      active: p.active,
    })
  }

  function resetForm() {
    setEditingId(null)
    setForm(PROJECT_EMPTY_FORM)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!form.code.trim() || !form.name.trim()) {
      setError('Please enter a project code and name.')
      return
    }
    setSubmitting(true)
    try {
      const clientId = form.clientId ? Number(form.clientId) : null
      if (editingId !== null) {
        await updateProject(editingId, {
          code: form.code.trim(),
          name: form.name.trim(),
          description: form.description || null,
          clientId,
          active: form.active,
        })
        setSuccess('Project updated.')
      } else {
        await createProject({
          code: form.code.trim(),
          name: form.name.trim(),
          description: form.description || undefined,
          clientId,
        })
        setSuccess('Project created.')
      }
      resetForm()
      load()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>{editingId !== null ? 'Edit project' : 'New project'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="projectCode">Code</label>
              <input id="projectCode" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} required />
            </div>
            <div className="form-field">
              <label htmlFor="projectName">Name</label>
              <input id="projectName" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="form-field">
              <label htmlFor="projectClient">Client</label>
              <SearchSelect
                id="projectClient"
                options={clientOptions}
                value={form.clientId}
                onChange={(v) => setForm((f) => ({ ...f, clientId: v }))}
                placeholder="No client…"
                emptyMessage="No active clients"
              />
            </div>
          </div>
          <div className="form-field" style={{ marginTop: 12 }}>
            <label htmlFor="projectDescription">Description</label>
            <textarea
              id="projectDescription"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          {editingId !== null && (
            <div className="form-actions">
              <label>
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                />{' '}
                Active
              </label>
            </div>
          )}
          <div className="form-actions">
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Saving…' : editingId !== null ? 'Save changes' : 'Create project'}
            </button>
            {editingId !== null && (
              <button type="button" className="btn btn-secondary" onClick={resetForm}>
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h2>All projects</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Client</th>
                <th>Description</th>
                <th>Active</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr key={p.id}>
                  <td>{p.code}</td>
                  <td>{p.name}</td>
                  <td>{p.clientName ?? '—'}</td>
                  <td>{p.description ?? '—'}</td>
                  <td>{p.active ? 'Yes' : 'No'}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(p)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {projects.length === 0 && <div className="empty-state">No projects configured yet.</div>}
        </div>
      </div>
    </div>
  )
}

const SUBTASK_EMPTY_FORM = { name: '', description: '', active: true }

/**
 * Bottom of the Client -> Project -> Sub-task hierarchy — unlike
 * ClientsTab/ProjectsTab, a sub-task always belongs to exactly one project
 * (see SubTask.project's own comment on the backend), so this tab is scoped
 * to a chosen project rather than listing every sub-task in the company at
 * once.
 */
function SubTasksTab() {
  const [projects, setProjects] = useState<ProjectResponse[]>([])
  const [projectId, setProjectId] = useState('')
  const [subTasks, setSubTasks] = useState<SubTaskResponse[]>([])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(SUBTASK_EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    listProjectsAdmin()
      .then(setProjects)
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  function loadSubTasks(forProjectId: string) {
    if (!forProjectId) {
      setSubTasks([])
      return
    }
    listSubTasksAdmin(Number(forProjectId))
      .then(setSubTasks)
      .catch((err) => setError(getErrorMessage(err)))
  }

  useEffect(() => {
    loadSubTasks(projectId)
    setEditingId(null)
    setForm(SUBTASK_EMPTY_FORM)
  }, [projectId])

  const projectOptions: SearchSelectOption[] = projects.map((p) => ({ value: String(p.id), label: `${p.code} — ${p.name}` }))

  function startEdit(s: SubTaskResponse) {
    setEditingId(s.id)
    setForm({ name: s.name, description: s.description ?? '', active: s.active })
  }

  function resetForm() {
    setEditingId(null)
    setForm(SUBTASK_EMPTY_FORM)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!projectId) {
      setError('Please choose a project first.')
      return
    }
    if (!form.name.trim()) {
      setError('Please enter a sub-task name.')
      return
    }
    setSubmitting(true)
    try {
      if (editingId !== null) {
        await updateSubTask(editingId, {
          name: form.name.trim(),
          description: form.description || null,
          active: form.active,
        })
        setSuccess('Sub-task updated.')
      } else {
        await createSubTask(Number(projectId), { name: form.name.trim(), description: form.description || undefined })
        setSuccess('Sub-task created.')
      }
      resetForm()
      loadSubTasks(projectId)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <div className="form-field" style={{ maxWidth: 360 }}>
          <label htmlFor="subTaskProject">Project</label>
          <SearchSelect
            id="subTaskProject"
            options={projectOptions}
            value={projectId}
            onChange={setProjectId}
            placeholder="Search projects…"
            emptyMessage="No projects"
          />
        </div>
      </div>

      {projectId && (
        <>
          <div className="card">
            <h2>{editingId !== null ? 'Edit sub-task' : 'New sub-task'}</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="subTaskName">Name</label>
                  <input id="subTaskName" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
                </div>
              </div>
              <div className="form-field" style={{ marginTop: 12 }}>
                <label htmlFor="subTaskDescription">Description</label>
                <textarea
                  id="subTaskDescription"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
              {editingId !== null && (
                <div className="form-actions">
                  <label>
                    <input
                      type="checkbox"
                      checked={form.active}
                      onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                    />{' '}
                    Active
                  </label>
                </div>
              )}
              <div className="form-actions">
                <button type="submit" className="btn" disabled={submitting}>
                  {submitting ? 'Saving…' : editingId !== null ? 'Save changes' : 'Create sub-task'}
                </button>
                {editingId !== null && (
                  <button type="button" className="btn btn-secondary" onClick={resetForm}>
                    Cancel edit
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="card">
            <h2>Sub-tasks for this project</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Active</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {subTasks.map((s) => (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td>{s.description ?? '—'}</td>
                      <td>{s.active ? 'Yes' : 'No'}</td>
                      <td>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(s)}>
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {subTasks.length === 0 && <div className="empty-state">No sub-tasks configured for this project yet.</div>}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/**
 * Restricts a client to a specific set of employees — see
 * ClientAssignment's own class doc on the backend and
 * TimesheetService.employeeCanAccessClient()'s doc comment for the
 * "unrestricted until someone is explicitly assigned" rule this drives.
 * Mirrors AdminShiftAssignmentsPage's assign/lookup UX shape.
 */
function ClientAssignmentsTab() {
  const [clients, setClients] = useState<ClientResponse[]>([])
  const [clientId, setClientId] = useState('')
  const [assignments, setAssignments] = useState<ClientAssignmentResponse[]>([])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [employeesError, setEmployeesError] = useState<string | null>(null)

  const [assignEmployeeId, setAssignEmployeeId] = useState('')
  const [assigning, setAssigning] = useState(false)

  useEffect(() => {
    listClientsAdmin()
      .then(setClients)
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  const clientOptions: SearchSelectOption[] = clients.map((c) => ({ value: String(c.id), label: `${c.code} — ${c.name}` }))

  function loadAssignments(forClientId: string) {
    if (!forClientId) {
      setAssignments([])
      return
    }
    listClientAssignments(Number(forClientId))
      .then(setAssignments)
      .catch((err) => setError(getErrorMessage(err)))
  }

  useEffect(() => {
    loadAssignments(clientId)
    setAssignEmployeeId('')
  }, [clientId])

  // Server-side typeahead (see SearchSelect's loadOptions doc comment) —
  // no seed needed: assignEmployeeId only ever gets set by picking an
  // option out of this dropdown, same as AdminShiftAssignmentsPage's
  // equivalent picker.
  const loadEmployeeOptions = useCallback((query: string) => {
    return searchEmployeeOptions(query)
      .then((opts) => {
        setEmployeesError(null)
        return opts.map((e) => ({
          value: String(e.id),
          label: `${e.name} (${e.employeeCode})`,
          sublabel: e.department ?? undefined,
        }))
      })
      .catch((err) => {
        setEmployeesError(getErrorMessage(err))
        return []
      })
  }, [])

  async function handleAssign(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!clientId || !assignEmployeeId) {
      setError('Please choose a client and an employee.')
      return
    }
    setAssigning(true)
    try {
      await assignEmployeeToClient(Number(clientId), Number(assignEmployeeId))
      setSuccess('Employee assigned.')
      setAssignEmployeeId('')
      loadAssignments(clientId)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setAssigning(false)
    }
  }

  async function handleUnassign(employeeId: number) {
    setError(null)
    setSuccess(null)
    try {
      await unassignEmployeeFromClient(Number(clientId), employeeId)
      setSuccess('Employee unassigned.')
      loadAssignments(clientId)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <div>
      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}
      {employeesError && <Alert kind="error">Could not search employees: {employeesError}</Alert>}

      <div className="card">
        <h2>Restrict a client to specific employees</h2>
        <p className="hint">
          A client with no employees assigned here stays open to everyone, exactly as today. Once you assign at
          least one employee to a client, only assigned employees can see or log time against that client&apos;s
          projects and sub-tasks — everyone else&apos;s timesheet picker stops offering it.
        </p>
        <div className="form-field" style={{ maxWidth: 360 }}>
          <label htmlFor="assignmentClient">Client</label>
          <SearchSelect
            id="assignmentClient"
            options={clientOptions}
            value={clientId}
            onChange={setClientId}
            placeholder="Search clients…"
            emptyMessage="No clients"
          />
        </div>
      </div>

      {clientId && (
        <>
          <div className="card">
            <h2>Assign an employee</h2>
            <form onSubmit={handleAssign} className="form-grid">
              <div className="form-field">
                <label htmlFor="assignEmployeeId">Employee</label>
                <SearchSelect
                  id="assignEmployeeId"
                  options={[]}
                  loadOptions={loadEmployeeOptions}
                  value={assignEmployeeId}
                  onChange={setAssignEmployeeId}
                  placeholder="Search by name or code…"
                />
              </div>
              <div className="form-field" style={{ justifyContent: 'flex-end' }}>
                <button type="submit" className="btn" disabled={assigning}>
                  {assigning ? 'Assigning…' : 'Assign'}
                </button>
              </div>
            </form>
          </div>

          <div className="card">
            <h2>Assigned employees</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Code</th>
                    <th>Assigned</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.map((a) => (
                    <tr key={a.id}>
                      <td>{a.employee.name}</td>
                      <td>{a.employee.employeeCode}</td>
                      <td>{a.assignedAt.slice(0, 10)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleUnassign(a.employee.id)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {assignments.length === 0 && (
                <div className="empty-state">No employees assigned — this client is open to everyone.</div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

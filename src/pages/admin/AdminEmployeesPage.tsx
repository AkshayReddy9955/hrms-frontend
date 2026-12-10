import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  changeEmployeeManager,
  createEmployee,
  getEmployee,
  resetEmployeePassword,
  searchEmployeeOptions,
  searchEmployeesAdmin,
  updateEmployeeRoles,
  updateEmployeeTeamLead,
} from '../../api/employees'
import type { EmployeeOption } from '../../api/employees'
import { assetsAllocatedToEmployee } from '../../api/assets'
import { listCostCenters } from '../../api/costCenters'
import { initiateExit, listExitsForEmployee } from '../../api/exits'
import { listJobGrades } from '../../api/jobGrades'
import { listLocations } from '../../api/locations'
import { listDepartments, listDesignations } from '../../api/org'
import { listRoles } from '../../api/roles'
import { listTeams } from '../../api/teams'
import { getErrorMessage } from '../../api/client'
import type { CostCenterOption } from '../../api/costCenters'
import type { ExitRequestResponse } from '../../api/exits'
import type { JobGradeOption } from '../../api/jobGrades'
import type { LocationOption } from '../../api/locations'
import type { TeamOption } from '../../api/teams'
import type {
  AssetAllocationResponse,
  DepartmentResponse,
  DesignationResponse,
  EmployeeResponse,
  Page,
  RoleResponse,
} from '../../api/types'
import { Alert } from '../../components/Alert'
import { EmployeeChangeHistory } from '../../components/EmployeeChangeHistory'
import { Modal } from '../../components/Modal'
import { Pagination } from '../../components/Pagination'
import { SearchSelect, type SearchSelectOption } from '../../components/SearchSelect'
import { StatusBadge } from '../../components/StatusBadge'
import { todayIso } from '../../utils/format'

function toEmployeeOption(e: EmployeeOption): SearchSelectOption {
  return {
    value: String(e.id),
    label: e.name,
    sublabel: `${e.employeeCode}${e.department ? ' · ' + e.department : ''}`,
  }
}

/**
 * Two admin actions on one employee at a time: who their manager is, and
 * which roles they hold. Both reuse mechanisms the rest of the app already
 * has — role assignment via the existing role system (see
 * AdminRoleController), manager mapping via the formal, dated
 * changeAssignment()/MANAGER_CHANGE action (see
 * EmployeeService.changeAssignment()'s "every field is a full replacement"
 * contract) — rather than adding a separate standalone flag or a plain
 * instant edit with no audit trail.
 */
export function AdminEmployeesPage() {
  const [employeesError, setEmployeesError] = useState<string | null>(null)

  const [departments, setDepartments] = useState<DepartmentResponse[]>([])
  const [designations, setDesignations] = useState<DesignationResponse[]>([])
  const [locations, setLocations] = useState<LocationOption[]>([])
  const [jobGrades, setJobGrades] = useState<JobGradeOption[]>([])
  const [teams, setTeams] = useState<TeamOption[]>([])
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([])
  const [refDataError, setRefDataError] = useState<string | null>(null)

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [createEmployeeCode, setCreateEmployeeCode] = useState('')
  const [createName, setCreateName] = useState('')
  const [createEmail, setCreateEmail] = useState('')
  const [createInitialPassword, setCreateInitialPassword] = useState('')
  // Everything below is optional at creation -- see the "Organizational
  // details" toggle in the form itself. Phone/address/gender/marital
  // status/bank details used to live here too, but an admin filling those
  // in at hire time was always just a guess the new hire had to overwrite
  // anyway; now that EssProfilePage lets an employee fill those in
  // themselves after their first login, there's no reason for the admin
  // form to collect them at all.
  const [showOrgDetails, setShowOrgDetails] = useState(false)
  const [createDateOfBirth, setCreateDateOfBirth] = useState('')
  const [createDateOfJoining, setCreateDateOfJoining] = useState(todayIso())
  const [createDepartmentId, setCreateDepartmentId] = useState('')
  const [createDesignationId, setCreateDesignationId] = useState('')
  const [createManagerId, setCreateManagerId] = useState('')
  const [createEmploymentType, setCreateEmploymentType] = useState('')
  const [createLocationId, setCreateLocationId] = useState('')
  const [createJobGradeId, setCreateJobGradeId] = useState('')
  const [createTeamId, setCreateTeamId] = useState('')
  const [createCostCenterId, setCreateCostCenterId] = useState('')
  const [createTeamLeadId, setCreateTeamLeadId] = useState('')
  const [createSubmitting, setCreateSubmitting] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [createSuccess, setCreateSuccess] = useState<string | null>(null)

  const [selectedId, setSelectedId] = useState('')
  const [employee, setEmployee] = useState<EmployeeResponse | null>(null)
  const [detailError, setDetailError] = useState<string | null>(null)

  const [roles, setRoles] = useState<RoleResponse[]>([])
  const [rolesListError, setRolesListError] = useState<string | null>(null)
  const [selectedRoles, setSelectedRoles] = useState<Set<string>>(new Set())
  const [rolesSubmitting, setRolesSubmitting] = useState(false)
  const [rolesError, setRolesError] = useState<string | null>(null)
  const [rolesSuccess, setRolesSuccess] = useState<string | null>(null)

  const [newManagerId, setNewManagerId] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState(todayIso())
  const [reason, setReason] = useState('')
  const [managerSubmitting, setManagerSubmitting] = useState(false)
  const [managerError, setManagerError] = useState<string | null>(null)
  const [managerSuccess, setManagerSuccess] = useState<string | null>(null)

  const [newTeamLeadId, setNewTeamLeadId] = useState('')
  const [teamLeadSubmitting, setTeamLeadSubmitting] = useState(false)
  const [teamLeadError, setTeamLeadError] = useState<string | null>(null)
  const [teamLeadSuccess, setTeamLeadSuccess] = useState<string | null>(null)

  const [resetPasswordValue, setResetPasswordValue] = useState('')
  const [confirmResetPasswordValue, setConfirmResetPasswordValue] = useState('')
  const [resetPasswordSubmitting, setResetPasswordSubmitting] = useState(false)
  const [resetPasswordError, setResetPasswordError] = useState<string | null>(null)
  const [resetPasswordSuccess, setResetPasswordSuccess] = useState<string | null>(null)

  useEffect(() => {
    listRoles()
      .then(setRoles)
      .catch((err) => setRolesListError(getErrorMessage(err)))
    Promise.all([listDepartments(), listDesignations(), listLocations(), listJobGrades(), listTeams(), listCostCenters()])
      .then(([deps, desigs, locs, grades, teamList, centers]) => {
        setDepartments(deps)
        setDesignations(desigs)
        setLocations(locs)
        setJobGrades(grades)
        setTeams(teamList)
        setCostCenters(centers)
      })
      .catch((err) => setRefDataError(getErrorMessage(err)))
  }, [])

  // --- Employee directory: server-side search by name/employee ID/
  // department/designation, plus a paginated results table whose "View"
  // button (see the table below) is the only way in to the employee-detail
  // Modal -- selectedId is set from there, never from a standalone picker.
  const [searchName, setSearchName] = useState('')
  const [searchEmployeeCode, setSearchEmployeeCode] = useState('')
  const [searchDepartmentId, setSearchDepartmentId] = useState('')
  const [searchDesignationId, setSearchDesignationId] = useState('')
  const [searchResults, setSearchResults] = useState<Page<EmployeeResponse> | null>(null)
  const [searchPage, setSearchPage] = useState(0)
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  const runSearch = useCallback(
    (page: number) => {
      setSearchLoading(true)
      setSearchError(null)
      searchEmployeesAdmin({
        name: searchName.trim() || undefined,
        employeeCode: searchEmployeeCode.trim() || undefined,
        departmentId: searchDepartmentId ? Number(searchDepartmentId) : undefined,
        designationId: searchDesignationId ? Number(searchDesignationId) : undefined,
        page,
      })
        .then((data) => {
          setSearchResults(data)
          setSearchPage(page)
        })
        .catch((err) => setSearchError(getErrorMessage(err)))
        .finally(() => setSearchLoading(false))
    },
    [searchName, searchEmployeeCode, searchDepartmentId, searchDesignationId],
  )

  // Populates the directory with the full (unfiltered) roster on first
  // load, the same way AdminTimesheetCatalogPage's "All projects" tab does --
  // an admin can immediately see and page through everyone, then narrow
  // with the filters above rather than starting from an empty table.
  useEffect(() => {
    runSearch(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault()
    runSearch(0)
  }

  function clearSearchFilters() {
    setSearchName('')
    setSearchEmployeeCode('')
    setSearchDepartmentId('')
    setSearchDesignationId('')
  }

  // --- Assets currently held by the selected employee ---
  const [heldAssets, setHeldAssets] = useState<Page<AssetAllocationResponse> | null>(null)
  const [heldAssetsPage, setHeldAssetsPage] = useState(0)
  const [heldAssetsError, setHeldAssetsError] = useState<string | null>(null)

  const loadHeldAssets = useCallback((employeeId: number, page: number) => {
    assetsAllocatedToEmployee(employeeId, page)
      .then((data) => {
        setHeldAssets(data)
        setHeldAssetsPage(page)
      })
      .catch((err) => setHeldAssetsError(getErrorMessage(err)))
  }, [])

  // --- Exit workflow for the selected employee (initiate only -- see the
  // Exit card's own hint text for what's deliberately out of scope here) ---
  const [exitRequests, setExitRequests] = useState<ExitRequestResponse[]>([])
  const [exitsError, setExitsError] = useState<string | null>(null)
  const [showInitiateExit, setShowInitiateExit] = useState(false)
  const [exitResignationDate, setExitResignationDate] = useState('')
  const [exitLastWorkingDate, setExitLastWorkingDate] = useState('')
  const [exitReason, setExitReason] = useState('')
  const [exitWaiveNoticePeriod, setExitWaiveNoticePeriod] = useState(false)
  const [exitSubmitting, setExitSubmitting] = useState(false)
  const [exitError, setExitError] = useState<string | null>(null)
  const [exitSuccess, setExitSuccess] = useState<string | null>(null)

  const loadExits = useCallback((employeeId: number) => {
    listExitsForEmployee(employeeId)
      .then(setExitRequests)
      .catch((err) => setExitsError(getErrorMessage(err)))
  }, [])

  function loadEmployee(id: number) {
    setDetailError(null)
    setRolesError(null)
    setRolesSuccess(null)
    setManagerError(null)
    setManagerSuccess(null)
    setTeamLeadError(null)
    setTeamLeadSuccess(null)
    setResetPasswordValue('')
    setConfirmResetPasswordValue('')
    setResetPasswordError(null)
    setResetPasswordSuccess(null)
    getEmployee(id)
      .then((data) => {
        setEmployee(data)
        setSelectedRoles(new Set(data.roles))
        setNewManagerId(data.managerId ? String(data.managerId) : '')
        setEffectiveFrom(todayIso())
        setReason('')
        setNewTeamLeadId(data.teamLeadId ? String(data.teamLeadId) : '')
      })
      .catch((err) => setDetailError(getErrorMessage(err)))
  }

  useEffect(() => {
    if (selectedId) loadEmployee(Number(selectedId))
    else setEmployee(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  useEffect(() => {
    if (selectedId) {
      setHeldAssetsError(null)
      loadHeldAssets(Number(selectedId), 0)
    } else {
      setHeldAssets(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  useEffect(() => {
    if (selectedId) {
      setExitsError(null)
      setShowInitiateExit(false)
      setExitError(null)
      setExitSuccess(null)
      setExitResignationDate('')
      setExitLastWorkingDate('')
      setExitReason('')
      setExitWaiveNoticePeriod(false)
      loadExits(Number(selectedId))
    } else {
      setExitRequests([])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  // Server-side typeahead (see SearchSelect's loadOptions doc comment)
  // backing every employee picker below, instead of the old
  // listEmployeesForPicker() unconditional full-roster fetch. excludeId
  // drops the employee currently being edited from their own manager/team
  // lead picker -- you can't be your own manager -- matching what the old
  // client-side employeeOptions.filter((o) => o.value !== selectedId) did.
  const loadEmployeeOptions = useCallback((query: string, excludeId?: number) => {
    return searchEmployeeOptions(query, { excludeId })
      .then((opts) => {
        setEmployeesError(null)
        return opts.map(toEmployeeOption)
      })
      .catch((err) => {
        setEmployeesError(getErrorMessage(err))
        return []
      })
  }, [])

  // A leading "No manager" option (empty value) to clear the assignment,
  // matching changeEmployeeManager()'s null-clears contract -- prepended
  // to whatever the search returns rather than baked into the server
  // response.
  const loadManagerOptions = useCallback(
    (query: string) =>
      loadEmployeeOptions(query, selectedId ? Number(selectedId) : undefined).then((opts) => [
        { value: '', label: 'No manager' },
        ...opts,
      ]),
    [loadEmployeeOptions, selectedId],
  )

  // Same leading-option pattern as loadManagerOptions above -- team lead is
  // a separate, independent field from manager (see Employee.teamLead on
  // the backend), used specifically for leave/WFH approval routing rather
  // than the reporting-line hierarchy.
  const loadTeamLeadOptions = useCallback(
    (query: string) =>
      loadEmployeeOptions(query, selectedId ? Number(selectedId) : undefined).then((opts) => [
        { value: '', label: 'No team lead' },
        ...opts,
      ]),
    [loadEmployeeOptions, selectedId],
  )

  // Same "No manager" leading option, but with nothing excluded -- there's
  // no employee-being-edited yet to filter out during creation.
  const loadCreateManagerOptions = useCallback(
    (query: string) => loadEmployeeOptions(query).then((opts) => [{ value: '', label: 'No manager' }, ...opts]),
    [loadEmployeeOptions],
  )

  // Same pattern again for the create form's team lead picker.
  const loadCreateTeamLeadOptions = useCallback(
    (query: string) => loadEmployeeOptions(query).then((opts) => [{ value: '', label: 'No team lead' }, ...opts]),
    [loadEmployeeOptions],
  )

  // Seeds for resolving a picker's closed-state label without a server-side
  // search having run yet -- see SearchSelect's own doc comment for why
  // async mode needs this. Built from data these forms already have on
  // hand (getEmployee()'s response), never from a fresh full-roster fetch.
  const managerSeed: SearchSelectOption[] = useMemo(
    () => (employee?.managerId ? [{ value: String(employee.managerId), label: employee.managerName ?? '' }] : []),
    [employee?.managerId, employee?.managerName],
  )
  const teamLeadSeed: SearchSelectOption[] = useMemo(
    () => (employee?.teamLeadId ? [{ value: String(employee.teamLeadId), label: employee.teamLeadName ?? '' }] : []),
    [employee?.teamLeadId, employee?.teamLeadName],
  )
  function resetCreateForm() {
    setCreateEmployeeCode('')
    setCreateName('')
    setCreateEmail('')
    setCreateInitialPassword('')
    setCreateDateOfBirth('')
    setCreateDateOfJoining(todayIso())
    setCreateDepartmentId('')
    setCreateDesignationId('')
    setCreateManagerId('')
    setCreateEmploymentType('')
    setCreateLocationId('')
    setCreateJobGradeId('')
    setCreateTeamId('')
    setCreateCostCenterId('')
    setCreateTeamLeadId('')
    setShowOrgDetails(false)
  }

  async function handleCreateEmployee(e: FormEvent) {
    e.preventDefault()
    setCreateError(null)
    setCreateSuccess(null)
    if (!createEmployeeCode.trim() || !createName.trim() || !createEmail.trim() || !createInitialPassword) {
      setCreateError('Employee code, name, email, and an initial password are all required.')
      return
    }
    setCreateSubmitting(true)
    try {
      const created = await createEmployee({
        employeeCode: createEmployeeCode.trim(),
        name: createName.trim(),
        email: createEmail.trim(),
        dateOfBirth: createDateOfBirth || undefined,
        dateOfJoining: createDateOfJoining || undefined,
        departmentId: createDepartmentId ? Number(createDepartmentId) : null,
        designationId: createDesignationId ? Number(createDesignationId) : null,
        managerId: createManagerId ? Number(createManagerId) : null,
        employmentType: createEmploymentType || null,
        locationId: createLocationId ? Number(createLocationId) : null,
        jobGradeId: createJobGradeId ? Number(createJobGradeId) : null,
        teamId: createTeamId ? Number(createTeamId) : null,
        costCenterId: createCostCenterId ? Number(createCostCenterId) : null,
        teamLeadId: createTeamLeadId ? Number(createTeamLeadId) : null,
        initialPassword: createInitialPassword,
      })
      resetCreateForm()
      setShowCreateForm(false)
      setCreateSuccess(
        `${created.name} (${created.employeeCode}) created — they'll get a welcome email to set up access, and can `
          + `fill in their own contact, personal, and bank details from My Profile once they log in. You can set `
          + `their roles and manager below.`,
      )
      // Jumps straight to editing the new hire's roles/manager, the same
      // way picking them from the search box above would — see loadEmployee().
      setSelectedId(String(created.id))
    } catch (err) {
      setCreateError(getErrorMessage(err))
    } finally {
      setCreateSubmitting(false)
    }
  }

  function toggleRole(name: string) {
    setSelectedRoles((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  async function handleSaveRoles(e: FormEvent) {
    e.preventDefault()
    if (!employee) return
    setRolesError(null)
    setRolesSuccess(null)
    if (selectedRoles.size === 0) {
      setRolesError('An employee must hold at least one role.')
      return
    }
    setRolesSubmitting(true)
    try {
      const updated = await updateEmployeeRoles(employee.id, Array.from(selectedRoles))
      setEmployee(updated)
      setSelectedRoles(new Set(updated.roles))
      setRolesSuccess('Roles updated.')
    } catch (err) {
      setRolesError(getErrorMessage(err))
    } finally {
      setRolesSubmitting(false)
    }
  }

  async function handleChangeManager(e: FormEvent) {
    e.preventDefault()
    if (!employee) return
    setManagerError(null)
    setManagerSuccess(null)
    if (!effectiveFrom) {
      setManagerError('Please choose an effective date.')
      return
    }
    setManagerSubmitting(true)
    try {
      const updated = await changeEmployeeManager(employee.id, {
        managerId: newManagerId ? Number(newManagerId) : null,
        effectiveFrom,
        reason: reason.trim() || undefined,
        departmentId: employee.departmentId,
        designationId: employee.designationId,
        locationId: employee.locationId,
        jobGradeId: employee.jobGradeId,
      })
      setEmployee(updated)
      setNewManagerId(updated.managerId ? String(updated.managerId) : '')
      setReason('')
      setManagerSuccess('Manager updated.')
    } catch (err) {
      setManagerError(getErrorMessage(err))
    } finally {
      setManagerSubmitting(false)
    }
  }

  async function handleChangeTeamLead(e: FormEvent) {
    e.preventDefault()
    if (!employee) return
    setTeamLeadError(null)
    setTeamLeadSuccess(null)
    setTeamLeadSubmitting(true)
    try {
      const updated = await updateEmployeeTeamLead(employee.id, {
        teamLeadId: newTeamLeadId ? Number(newTeamLeadId) : null,
        employmentType: employee.employmentType,
        confirmationDate: employee.confirmationDate,
        teamId: employee.teamId,
        costCenterId: employee.costCenterId,
      })
      setEmployee(updated)
      setNewTeamLeadId(updated.teamLeadId ? String(updated.teamLeadId) : '')
      setTeamLeadSuccess('Team lead updated.')
    } catch (err) {
      setTeamLeadError(getErrorMessage(err))
    } finally {
      setTeamLeadSubmitting(false)
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault()
    if (!employee) return
    setResetPasswordError(null)
    setResetPasswordSuccess(null)
    if (resetPasswordValue !== confirmResetPasswordValue) {
      setResetPasswordError('Passwords do not match.')
      return
    }
    setResetPasswordSubmitting(true)
    try {
      await resetEmployeePassword(employee.id, resetPasswordValue)
      setResetPasswordValue('')
      setConfirmResetPasswordValue('')
      setResetPasswordSuccess('Password reset. Let the employee know their new password through a secure channel.')
    } catch (err) {
      setResetPasswordError(getErrorMessage(err))
    } finally {
      setResetPasswordSubmitting(false)
    }
  }

  async function handleInitiateExit(e: FormEvent) {
    e.preventDefault()
    if (!employee) return
    setExitError(null)
    setExitSuccess(null)
    if (!exitResignationDate || !exitLastWorkingDate) {
      setExitError('Resignation date and last working date are both required.')
      return
    }
    setExitSubmitting(true)
    try {
      await initiateExit({
        employeeId: employee.id,
        resignationDate: exitResignationDate,
        lastWorkingDate: exitLastWorkingDate,
        reason: exitReason.trim() || undefined,
        waiveNoticePeriod: exitWaiveNoticePeriod,
      })
      setShowInitiateExit(false)
      setExitResignationDate('')
      setExitLastWorkingDate('')
      setExitReason('')
      setExitWaiveNoticePeriod(false)
      setExitSuccess('Exit initiated — the employee is now on notice and the offboarding approval chain has started.')
      loadExits(employee.id)
      // Refreshes the Profile card's "Employment status" field to ON_NOTICE
      // without a full page reload.
      loadEmployee(employee.id)
    } catch (err) {
      setExitError(getErrorMessage(err))
    } finally {
      setExitSubmitting(false)
    }
  }

  // Usually zero or one of these -- a list only in case of re-hire/re-exit
  // history (see listExitsForEmployee's own doc comment). Sorted newest
  // first by the API, so [0] is always the one to show.
  const latestExit = exitRequests[0] ?? null
  const activeExit = exitRequests.find((r) => r.status === 'INITIATED' || r.status === 'IN_PROGRESS') ?? null

  return (
    <div>
      <div className="page-header">
        <h1>Employees</h1>
        <p>Create new hires, assign roles (including designating managers), and set who each employee reports to.</p>
      </div>

      {employeesError && <Alert kind="error">Could not search employees: {employeesError}</Alert>}
      {rolesListError && <Alert kind="error">Could not load roles: {rolesListError}</Alert>}
      {refDataError && <Alert kind="error">Could not load departments/designations: {refDataError}</Alert>}

      <div className="card">
        <div className="form-actions" style={{ justifyContent: 'space-between', marginTop: 0 }}>
          <h2 style={{ margin: 0 }}>New employee</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowCreateForm((v) => !v)}>
            {showCreateForm ? 'Cancel' : '+ New employee'}
          </button>
        </div>
        {createError && <Alert kind="error">{createError}</Alert>}
        {createSuccess && <Alert kind="success">{createSuccess}</Alert>}
        {showCreateForm && (
          <form onSubmit={handleCreateEmployee}>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="createEmployeeCode">Employee code</label>
                <input
                  id="createEmployeeCode"
                  value={createEmployeeCode}
                  onChange={(e) => setCreateEmployeeCode(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="createName">Full name</label>
                <input id="createName" value={createName} onChange={(e) => setCreateName(e.target.value)} required />
              </div>
              <div className="form-field">
                <label htmlFor="createEmail">Email</label>
                <input
                  id="createEmail"
                  type="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={createEmail}
                  onChange={(e) => setCreateEmail(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="createInitialPassword">Initial password</label>
                <input
                  id="createInitialPassword"
                  type="password"
                  value={createInitialPassword}
                  onChange={(e) => setCreateInitialPassword(e.target.value)}
                  required
                />
                <p className="hint">
                  8-100 characters, including an uppercase letter, a lowercase letter, a digit, and a special
                  character. Never emailed to the new hire — they get a separate welcome email with a link to set
                  their own password, so you can share this one directly with them or leave it as a fallback.
                </p>
              </div>
            </div>
            <p className="hint">
              That&apos;s everything required to create the account. The new hire fills in their own contact,
              personal, and bank details from My Profile after logging in — see below to set up organizational
              details now instead of later.
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowOrgDetails((v) => !v)}
            >
              {showOrgDetails ? 'Hide organizational details' : 'Add organizational details (optional)'}
            </button>
            {showOrgDetails && (
              <div className="form-grid" style={{ marginTop: 14 }}>
                <div className="form-field">
                  <label htmlFor="createDateOfBirth">Date of birth (optional)</label>
                  <input
                    id="createDateOfBirth"
                    type="date"
                    max={todayIso()}
                    value={createDateOfBirth}
                    onChange={(e) => setCreateDateOfBirth(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="createDateOfJoining">Date of joining</label>
                  <input
                    id="createDateOfJoining"
                    type="date"
                    value={createDateOfJoining}
                    onChange={(e) => setCreateDateOfJoining(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="createDepartment">Department (optional)</label>
                  <select
                    id="createDepartment"
                    value={createDepartmentId}
                    onChange={(e) => setCreateDepartmentId(e.target.value)}
                  >
                    <option value="">No department</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="createDesignation">Designation (optional)</label>
                  <select
                    id="createDesignation"
                    value={createDesignationId}
                    onChange={(e) => setCreateDesignationId(e.target.value)}
                  >
                    <option value="">No designation</option>
                    {designations.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="createManager">Manager (optional)</label>
                  <SearchSelect
                    id="createManager"
                    options={[]}
                    loadOptions={loadCreateManagerOptions}
                    value={createManagerId}
                    onChange={setCreateManagerId}
                    placeholder="Search employees…"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="createTeamLead">Team lead (optional)</label>
                  <SearchSelect
                    id="createTeamLead"
                    options={[]}
                    loadOptions={loadCreateTeamLeadOptions}
                    value={createTeamLeadId}
                    onChange={setCreateTeamLeadId}
                    placeholder="Search employees…"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="createEmploymentType">Employment type (optional)</label>
                  <select
                    id="createEmploymentType"
                    value={createEmploymentType}
                    onChange={(e) => setCreateEmploymentType(e.target.value)}
                  >
                    <option value="">Not set</option>
                    <option value="FULL_TIME">Full time</option>
                    <option value="PART_TIME">Part time</option>
                    <option value="CONTRACT">Contract</option>
                    <option value="INTERN">Intern</option>
                    <option value="CONSULTANT">Consultant</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="createLocation">Location (optional)</label>
                  <select id="createLocation" value={createLocationId} onChange={(e) => setCreateLocationId(e.target.value)}>
                    <option value="">No location</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="createJobGrade">Job grade (optional)</label>
                  <select id="createJobGrade" value={createJobGradeId} onChange={(e) => setCreateJobGradeId(e.target.value)}>
                    <option value="">No job grade</option>
                    {jobGrades.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="createTeam">Team (optional)</label>
                  <select id="createTeam" value={createTeamId} onChange={(e) => setCreateTeamId(e.target.value)}>
                    <option value="">No team</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="createCostCenter">Cost center (optional)</label>
                  <select
                    id="createCostCenter"
                    value={createCostCenterId}
                    onChange={(e) => setCreateCostCenterId(e.target.value)}
                  >
                    <option value="">No cost center</option>
                    {costCenters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
            <div className="form-actions">
              <button type="submit" className="btn" disabled={createSubmitting}>
                {createSubmitting ? 'Creating…' : 'Create employee'}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="card">
        <h2>Employee directory</h2>
        <p className="hint">Search the full roster by name, employee ID, department, or designation.</p>
        <form onSubmit={handleSearchSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="searchName">Name</label>
              <input
                id="searchName"
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                placeholder="e.g. Sharma"
              />
            </div>
            <div className="form-field">
              <label htmlFor="searchEmployeeCode">Employee ID</label>
              <input
                id="searchEmployeeCode"
                value={searchEmployeeCode}
                onChange={(e) => setSearchEmployeeCode(e.target.value)}
                placeholder="e.g. E002"
              />
            </div>
            <div className="form-field">
              <label htmlFor="searchDepartment">Department</label>
              <select
                id="searchDepartment"
                value={searchDepartmentId}
                onChange={(e) => setSearchDepartmentId(e.target.value)}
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
              <label htmlFor="searchDesignation">Designation</label>
              <select
                id="searchDesignation"
                value={searchDesignationId}
                onChange={(e) => setSearchDesignationId(e.target.value)}
              >
                <option value="">All designations</option>
                {designations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={searchLoading}>
              {searchLoading ? 'Searching…' : 'Search'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={clearSearchFilters}>
              Clear filters
            </button>
          </div>
        </form>
        {searchError && <Alert kind="error">{searchError}</Alert>}
        {searchResults && (
          <>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Employee ID</th>
                  <th>Department</th>
                  <th>Designation</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {searchResults.content.map((e) => (
                  <tr key={e.id}>
                    <td>{e.name}</td>
                    <td>{e.employeeCode}</td>
                    <td>{e.department ?? '—'}</td>
                    <td>{e.designation ?? '—'}</td>
                    <td>
                      <StatusBadge status={e.employmentStatus} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSelectedId(String(e.id))}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
                {searchResults.content.length === 0 && (
                  <tr>
                    <td colSpan={6} className="empty-state">
                      No employees match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <Pagination
              page={searchPage}
              totalPages={searchResults.totalPages}
              totalElements={searchResults.totalElements}
              onChange={runSearch}
            />
          </>
        )}
      </div>

      <Modal
        open={selectedId !== ''}
        onClose={() => setSelectedId('')}
        title={employee ? employee.name : 'Loading…'}
      >
        {detailError && <Alert kind="error">{detailError}</Alert>}

        {employee && (
          <>
            <div className="card">
              <h2>Profile</h2>
              <p className="hint">
                Everything captured when this employee was created or last updated. Use the sections below to change
                roles, manager, team lead, or employment details -- this card is read-only.
              </p>
              <div className="form-grid">
                <div className="detail-field">
                  <span className="detail-label">Employee code</span>
                  <span className="detail-value">{employee.employeeCode}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Email</span>
                  <span className="detail-value">{employee.email}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Phone</span>
                  <span className="detail-value">
                    {employee.phone ? `+${employee.phoneCountryCode ?? '91'} ${employee.phone}` : '—'}
                  </span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Date of birth</span>
                  <span className="detail-value">{employee.dateOfBirth ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Date of joining</span>
                  <span className="detail-value">{employee.dateOfJoining ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Department</span>
                  <span className="detail-value">{employee.department ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Designation</span>
                  <span className="detail-value">{employee.designation ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Employment status</span>
                  <span className="detail-value">{employee.employmentStatus}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Employment type</span>
                  <span className="detail-value">{employee.employmentType ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Confirmation date</span>
                  <span className="detail-value">{employee.confirmationDate ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Location</span>
                  <span className="detail-value">{employee.location ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Job grade</span>
                  <span className="detail-value">{employee.jobGrade ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Team</span>
                  <span className="detail-value">{employee.team ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Cost center</span>
                  <span className="detail-value">{employee.costCenter ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Gender</span>
                  <span className="detail-value">{employee.gender ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Marital status</span>
                  <span className="detail-value">{employee.maritalStatus ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Address</span>
                  <span className="detail-value">{employee.address ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Bank account</span>
                  <span className="detail-value">{employee.bankAccountNumber ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Bank name</span>
                  <span className="detail-value">{employee.bankName ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Bank IFSC code</span>
                  <span className="detail-value">{employee.bankIfscCode ?? '—'}</span>
                </div>
                <div className="detail-field">
                  <span className="detail-label">Bank branch</span>
                  <span className="detail-value">{employee.bankBranch ?? '—'}</span>
                </div>
              </div>
            </div>

            <div className="card">
              <h2>Roles</h2>
              <p className="hint">
                Designating someone as a manager is done here by granting the MANAGER role. Assigning or revoking any
                role requires the role.manage permission — if this save fails with a permission error, the signed-in
                admin account doesn&apos;t hold it.
              </p>
              {rolesError && <Alert kind="error">{rolesError}</Alert>}
              {rolesSuccess && <Alert kind="success">{rolesSuccess}</Alert>}
              <form onSubmit={handleSaveRoles}>
                <div className="form-field">
                  {roles.map((r) => (
                    <label key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <input type="checkbox" checked={selectedRoles.has(r.name)} onChange={() => toggleRole(r.name)} />
                      {r.name}
                      {r.description && <span className="hint">— {r.description}</span>}
                    </label>
                  ))}
                  {roles.length === 0 && !rolesListError && <div className="empty-state">No roles configured.</div>}
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn" disabled={rolesSubmitting}>
                    {rolesSubmitting ? 'Saving…' : 'Save roles'}
                  </button>
                </div>
              </form>
            </div>

            <div className="card">
              <h2>Manager</h2>
              <p className="hint">
                Currently reports to: {employee.managerName ?? 'nobody'}. Changing this writes a dated record to the
                employee&apos;s assignment history.
              </p>
              {managerError && <Alert kind="error">{managerError}</Alert>}
              {managerSuccess && <Alert kind="success">{managerSuccess}</Alert>}
              <form onSubmit={handleChangeManager}>
                <div className="form-grid">
                  <div className="form-field">
                    <label htmlFor="newManager">New manager</label>
                    <SearchSelect
                      id="newManager"
                      options={managerSeed}
                      loadOptions={loadManagerOptions}
                      value={newManagerId}
                      onChange={setNewManagerId}
                      placeholder="Search employees…"
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="effectiveFrom">Effective from</label>
                    <input
                      id="effectiveFrom"
                      type="date"
                      value={effectiveFrom}
                      onChange={(e) => setEffectiveFrom(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="reason">Reason (optional)</label>
                    <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} />
                  </div>
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn" disabled={managerSubmitting}>
                    {managerSubmitting ? 'Saving…' : 'Save manager change'}
                  </button>
                </div>
              </form>
            </div>

            <div className="card">
              <h2>Team Lead</h2>
              <p className="hint">
                Independent of who they report to as manager -- this is who approves their leave and WFH requests as
                team lead. Currently: {employee.teamLeadName ?? 'nobody'}.
              </p>
              {teamLeadError && <Alert kind="error">{teamLeadError}</Alert>}
              {teamLeadSuccess && <Alert kind="success">{teamLeadSuccess}</Alert>}
              <form onSubmit={handleChangeTeamLead}>
                <div className="form-grid">
                  <div className="form-field">
                    <label htmlFor="newTeamLead">New team lead</label>
                    <SearchSelect
                      id="newTeamLead"
                      options={teamLeadSeed}
                      loadOptions={loadTeamLeadOptions}
                      value={newTeamLeadId}
                      onChange={setNewTeamLeadId}
                      placeholder="Search employees…"
                    />
                  </div>
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn" disabled={teamLeadSubmitting}>
                    {teamLeadSubmitting ? 'Saving…' : 'Save team lead change'}
                  </button>
                </div>
              </form>
            </div>

            <div className="card">
              <h2>Reset password</h2>
              <p className="hint">
                For when this employee can&apos;t complete the self-service &quot;forgot password&quot; flow
                themselves — no access to their email, SMTP down, etc. This sets their password directly, with no
                reset code and no proof they know the old one, so it requires the employee.credentials.manage
                permission rather than plain admin access. Let them know the new password through a secure channel
                yourself; it&apos;s never emailed automatically the way the self-service flow&apos;s reset code is.
              </p>
              {resetPasswordError && <Alert kind="error">{resetPasswordError}</Alert>}
              {resetPasswordSuccess && <Alert kind="success">{resetPasswordSuccess}</Alert>}
              <form onSubmit={handleResetPassword}>
                <div className="form-grid">
                  <div className="form-field">
                    <label htmlFor="resetPasswordValue">New password</label>
                    <input
                      id="resetPasswordValue"
                      type="password"
                      autoComplete="new-password"
                      value={resetPasswordValue}
                      onChange={(e) => setResetPasswordValue(e.target.value)}
                      minLength={8}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="confirmResetPasswordValue">Confirm new password</label>
                    <input
                      id="confirmResetPasswordValue"
                      type="password"
                      autoComplete="new-password"
                      value={confirmResetPasswordValue}
                      onChange={(e) => setConfirmResetPasswordValue(e.target.value)}
                      minLength={8}
                      required
                    />
                  </div>
                </div>
                <p className="hint">
                  At least 8 characters, with an uppercase letter, a lowercase letter, a digit, and a special
                  character.
                </p>
                <div className="form-actions">
                  <button type="submit" className="btn" disabled={resetPasswordSubmitting}>
                    {resetPasswordSubmitting ? 'Resetting…' : 'Reset password'}
                  </button>
                </div>
              </form>
            </div>

            <div className="card">
              <h2>Assets currently held</h2>
              {heldAssetsError && <Alert kind="error">{heldAssetsError}</Alert>}
              {heldAssets && (
                <>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Asset tag</th>
                        <th>Category</th>
                        <th>Model</th>
                        <th>Allocated</th>
                        <th>Expected return</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {heldAssets.content.map((a) => (
                        <tr key={a.id}>
                          <td>{a.asset.assetTag}</td>
                          <td>{a.asset.category}</td>
                          <td>{a.asset.model ?? '—'}</td>
                          <td>{a.allocatedDate}</td>
                          <td>{a.expectedReturnDate ?? '—'}</td>
                          <td>
                            <StatusBadge status={a.status} />
                          </td>
                        </tr>
                      ))}
                      {heldAssets.content.length === 0 && (
                        <tr>
                          <td colSpan={6} className="empty-state">
                            No assets currently allocated to this employee.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                  <Pagination
                    page={heldAssetsPage}
                    totalPages={heldAssets.totalPages}
                    totalElements={heldAssets.totalElements}
                    onChange={(page) => loadHeldAssets(employee.id, page)}
                  />
                </>
              )}
            </div>

            <div className="card">
              <h2>Exit</h2>
              {exitsError && <Alert kind="error">Could not load exit history: {exitsError}</Alert>}
              {employee.employmentStatus === 'EXITED' ? (
                <p className="hint">
                  This employee has exited the company
                  {latestExit ? ` — last working day was ${latestExit.lastWorkingDate}.` : '.'}
                </p>
              ) : activeExit ? (
                <>
                  <p className="hint">
                    An exit is already in progress for this employee — resignation date{' '}
                    {activeExit.resignationDate}, last working day {activeExit.lastWorkingDate}. Offboarding
                    approval: {activeExit.offboardingApprovalStatus}.
                  </p>
                  <p className="hint">
                    The rest of the exit workflow (offboarding checklist, full &amp; final settlement, exit
                    interview, relieving and experience letters) isn&apos;t available from this page yet — those
                    steps are handled through the exit API directly for now.
                  </p>
                </>
              ) : showInitiateExit ? (
                <>
                  {exitError && <Alert kind="error">{exitError}</Alert>}
                  <form onSubmit={handleInitiateExit}>
                    <div className="form-grid">
                      <div className="form-field">
                        <label htmlFor="exitResignationDate">Resignation date</label>
                        <input
                          id="exitResignationDate"
                          type="date"
                          value={exitResignationDate}
                          onChange={(e) => setExitResignationDate(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="exitLastWorkingDate">Last working date</label>
                        <input
                          id="exitLastWorkingDate"
                          type="date"
                          value={exitLastWorkingDate}
                          onChange={(e) => setExitLastWorkingDate(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="exitReason">Reason (optional)</label>
                        <input id="exitReason" value={exitReason} onChange={(e) => setExitReason(e.target.value)} />
                      </div>
                      <div className="form-field">
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <input
                            type="checkbox"
                            checked={exitWaiveNoticePeriod}
                            onChange={(e) => setExitWaiveNoticePeriod(e.target.checked)}
                          />
                          Waive minimum notice period
                        </label>
                      </div>
                    </div>
                    <div className="form-actions">
                      <button type="submit" className="btn" disabled={exitSubmitting}>
                        {exitSubmitting ? 'Submitting…' : 'Confirm exit'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          setShowInitiateExit(false)
                          setExitResignationDate('')
                          setExitLastWorkingDate('')
                          setExitReason('')
                          setExitWaiveNoticePeriod(false)
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <>
                  {exitSuccess && <Alert kind="success">{exitSuccess}</Alert>}
                  <p className="hint">
                    Starts the formal exit workflow: sets this employee to on-notice and begins the offboarding
                    approval chain (manager, then HR). This is the first step only — checklist, settlement, and
                    letters happen later in that workflow and aren&apos;t available from this page yet.
                  </p>
                  <div className="form-actions">
                    <button type="button" className="btn" onClick={() => setShowInitiateExit(true)}>
                      Initiate exit
                    </button>
                  </div>
                </>
              )}
            </div>

            <EmployeeChangeHistory employeeId={employee.id} />
          </>
        )}
      </Modal>
    </div>
  )
}

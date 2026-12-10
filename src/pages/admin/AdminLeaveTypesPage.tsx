import { useEffect, useState, type FormEvent } from 'react'
import { createLeaveType, listLeaveTypesAdmin, updateLeaveType, type CreateLeaveTypeRequest } from '../../api/leave'
import { getErrorMessage } from '../../api/client'
import type { LeaveTypeResponse } from '../../api/types'
import { Alert } from '../../components/Alert'

const EMPTY_FORM: CreateLeaveTypeRequest = {
  name: '',
  defaultAnnualQuota: 0,
  paid: true,
  accrualEnabled: false,
  carryForwardEnabled: false,
  maxCarryForwardDays: null,
}

export function AdminLeaveTypesPage() {
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeResponse[]>([])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<CreateLeaveTypeRequest>(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)

  function load() {
    listLeaveTypesAdmin()
      .then(setLeaveTypes)
      .catch((err) => setError(getErrorMessage(err)))
  }

  useEffect(load, [])

  function startEdit(lt: LeaveTypeResponse) {
    setEditingId(lt.id)
    setForm({
      name: lt.name,
      defaultAnnualQuota: lt.defaultAnnualQuota,
      paid: lt.paid,
      accrualEnabled: lt.accrualEnabled,
      carryForwardEnabled: lt.carryForwardEnabled,
      maxCarryForwardDays: lt.maxCarryForwardDays,
    })
  }

  function resetForm() {
    setEditingId(null)
    setForm(EMPTY_FORM)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setSubmitting(true)
    try {
      if (editingId !== null) {
        await updateLeaveType(editingId, form)
        setSuccess('Leave type updated.')
      } else {
        await createLeaveType(form)
        setSuccess('Leave type created.')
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
      <div className="page-header">
        <h1>Leave Types</h1>
        <p>Define the leave types employees can apply for, with accrual and carry-forward rules.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>{editingId !== null ? `Edit leave type #${editingId}` : 'New leave type'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="name">Name</label>
              <input
                id="name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="quota">Default annual quota</label>
              <input
                id="quota"
                type="number"
                min={0}
                value={form.defaultAnnualQuota}
                onChange={(e) => setForm((f) => ({ ...f, defaultAnnualQuota: Number(e.target.value) }))}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="maxCarryForward">Max carry-forward days</label>
              <input
                id="maxCarryForward"
                type="number"
                min={0}
                value={form.maxCarryForwardDays ?? ''}
                onChange={(e) =>
                  setForm((f) => ({ ...f, maxCarryForwardDays: e.target.value ? Number(e.target.value) : null }))
                }
              />
            </div>
          </div>
          <div className="form-actions">
            <label>
              <input
                type="checkbox"
                checked={form.paid}
                onChange={(e) => setForm((f) => ({ ...f, paid: e.target.checked }))}
              />{' '}
              Paid
            </label>
            <label>
              <input
                type="checkbox"
                checked={form.accrualEnabled}
                onChange={(e) => setForm((f) => ({ ...f, accrualEnabled: e.target.checked }))}
              />{' '}
              Accrual enabled
            </label>
            <label>
              <input
                type="checkbox"
                checked={form.carryForwardEnabled}
                onChange={(e) => setForm((f) => ({ ...f, carryForwardEnabled: e.target.checked }))}
              />{' '}
              Carry-forward enabled
            </label>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Saving…' : editingId !== null ? 'Save changes' : 'Create leave type'}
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
        <h2>All leave types</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Quota</th>
                <th>Paid</th>
                <th>Accrual</th>
                <th>Carry forward</th>
                <th>Max carry forward</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {leaveTypes.map((lt) => (
                <tr key={lt.id}>
                  <td>{lt.name}</td>
                  <td>{lt.defaultAnnualQuota}</td>
                  <td>{lt.paid ? 'Yes' : 'No'}</td>
                  <td>{lt.accrualEnabled ? 'Yes' : 'No'}</td>
                  <td>{lt.carryForwardEnabled ? 'Yes' : 'No'}</td>
                  <td>{lt.maxCarryForwardDays ?? '—'}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(lt)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {leaveTypes.length === 0 && <div className="empty-state">No leave types configured yet.</div>}
        </div>
      </div>
    </div>
  )
}

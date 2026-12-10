import { useEffect, useState, type FormEvent } from 'react'
import { createShift, listShifts, updateShift, type ShiftRequest } from '../../api/shifts'
import { getErrorMessage } from '../../api/client'
import type { ShiftResponse, ShiftType } from '../../api/types'
import { Alert } from '../../components/Alert'
import { minutesToHm } from '../../utils/format'

const EMPTY_FORM: ShiftRequest = {
  name: '',
  startTime: '09:00',
  endTime: '18:00',
  type: 'FIXED',
  gracePeriodMinutes: 10,
  breakMinutes: 60,
}

export function AdminShiftsPage() {
  const [shifts, setShifts] = useState<ShiftResponse[]>([])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<ShiftRequest>(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)

  function load() {
    listShifts()
      .then(setShifts)
      .catch((err) => setError(getErrorMessage(err)))
  }

  useEffect(load, [])

  function startEdit(s: ShiftResponse) {
    setEditingId(s.id)
    setForm({
      name: s.name,
      startTime: s.startTime.slice(0, 5),
      endTime: s.endTime.slice(0, 5),
      type: s.type,
      gracePeriodMinutes: s.gracePeriodMinutes,
      breakMinutes: s.breakMinutes,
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
        await updateShift(editingId, form)
        setSuccess('Shift updated.')
      } else {
        await createShift(form)
        setSuccess('Shift created.')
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
        <h1>Shifts</h1>
        <p>Reusable shift templates &mdash; assign employees to one on the Shift Assignments page.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>{editingId !== null ? `Edit shift #${editingId}` : 'New shift'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="name">Name</label>
              <input id="name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="form-field">
              <label htmlFor="startTime">Start time</label>
              <input
                id="startTime"
                type="time"
                value={form.startTime}
                onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="endTime">End time</label>
              <input
                id="endTime"
                type="time"
                value={form.endTime}
                onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="type">Type</label>
              <select id="type" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as ShiftType }))}>
                <option value="FIXED">Fixed</option>
                <option value="FLEXIBLE">Flexible</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="gracePeriodMinutes">Grace period (min)</label>
              <input
                id="gracePeriodMinutes"
                type="number"
                min={0}
                value={form.gracePeriodMinutes}
                onChange={(e) => setForm((f) => ({ ...f, gracePeriodMinutes: Number(e.target.value) }))}
              />
            </div>
            <div className="form-field">
              <label htmlFor="breakMinutes">Break (min)</label>
              <input
                id="breakMinutes"
                type="number"
                min={0}
                value={form.breakMinutes}
                onChange={(e) => setForm((f) => ({ ...f, breakMinutes: Number(e.target.value) }))}
              />
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Saving…' : editingId !== null ? 'Save changes' : 'Create shift'}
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
        <h2>All shifts</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Start</th>
                <th>End</th>
                <th>Type</th>
                <th>Grace (min)</th>
                <th>Break (min)</th>
                <th>Standard work</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {shifts.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.startTime}</td>
                  <td>{s.endTime}</td>
                  <td>{s.type}</td>
                  <td>{s.gracePeriodMinutes}</td>
                  <td>{s.breakMinutes}</td>
                  <td>{minutesToHm(s.standardWorkMinutes)}</td>
                  <td>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(s)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {shifts.length === 0 && <div className="empty-state">No shifts configured yet.</div>}
        </div>
      </div>
    </div>
  )
}

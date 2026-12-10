import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createHoliday, deleteHoliday, listHolidays } from '../../api/holidays'
import { listLocations, type LocationOption } from '../../api/locations'
import { getErrorMessage } from '../../api/client'
import type { HolidayResponse } from '../../api/types'
import { Alert } from '../../components/Alert'
import { SearchSelect, type SearchSelectOption } from '../../components/SearchSelect'
import { todayIso } from '../../utils/format'

export function AdminHolidaysPage() {
  const [holidays, setHolidays] = useState<HolidayResponse[]>([])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [date, setDate] = useState(todayIso())
  const [name, setName] = useState('')
  const [locationId, setLocationId] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [locations, setLocations] = useState<LocationOption[]>([])
  const [locationsLoading, setLocationsLoading] = useState(true)
  const [locationsError, setLocationsError] = useState<string | null>(null)

  function load() {
    listHolidays()
      .then(setHolidays)
      .catch((err) => setError(getErrorMessage(err)))
  }

  useEffect(() => {
    load()
    setLocationsLoading(true)
    listLocations()
      .then(setLocations)
      .catch((err) => setLocationsError(getErrorMessage(err)))
      .finally(() => setLocationsLoading(false))
  }, [])

  const locationOptions: SearchSelectOption[] = locations.map((l) => ({
    value: String(l.id),
    label: l.name,
    sublabel: [l.city, l.state, l.country].filter(Boolean).join(', ') || l.code,
  }))

  const locationNameById = useMemo(() => {
    const map = new Map<number, string>()
    locations.forEach((l) => map.set(l.id, l.name))
    return map
  }, [locations])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setSubmitting(true)
    try {
      await createHoliday({ date, name, locationId: locationId ? Number(locationId) : undefined })
      setSuccess('Holiday added.')
      setName('')
      setLocationId('')
      load()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm('Delete this holiday?')) return
    setError(null)
    try {
      await deleteHoliday(id)
      load()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Holidays</h1>
        <p>Company-wide or location-specific holidays &mdash; excluded automatically from leave and LOP calculations.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}
      {locationsError && <Alert kind="error">Could not load locations: {locationsError}</Alert>}

      <div className="card">
        <h2>Add a holiday</h2>
        <form onSubmit={handleSubmit} className="form-grid">
          <div className="form-field">
            <label htmlFor="date">Date</label>
            <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="name">Name</label>
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="locationId">Location (blank = company-wide)</label>
            <SearchSelect
              id="locationId"
              options={locationOptions}
              value={locationId}
              onChange={setLocationId}
              placeholder="Search locations…"
              loading={locationsLoading}
            />
          </div>
          <div className="form-field" style={{ justifyContent: 'flex-end' }}>
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Adding…' : 'Add holiday'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>All holidays</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Name</th>
                <th>Location</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {holidays.map((h) => (
                <tr key={h.id}>
                  <td>{h.date}</td>
                  <td>{h.name}</td>
                  <td>{h.locationId ? (locationNameById.get(h.locationId) ?? 'Unknown location') : 'Company-wide'}</td>
                  <td>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(h.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {holidays.length === 0 && <div className="empty-state">No holidays configured yet.</div>}
        </div>
      </div>
    </div>
  )
}

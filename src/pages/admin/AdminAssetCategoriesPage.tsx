import { useEffect, useState, type FormEvent } from 'react'
import { createAssetCategory, listAssetCategoriesAdmin, updateAssetCategory } from '../../api/assets'
import { getErrorMessage } from '../../api/client'
import type { AssetCategoryOption } from '../../api/assets'
import { Alert } from '../../components/Alert'

export function AdminAssetCategoriesPage() {
  const [categories, setCategories] = useState<AssetCategoryOption[]>([])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [editingId, setEditingId] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function load() {
    listAssetCategoriesAdmin()
      .then(setCategories)
      .catch((err) => setError(getErrorMessage(err)))
  }

  useEffect(load, [])

  function resetForm() {
    setEditingId(null)
    setName('')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!name.trim()) {
      setError('Please enter a category name.')
      return
    }
    setSubmitting(true)
    try {
      if (editingId !== null) {
        await updateAssetCategory(editingId, name.trim())
        setSuccess('Asset category updated.')
      } else {
        await createAssetCategory(name.trim())
        setSuccess('Asset category created.')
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
        <h1>Asset Categories</h1>
        <p>Categories used to classify equipment in the asset register (laptops, monitors, phones, etc.).</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>{editingId !== null ? 'Edit category' : 'New category'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="name">Name</label>
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Saving…' : editingId !== null ? 'Save changes' : 'Create category'}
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
        <h2>All categories</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setEditingId(c.id)
                        setName(c.name)
                      }}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {categories.length === 0 && <div className="empty-state">No asset categories configured yet.</div>}
        </div>
      </div>
    </div>
  )
}

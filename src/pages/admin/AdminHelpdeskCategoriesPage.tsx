import { useEffect, useState, type FormEvent } from 'react'
import {
  createHelpdeskCategory,
  deleteHelpdeskCategory,
  listHelpdeskCategoriesAdmin,
  renameHelpdeskCategory,
} from '../../api/helpdesk'
import { getErrorMessage } from '../../api/client'
import type { HelpdeskCategoryResponse } from '../../api/types'
import { Alert } from '../../components/Alert'

export function AdminHelpdeskCategoriesPage() {
  const [categories, setCategories] = useState<HelpdeskCategoryResponse[]>([])
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [editingId, setEditingId] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  function load() {
    listHelpdeskCategoriesAdmin()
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
        await renameHelpdeskCategory(editingId, name.trim())
        setSuccess('Category updated.')
      } else {
        await createHelpdeskCategory(name.trim())
        setSuccess('Category created.')
      }
      resetForm()
      load()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(category: HelpdeskCategoryResponse) {
    if (!window.confirm(`Delete the "${category.name}" category? This cannot be undone.`)) return
    setError(null)
    setSuccess(null)
    setDeletingId(category.id)
    try {
      await deleteHelpdeskCategory(category.id)
      setSuccess('Category deleted.')
      if (editingId === category.id) resetForm()
      load()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Helpdesk Ticket Categories</h1>
        <p>Categories employees choose from when raising a helpdesk ticket. WFH, Leave, and Other are built in and can&apos;t be renamed or deleted.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>{editingId !== null ? 'Edit category' : 'New category'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="name">Name</label>
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required />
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
                <th></th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <td>
                    {c.name}
                    {c.system && <span className="hint"> (built in)</span>}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={c.system}
                      title={c.system ? 'Built-in categories can’t be renamed' : undefined}
                      onClick={() => {
                        setEditingId(c.id)
                        setName(c.name)
                      }}
                    >
                      Edit
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={c.system || deletingId === c.id}
                      title={c.system ? 'Built-in categories can’t be deleted' : undefined}
                      onClick={() => handleDelete(c)}
                    >
                      {deletingId === c.id ? 'Deleting…' : 'Delete'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {categories.length === 0 && <div className="empty-state">No helpdesk categories configured yet.</div>}
        </div>
      </div>
    </div>
  )
}

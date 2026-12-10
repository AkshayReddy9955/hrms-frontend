import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  addMyHelpdeskComment,
  createHelpdeskCase,
  getMyHelpdeskCase,
  listHelpdeskCategoriesEss,
  myHelpdeskCaseComments,
  myHelpdeskCases,
  rateHelpdeskResolution,
} from '../../api/helpdesk'
import { getErrorMessage } from '../../api/client'
import type {
  HelpdeskCaseCommentResponse,
  HelpdeskCasePriority,
  HelpdeskCaseResponse,
  HelpdeskCategoryResponse,
  Page,
} from '../../api/types'
import { Alert } from '../../components/Alert'
import { Modal } from '../../components/Modal'
import { Pagination } from '../../components/Pagination'
import { StatusBadge } from '../../components/StatusBadge'
import { formatDateTime } from '../../utils/format'
import { helpdeskCategoryLabel } from '../../utils/helpdeskCategories'

export function EssHelpdeskPage() {
  const [categories, setCategories] = useState<HelpdeskCategoryResponse[]>([])
  const [categoryId, setCategoryId] = useState('')
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<HelpdeskCasePriority>('MEDIUM')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [page, setPage] = useState(0)
  const [cases, setCases] = useState<Page<HelpdeskCaseResponse> | null>(null)
  const [casesError, setCasesError] = useState<string | null>(null)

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
  const [feedback, setFeedback] = useState('')
  const [rateBusy, setRateBusy] = useState(false)

  const loadCases = useCallback((pageToLoad: number) => {
    myHelpdeskCases({ page: pageToLoad })
      .then((data) => {
        setCases(data)
        setPage(pageToLoad)
      })
      .catch((err) => setCasesError(getErrorMessage(err)))
  }, [])

  useEffect(() => {
    loadCases(0)
  }, [loadCases])

  useEffect(() => {
    listHelpdeskCategoriesEss()
      .then((data) => {
        setCategories(data)
        setCategoryId((current) => current || (data.length > 0 ? String(data[0].id) : ''))
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  const loadDetail = useCallback((id: number) => {
    setDetailError(null)
    Promise.all([getMyHelpdeskCase(id), myHelpdeskCaseComments(id)])
      .then(([caseData, commentPage]) => {
        setSelected(caseData)
        setComments(commentPage.content)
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!subject.trim()) {
      setError('Please enter a subject.')
      return
    }
    if (!categoryId) {
      setError('Please choose a category.')
      return
    }
    setSubmitting(true)
    try {
      const created = await createHelpdeskCase({
        categoryId: Number(categoryId),
        subject,
        description: description || undefined,
        priority,
      })
      setSuccess('Ticket raised.')
      setSubject('')
      setDescription('')
      loadCases(0)
      setSelectedId(created.id)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAddComment() {
    if (selectedId === null || !newComment.trim()) return
    setCommentBusy(true)
    setDetailError(null)
    try {
      await addMyHelpdeskComment(selectedId, newComment.trim())
      setNewComment('')
      loadDetail(selectedId)
    } catch (err) {
      setDetailError(getErrorMessage(err))
    } finally {
      setCommentBusy(false)
    }
  }

  async function handleRate(satisfied: boolean) {
    if (selectedId === null) return
    if (!satisfied && !feedback.trim()) {
      setDetailError('Please add a comment explaining what is still not working.')
      return
    }
    setRateBusy(true)
    setDetailError(null)
    try {
      await rateHelpdeskResolution(selectedId, satisfied, feedback.trim() || undefined)
      setFeedback('')
      loadDetail(selectedId)
      loadCases(page)
    } catch (err) {
      setDetailError(getErrorMessage(err))
    } finally {
      setRateBusy(false)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Helpdesk</h1>
        <p>Raise a ticket with HR/IT and track it through to resolution.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {success && <Alert kind="success">{success}</Alert>}

      <div className="card">
        <h2>Raise a ticket</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="category">Category</label>
              <select id="category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="priority">Priority</label>
              <select id="priority" value={priority} onChange={(e) => setPriority(e.target.value as HelpdeskCasePriority)}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="subject">Subject</label>
              <input id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={255} required />
            </div>
          </div>
          <div className="form-field" style={{ marginTop: 12 }}>
            <label htmlFor="description">Description</label>
            <textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Raise ticket'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>My tickets</h2>
        {casesError && <Alert kind="error">{casesError}</Alert>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Subject</th>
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
          {cases && cases.content.length === 0 && <div className="empty-state">You haven&apos;t raised any tickets yet.</div>}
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
              <StatusBadge status={selected.status} /> &middot; <StatusBadge status={selected.priority} /> &middot;{' '}
              {helpdeskCategoryLabel(selected.category)} &middot; assigned to {selected.assignedToName ?? 'nobody yet'}
            </p>
            {selected.description && <p>{selected.description}</p>}
            {selected.resolutionNotes && (
              <Alert kind="success">Resolution: {selected.resolutionNotes}</Alert>
            )}

            <h3 style={{ marginTop: 16 }}>Conversation</h3>
            <ul className="upcoming-list">
              {comments.map((c) => (
                <li key={c.id} style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 2 }}>
                  <span>
                    <strong>{c.authorName}</strong> &middot; {formatDateTime(c.createdAt)}
                  </span>
                  <span>{c.message}</span>
                </li>
              ))}
              {comments.length === 0 && <li>No messages yet.</li>}
            </ul>

            <div className="form-field" style={{ marginTop: 12 }}>
              <label htmlFor="newComment">Add a reply</label>
              <textarea id="newComment" value={newComment} onChange={(e) => setNewComment(e.target.value)} maxLength={2000} />
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-sm" disabled={commentBusy || !newComment.trim()} onClick={handleAddComment}>
                {commentBusy ? 'Sending…' : 'Send reply'}
              </button>
            </div>

            {selected.status === 'RESOLVED' && (
              <div style={{ marginTop: 16 }}>
                <h3>Was this resolved to your satisfaction?</h3>
                <div className="form-field" style={{ maxWidth: 400 }}>
                  <label htmlFor="feedback">Comments (required if not satisfied)</label>
                  <textarea id="feedback" value={feedback} onChange={(e) => setFeedback(e.target.value)} maxLength={2000} />
                </div>
                <div className="form-actions">
                  <button type="button" className="btn btn-sm" disabled={rateBusy} onClick={() => handleRate(true)}>
                    Satisfied – close ticket
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={rateBusy} onClick={() => handleRate(false)}>
                    Not satisfied – reopen
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </Modal>
    </div>
  )
}

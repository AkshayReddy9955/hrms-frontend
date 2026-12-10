import { useEffect, useState } from 'react'
import { employeeChangeLog } from '../api/adminProfile'
import { getErrorMessage } from '../api/client'
import { myChangeLog } from '../api/profile'
import type { EmployeeChangeLogEntry, Page } from '../api/types'
import { formatDateTime } from '../utils/format'
import { Alert } from './Alert'
import { Pagination } from './Pagination'

const SOURCE_LABELS: Record<EmployeeChangeLogEntry['source'], string> = {
  PROFILE_EDIT: 'Profile edit',
  ASSIGNMENT: 'Assignment change',
  EMPLOYMENT: 'Employment details',
  PROBATION: 'Probation',
  ACCOUNT: 'Account',
  CHANGE_REQUEST: 'Approved change request',
}

interface Props {
  /** HR view of this employee. Omit to show the signed-in employee's own history. */
  employeeId?: number
  title?: string
}

/**
 * Field-level change history for one employee: what changed, from what to
 * what, who did it and when. Sensitive values (bank account number) arrive
 * already masked from the server. Backed by EmployeeChangeLogService.
 */
export function EmployeeChangeHistory({ employeeId, title = 'Change history' }: Props) {
  const [data, setData] = useState<Page<EmployeeChangeLogEntry> | null>(null)
  const [page, setPage] = useState(0)
  const [error, setError] = useState<string | null>(null)

  // A different employee starts again from the first page.
  useEffect(() => {
    setPage(0)
  }, [employeeId])

  useEffect(() => {
    let cancelled = false
    setError(null)
    const request = employeeId !== undefined ? employeeChangeLog(employeeId, page, 10) : myChangeLog(page, 10)
    request
      .then((result) => {
        if (!cancelled) setData(result)
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [employeeId, page])

  return (
    <div className="card">
      <h2>{title}</h2>
      <p className="hint">Every change to this record — what it was, what it became, who changed it, and when.</p>
      {error && <Alert kind="error">{error}</Alert>}
      {!data && !error && <div className="empty-state">Loading…</div>}
      {data && data.content.length === 0 && <div className="empty-state">No changes recorded yet.</div>}
      {data && data.content.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Field</th>
                  <th>From</th>
                  <th>To</th>
                  <th>Changed by</th>
                  <th>Via</th>
                </tr>
              </thead>
              <tbody>
                {data.content.map((row) => (
                  <tr key={row.id}>
                    <td>{formatDateTime(row.changedAt)}</td>
                    <td>{row.fieldLabel}</td>
                    <td className="changelog-old">{row.oldValue ?? '—'}</td>
                    <td className="changelog-new">{row.newValue ?? '—'}</td>
                    <td>{row.changedBy ?? '—'}</td>
                    <td title={row.note ?? undefined}>{SOURCE_LABELS[row.source] ?? row.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={data.number}
            totalPages={data.totalPages}
            totalElements={data.totalElements}
            onChange={setPage}
          />
        </>
      )}
    </div>
  )
}

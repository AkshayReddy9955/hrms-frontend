import type { TimesheetResponse } from '../api/types'
import { StatusBadge } from './StatusBadge'

/**
 * The full record behind one row of a timesheet table (EssTimesheetPage's
 * history, MssTimesheetPage's pending/audit tables) -- shown in a Modal
 * when "View" is clicked. The pending table in particular has no room for
 * submittedAt, and none of the tables show the client a project belongs
 * to, so this fills those in alongside everything the row already shows.
 */
export function TimesheetEntryDetails({ entry }: { entry: TimesheetResponse }) {
  return (
    <div className="form-grid">
      <div className="detail-field">
        <span className="detail-label">Employee</span>
        <span className="detail-value">
          {entry.employee.name} ({entry.employee.employeeCode})
        </span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Project</span>
        <span className="detail-value">
          {entry.project.code} — {entry.project.name}
        </span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Client</span>
        <span className="detail-value">{entry.project.clientName ?? '—'}</span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Sub-task</span>
        <span className="detail-value">{entry.subTask?.name ?? '—'}</span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Date</span>
        <span className="detail-value">{entry.workDate}</span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Hours</span>
        <span className="detail-value">{entry.hours}</span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Status</span>
        <span className="detail-value">
          <StatusBadge status={entry.status} />
        </span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Submitted</span>
        <span className="detail-value">{new Date(entry.submittedAt).toLocaleString()}</span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Decided by</span>
        <span className="detail-value">{entry.decidedBy?.name ?? '—'}</span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Decided at</span>
        <span className="detail-value">{entry.decidedAt ? new Date(entry.decidedAt).toLocaleString() : '—'}</span>
      </div>
      <div className="detail-field" style={{ gridColumn: '1 / -1' }}>
        <span className="detail-label">Description</span>
        <span className="detail-value">{entry.description ?? '—'}</span>
      </div>
      <div className="detail-field" style={{ gridColumn: '1 / -1' }}>
        <span className="detail-label">Decision note</span>
        <span className="detail-value">{entry.decisionNote ?? '—'}</span>
      </div>
    </div>
  )
}

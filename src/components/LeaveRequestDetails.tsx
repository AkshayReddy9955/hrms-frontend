import type { LeaveRequestResponse } from '../api/types'
import { StatusBadge } from './StatusBadge'

/**
 * The full record behind one row of a leave table (EssLeavePage's own
 * history, MssLeavePage's pending/team-history) -- shown in a Modal when
 * "View" is clicked, since the table row itself only has room for a few
 * columns and leaves out the reason and the request's own team
 * lead/manager picks (which can differ from the employee's profile
 * defaults -- see LeaveRequestResponse.teamLeadId's own doc comment on the
 * backend).
 */
export function LeaveRequestDetails({ request }: { request: LeaveRequestResponse }) {
  return (
    <div className="form-grid">
      <div className="detail-field">
        <span className="detail-label">Employee</span>
        <span className="detail-value">
          {request.employee.name} ({request.employee.employeeCode})
        </span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Leave type</span>
        <span className="detail-value">{request.leaveType}</span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Dates</span>
        <span className="detail-value">
          {request.startDate} &ndash; {request.endDate}
        </span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Day part</span>
        <span className="detail-value">{request.dayPart.replaceAll('_', ' ')}</span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Days</span>
        <span className="detail-value">{request.days}</span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Status</span>
        <span className="detail-value">
          <StatusBadge status={request.status} />
        </span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Approver</span>
        <span className="detail-value">{request.approverName ?? '—'}</span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Team lead for this request</span>
        <span className="detail-value">{request.teamLeadName ?? '—'}</span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Manager for this request</span>
        <span className="detail-value">{request.managerName ?? '—'}</span>
      </div>
      <div className="detail-field" style={{ gridColumn: '1 / -1' }}>
        <span className="detail-label">Reason</span>
        <span className="detail-value">{request.reason ?? '—'}</span>
      </div>
    </div>
  )
}

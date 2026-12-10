import type { WfhRequestResponse } from '../api/types'
import { StatusBadge } from './StatusBadge'

/**
 * The full record behind one row of a WFH table (EssWfhPage's history,
 * MssWfhPage's pending queue) -- shown in a Modal when "View" is clicked.
 * Neither table has room for the reason, the request's own team
 * lead/manager picks, or -- the two fields most worth a popup for --
 * exactly which of the employee's own assets they're taking home and
 * which ones were actually issued to fulfil an asset request, both of
 * which are full AssetAllocationResponse lists, not just names.
 */
export function WfhRequestDetails({ request }: { request: WfhRequestResponse }) {
  return (
    <div className="form-grid">
      <div className="detail-field">
        <span className="detail-label">Employee</span>
        <span className="detail-value">
          {request.employee.name} ({request.employee.employeeCode})
        </span>
      </div>
      <div className="detail-field">
        <span className="detail-label">Dates</span>
        <span className="detail-value">
          {request.startDate} &ndash; {request.endDate}
        </span>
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
      <div className="detail-field" style={{ gridColumn: '1 / -1' }}>
        <span className="detail-label">Taking home</span>
        {request.takeHomeAssets.length === 0 ? (
          <span className="detail-value">—</span>
        ) : (
          <ul className="upcoming-list">
            {request.takeHomeAssets.map((a) => (
              <li key={a.id}>
                {a.asset.assetTag} &middot; {a.asset.category}
                {a.asset.model ? ` — ${a.asset.model}` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="detail-field" style={{ gridColumn: '1 / -1' }}>
        <span className="detail-label">Requested asset categories</span>
        <span className="detail-value">
          {request.requestedAssetCategories.length > 0
            ? `${request.requestedAssetCategories.join(', ')} — ${
                request.assetRequestFulfilled ? 'fulfilled' : 'pending'
              }`
            : '—'}
        </span>
      </div>
      <div className="detail-field" style={{ gridColumn: '1 / -1' }}>
        <span className="detail-label">Note for HR (asset request)</span>
        <span className="detail-value">{request.assetRequestNote ?? '—'}</span>
      </div>
      <div className="detail-field" style={{ gridColumn: '1 / -1' }}>
        <span className="detail-label">Issued assets</span>
        {request.issuedAssets.length === 0 ? (
          <span className="detail-value">—</span>
        ) : (
          <ul className="upcoming-list">
            {request.issuedAssets.map((a) => (
              <li key={a.id}>
                {a.asset.assetTag} &middot; {a.asset.category}
                {a.asset.model ? ` — ${a.asset.model}` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import {
  pendingLeaveForTeam,
  pendingOvertimeForTeam,
  pendingRegularizationsForTeam,
  pendingTimesheetsForTeam,
  pendingWfhForTeam,
} from '../api/mss'

export interface PendingApprovalCounts {
  leave: number
  wfh: number
  regularizations: number
  overtime: number
  timesheet: number
}

const EMPTY: PendingApprovalCounts = { leave: 0, wfh: 0, regularizations: 0, overtime: 0, timesheet: 0 }

// Pending-approval counts shared by the "My Team" sidebar badges (Layout)
// and the manager dashboard card (HomePage). Each mss/*/pending endpoint is
// asked for page size 1, since only totalElements is used here — the full
// row data is fetched by the actual MSS pages when opened.
export function usePendingApprovalCounts(enabled: boolean) {
  const [counts, setCounts] = useState<PendingApprovalCounts>(EMPTY)
  const [loaded, setLoaded] = useState(false)

  const refresh = useCallback(() => {
    if (!enabled) return
    Promise.all([
      pendingLeaveForTeam(0, 1),
      pendingWfhForTeam(0, 1),
      pendingRegularizationsForTeam(0, 1),
      pendingOvertimeForTeam(0, 1),
      pendingTimesheetsForTeam(0, 1),
    ])
      .then(([leave, wfh, regularizations, overtime, timesheet]) => {
        setCounts({
          leave: leave.totalElements,
          wfh: wfh.totalElements,
          regularizations: regularizations.totalElements,
          overtime: overtime.totalElements,
          timesheet: timesheet.totalElements,
        })
        setLoaded(true)
      })
      .catch(() => {
        // A convenience count, not a source of truth — a transient failure
        // here shouldn't surface as a page error; the MSS pages themselves
        // report their own errors when actually opened.
      })
  }, [enabled])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { counts, loaded, refresh }
}

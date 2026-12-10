export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString()
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  return value
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function daysAgoIso(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}

// Adds (or, with a negative count, subtracts) days to an ISO "YYYY-MM-DD"
// date string. Deliberately NOT the local-Date-then-slice approach todayIso()/
// daysAgoIso() above use (new Date(`${value}T00:00:00`) parses as LOCAL
// midnight, but .toISOString() serializes in UTC -- for any timezone ahead
// of UTC, local midnight falls on the PREVIOUS UTC calendar day, so the
// result comes back one day too early, every time, not just near a
// boundary). Parsing and re-serializing entirely in UTC-anchored fields
// (Date.UTC()/getUTCDate()/setUTCDate()) sidesteps the local timezone
// altogether, so this is correct regardless of the caller's offset. Used by
// EssTimesheetPage's "Copy last day"/"Copy last week" to shift a past
// entry's workDate forward to the target date.
export function shiftIsoDate(value: string, days: number): string {
  const [year, month, day] = value.split('-').map(Number)
  const d = new Date(Date.UTC(year, month - 1, day))
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function minutesToHm(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  const h = Math.floor(value / 60)
  const m = value % 60
  if (h === 0) return `${m}m`
  return `${h}h ${m}m`
}

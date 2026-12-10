import { useEffect, useState } from 'react'
import { getErrorMessage } from '../api/client'
import { celebrations } from '../api/profile'
import type { CelebrationEntry, CelebrationsResponse } from '../api/types'
import { Alert } from './Alert'

function Section({ title, entries, describe }: { title: string; entries: CelebrationEntry[]; describe: (c: CelebrationEntry) => string }) {
  if (entries.length === 0) return null
  return (
    <div className="celebrations-section">
      <h3>{title}</h3>
      <ul className="upcoming-list">
        {entries.map((c) => (
          <li key={`${title}-${c.employeeId}`}>
            <strong>{c.name}</strong> &middot; {describe(c)}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Home-page card: only today's birthdays and work anniversaries, and anyone who joined today. Nothing upcoming. */
export function CelebrationsCard() {
  const [data, setData] = useState<CelebrationsResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // 0 and 0 = only today (no look-ahead for birthdays/anniversaries, and only people who joined today).
    celebrations(0, 0)
      .then(setData)
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  // The server already limits to today; filtering again keeps this card honest if that ever changes.
  const isToday = (c: CelebrationEntry) => c.daysAway === 0
  const birthdays = data?.birthdays.filter(isToday) ?? []
  const anniversaries = data?.anniversaries.filter(isToday) ?? []
  const joiners = data?.newJoiners.filter(isToday) ?? []
  const empty = data && birthdays.length + anniversaries.length + joiners.length === 0

  return (
    <div className="card">
      <h2>Celebrations</h2>
      {error && <Alert kind="error">{error}</Alert>}
      {empty && <div className="empty-state">Nothing to celebrate today.</div>}
      {data && (
        <>
          <Section title="Birthdays" entries={birthdays} describe={() => 'Birthday'} />
          <Section
            title="Work anniversaries"
            entries={anniversaries}
            describe={(c) => `${c.years} ${c.years === 1 ? 'year' : 'years'} with us`}
          />
          <Section
            title="Joined today"
            entries={joiners}
            describe={(c) => [c.designationTitle, c.departmentName].filter(Boolean).join(' · ') || 'New joiner'}
          />
        </>
      )}
    </div>
  )
}

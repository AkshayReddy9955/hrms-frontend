import { Fragment, useState } from 'react'
import type { DataQualityReport } from '../api/types'
import { Alert } from './Alert'

function scoreClass(score: number): string {
  if (score >= 90) return 'dq-good'
  if (score >= 70) return 'dq-ok'
  if (score >= 50) return 'dq-warn'
  return 'dq-bad'
}

function ScoreBar({ score }: { score: number }) {
  return (
    <div className="dq-bar" title={`${score}%`}>
      <div className={`dq-bar-fill ${scoreClass(score)}`} style={{ width: `${score}%` }} />
    </div>
  )
}

/**
 * Company-wide profile completeness and data-integrity report
 * (EmployeeDataQualityService), shown on the admin dashboard. The report is
 * loaded by the dashboard (its summary tiles use it too) and passed in.
 */
export function DataQualitySection({ report, error }: { report: DataQualityReport | null; error: string | null }) {
  const [openGap, setOpenGap] = useState<string | null>(null)

  const dist = report?.distribution

  return (
    <section className="dq-section">
      <div className="page-header">
        <h2>Data quality</h2>
        <p>How complete employee profiles are, and records that look wrong. Shows which fields are missing — never their values.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {!report && !error && <div className="empty-state">Loading…</div>}

      {report && dist && (
        <>
          <div className="dashboard-grid">
            <div className="card">
              <h2>Average completeness</h2>
              <div className={`dq-big ${scoreClass(report.averageScore)}`}>{report.averageScore}%</div>
              <ScoreBar score={report.averageScore} />
              <p className="hint">{report.employeeCount} working employees</p>
            </div>
            <div className="card">
              <h2>Distribution</h2>
              <ul className="upcoming-list">
                <li>
                  <span className="dq-dot dq-good" /> 90–100%: <strong>{dist.excellent}</strong>
                </li>
                <li>
                  <span className="dq-dot dq-ok" /> 70–89%: <strong>{dist.good}</strong>
                </li>
                <li>
                  <span className="dq-dot dq-warn" /> 50–69%: <strong>{dist.fair}</strong>
                </li>
                <li>
                  <span className="dq-dot dq-bad" /> Under 50%: <strong>{dist.poor}</strong>
                </li>
              </ul>
            </div>
            <div className="card">
              <h2>By department</h2>
              {report.departments.length === 0 ? (
                <div className="empty-state">No data.</div>
              ) : (
                <ul className="dq-dept-list">
                  {report.departments.map((d) => (
                    <li key={d.departmentName}>
                      <span>
                        {d.departmentName} <span className="hint">({d.employeeCount})</span>
                      </span>
                      <span>{d.averageScore}%</span>
                      <ScoreBar score={d.averageScore} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="card">
            <h2>Most common gaps</h2>
            <p className="hint">Select a field to see who hasn&apos;t filled it in yet.</p>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Fixed by</th>
                    <th>Missing</th>
                    <th style={{ width: '30%' }} />
                  </tr>
                </thead>
                <tbody>
                  {report.fieldGaps
                    .filter((g) => g.missingCount > 0)
                    .map((g) => {
                      const pct = g.applicableCount === 0 ? 0 : Math.round((100 * g.missingCount) / g.applicableCount)
                      const open = openGap === g.key
                      return (
                        <Fragment key={g.key}>
                          <tr
                            className={`dq-gap-row${open ? ' dq-gap-open' : ''}`}
                            tabIndex={0}
                            role="button"
                            aria-expanded={open}
                            onClick={() => setOpenGap(open ? null : g.key)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                setOpenGap(open ? null : g.key)
                              }
                            }}
                          >
                            <td>
                              <span className="dq-chevron" aria-hidden="true">{open ? '▾' : '▸'}</span> {g.label}
                            </td>
                            <td>{g.owner === 'EMPLOYEE' ? 'Employee' : 'HR'}</td>
                            <td>
                              {g.missingCount} of {g.applicableCount} ({pct}%)
                            </td>
                            <td>
                              <ScoreBar score={100 - pct} />
                            </td>
                          </tr>
                          {open && (
                            <tr className="dq-gap-detail">
                              <td colSpan={4}>
                                <strong>{g.missingCount} {g.missingCount === 1 ? 'employee has' : 'employees have'} not filled in {g.label.toLowerCase()}</strong>
                                <ul className="dq-gap-people">
                                  {g.employees.map((e) => (
                                    <li key={e.id}>
                                      <span>{e.name}</span>
                                      <span className="hint">
                                        {e.employeeCode}
                                        {e.departmentName ? ` · ${e.departmentName}` : ''}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                                {g.truncated && <p className="hint">Showing the first {g.employees.length} of {g.missingCount}.</p>}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      )
                    })}
                </tbody>
              </table>
            </div>
            {report.fieldGaps.every((g) => g.missingCount === 0) && <div className="empty-state">No gaps — every profile is complete.</div>}
          </div>

          <div className="card">
            <h2>Records that look wrong</h2>
            {report.issues.length === 0 ? (
              <div className="empty-state">No integrity issues found.</div>
            ) : (
              report.issues.map((issue) => (
                <details key={issue.type} className="dq-issue">
                  <summary>
                    <span className={`badge ${issue.severity === 'HIGH' ? 'badge-rejected' : issue.severity === 'MEDIUM' ? 'badge-pending' : 'badge-neutral'}`}>
                      {issue.severity}
                    </span>{' '}
                    {issue.label} <strong>({issue.count})</strong>
                  </summary>
                  <ul className="upcoming-list">
                    {issue.employees.map((e, idx) => (
                      <li key={`${issue.type}-${e.id}-${idx}`}>
                        {e.name} <span className="hint">{e.employeeCode}</span> — {e.detail}
                      </li>
                    ))}
                    {issue.count > issue.employees.length && (
                      <li className="hint">…and {issue.count - issue.employees.length} more.</li>
                    )}
                  </ul>
                </details>
              ))
            )}
          </div>
        </>
      )}
    </section>
  )
}

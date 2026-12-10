import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { companyOrgChart, myProfile } from '../../api/profile'
import type { OrgChartNode } from '../../api/types'
import { Alert } from '../../components/Alert'
import { Avatar } from '../../components/Avatar'
import { fuzzyMatch } from '../../utils/fuzzy'

// Read-only "who reports to whom" tree for every employee. Backed by
// GET /api/ess/org-chart (EssOrgChartController) -- the whole company as a
// forest, built server-side from Employee.manager. Everything below is
// client-side: expand/collapse, search, and highlighting the signed-in
// employee's own reporting line.

function matches(n: OrgChartNode, q: string): boolean {
  return (
    fuzzyMatch(n.name, q) ||
    fuzzyMatch(n.employeeCode, q) ||
    fuzzyMatch(n.designationTitle, q) ||
    fuzzyMatch(n.departmentName, q)
  )
}

function countDescendants(n: OrgChartNode): number {
  return n.reports.reduce((sum, r) => sum + 1 + countDescendants(r), 0)
}

interface NodeViewProps {
  node: OrgChartNode
  myId: number | null
  lineIds: Set<number>
  expanded: Set<number>
  forcedOpen: Set<number>
  matchIds: Set<number> | null
  onToggle: (id: number) => void
}

function NodeView({ node, myId, lineIds, expanded, forcedOpen, matchIds, onToggle }: NodeViewProps) {
  const hasReports = node.reports.length > 0
  const open = hasReports && (expanded.has(node.id) || forcedOpen.has(node.id))
  const isMe = node.id === myId
  const classes = ['orgtree-card']
  if (isMe) classes.push('orgtree-card-me')
  else if (lineIds.has(node.id)) classes.push('orgtree-card-line')
  if (matchIds && matchIds.has(node.id)) classes.push('orgtree-card-match')
  if (node.employmentStatus === 'EXITED') classes.push('orgtree-card-exited')

  return (
    <li>
      <div className={classes.join(' ')} data-node-id={node.id}>
        <Avatar className="orgtree-avatar" employeeId={node.id} name={node.name} />
        <div className="orgtree-name">{node.name}</div>
        {(isMe || node.employmentStatus === 'EXITED' || node.employmentStatus === 'ON_NOTICE') && (
          <div className="orgtree-badges">
            {isMe && <span className="orgtree-badge">You</span>}
            {node.employmentStatus === 'EXITED' && <span className="orgtree-badge orgtree-badge-muted">Exited</span>}
            {node.employmentStatus === 'ON_NOTICE' && <span className="orgtree-badge orgtree-badge-muted">On notice</span>}
          </div>
        )}
        {node.designationTitle && <div className="orgtree-role">{node.designationTitle}</div>}
        <div className="orgtree-sub">
          {node.employeeCode}
          {node.departmentName && ` · ${node.departmentName}`}
        </div>
        {node.teamLeadName && (
          <div className="orgtree-lead">
            <span className="orgtree-badge orgtree-badge-lead">Team lead</span>
            {node.teamLeadName}
          </div>
        )}
        {hasReports && (
          <button
            type="button"
            className="orgtree-toggle"
            aria-expanded={open}
            aria-label={open ? `Collapse ${node.name}'s reports` : `Expand ${node.name}'s reports`}
            title={`${node.reports.length} direct · ${countDescendants(node)} total`}
            onClick={() => onToggle(node.id)}
          >
            {open ? '−' : '+'} {node.reports.length}
          </button>
        )}
      </div>
      {open && (
        <ul>
          {node.reports.map((r) => (
            <NodeView
              key={r.id}
              node={r}
              myId={myId}
              lineIds={lineIds}
              expanded={expanded}
              forcedOpen={forcedOpen}
              matchIds={matchIds}
              onToggle={onToggle}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

export function EssOrgChartPage() {
  const [roots, setRoots] = useState<OrgChartNode[] | null>(null)
  const [myId, setMyId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [searchParams] = useSearchParams()
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '')
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [zoom, setZoom] = useState(1)
  const viewportRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null)

  useEffect(() => {
    Promise.all([companyOrgChart(), myProfile()])
      .then(([forest, me]) => {
        setRoots(forest)
        setMyId(me.id)
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [])

  // id -> parent id, and id -> node, for walking up from "me" / from matches.
  const { parentOf, byId } = useMemo(() => {
    const parentOf = new Map<number, number | null>()
    const byId = new Map<number, OrgChartNode>()
    const walk = (n: OrgChartNode, parent: number | null) => {
      parentOf.set(n.id, parent)
      byId.set(n.id, n)
      n.reports.forEach((r) => walk(r, n.id))
    }
    roots?.forEach((r) => walk(r, null))
    return { parentOf, byId }
  }, [roots])

  // Ancestors of "me" (the reporting line, root -> my manager), shown as a
  // breadcrumb and kept open so the tree lands on the viewer's own position.
  const lineIds = useMemo(() => {
    const ids = new Set<number>()
    let cur = myId !== null ? parentOf.get(myId) ?? null : null
    while (cur !== null && cur !== undefined) {
      ids.add(cur)
      cur = parentOf.get(cur) ?? null
    }
    return ids
  }, [myId, parentOf])

  const lineChain = useMemo(() => {
    const chain: OrgChartNode[] = []
    let cur = myId !== null ? parentOf.get(myId) ?? null : null
    while (cur !== null && cur !== undefined) {
      const n = byId.get(cur)
      if (n) chain.unshift(n)
      cur = parentOf.get(cur) ?? null
    }
    return chain
  }, [myId, parentOf, byId])

  // Initial open state: roots plus my reporting line (so I can see myself).
  useEffect(() => {
    if (!roots) return
    setExpanded(new Set([...roots.map((r) => r.id), ...lineIds]))
  }, [roots, lineIds])

  const q = query.trim().toLowerCase()
  const { matchIds, forcedOpen } = useMemo(() => {
    if (!q || !roots) return { matchIds: null as Set<number> | null, forcedOpen: new Set<number>() }
    const matchIds = new Set<number>()
    const forcedOpen = new Set<number>()
    byId.forEach((n, id) => {
      if (matches(n, q)) {
        matchIds.add(id)
        let p = parentOf.get(id) ?? null
        while (p !== null && p !== undefined) {
          forcedOpen.add(p)
          p = parentOf.get(p) ?? null
        }
      }
    })
    return { matchIds, forcedOpen }
  }, [q, roots, byId, parentOf])

  // When a search matches, bring the first highlighted card to the centre of
  // the viewport (both axes) so nobody has to scroll to find it. Runs after
  // the render that expanded the branches above the match.
  useEffect(() => {
    if (!matchIds || matchIds.size === 0) return
    const timer = setTimeout(() => {
      const vp = viewportRef.current
      const el = vp?.querySelector('.orgtree-card-match')
      if (!vp || !el) return
      const v = vp.getBoundingClientRect()
      const c = el.getBoundingClientRect()
      vp.scrollTo({
        left: vp.scrollLeft + c.left + c.width / 2 - (v.left + v.width / 2),
        top: vp.scrollTop + c.top + c.height / 2 - (v.top + v.height / 2),
        behavior: 'smooth',
      })
    }, 120)
    return () => clearTimeout(timer)
  }, [matchIds])

  // Land on the signed-in employee's own card once the tree has rendered.
  useEffect(() => {
    if (!roots || myId === null) return
    const vp = viewportRef.current
    const el = vp?.querySelector(`[data-node-id="${myId}"]`)
    if (vp && el) {
      // Centre on my card horizontally but stay at the top, so the people
      // at the head of the tree (CEO / CXOs) are always in view.
      const v = vp.getBoundingClientRect()
      const c = el.getBoundingClientRect()
      vp.scrollLeft += c.left + c.width / 2 - (v.left + v.width / 2)
      vp.scrollTop = 0
    }
    // only on first load of the tree
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roots, myId])

  function onMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button')) return
    const vp = viewportRef.current
    if (!vp) return
    drag.current = { x: e.clientX, y: e.clientY, left: vp.scrollLeft, top: vp.scrollTop }
  }

  function onMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const d = drag.current
    const vp = viewportRef.current
    if (!d || !vp) return
    vp.scrollLeft = d.left - (e.clientX - d.x)
    vp.scrollTop = d.top - (e.clientY - d.y)
  }

  function endDrag() {
    drag.current = null
  }

  function toggle(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function expandAll() {
    setExpanded(new Set(Array.from(byId.values()).filter((n) => n.reports.length > 0).map((n) => n.id)))
  }

  function collapseAll() {
    setExpanded(new Set())
  }

  return (
    <div>
      <div className="page-header">
        <h1>Organization Tree</h1>
        <p>See who reports to whom across the company. Your own position and reporting line are highlighted.</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <div className="card">
        {lineChain.length > 0 && (
          <div className="orgtree-line">
            <span className="orgtree-line-label">Your reporting line:</span>
            {lineChain.map((n) => (
              <span key={n.id} className="orgtree-line-step">
                {n.name}
                <span className="orgtree-line-sep">›</span>
              </span>
            ))}
            <strong>You</strong>
          </div>
        )}

        <div className="orgtree-toolbar">
          <input
            type="search"
            className="orgtree-search"
            placeholder="Search by name, code, designation or department…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="btn btn-secondary btn-sm" onClick={expandAll}>
            Expand all
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={collapseAll}>
            Collapse all
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(1)))}
          >
            −
          </button>
          <span className="orgtree-zoom">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(1)))}
          >
            +
          </button>
        </div>

        {!roots && !error && <div className="empty-state">Loading…</div>}
        {roots && roots.length === 0 && <div className="empty-state">No employees found.</div>}
        {roots && q && matchIds && matchIds.size === 0 && <div className="empty-state">No one matches “{query}”.</div>}

        {roots && roots.length > 0 && (
          <div
            className="orgtree-viewport"
            ref={viewportRef}
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={endDrag}
            onMouseLeave={endDrag}
          >
            <div className="orgtree-canvas" style={{ zoom }}>
              <ul className="orgtree-roots">
                {roots.map((r) => (
                  <NodeView
                    key={r.id}
                    node={r}
                    myId={myId}
                    lineIds={lineIds}
                    expanded={expanded}
                    forcedOpen={forcedOpen}
                    matchIds={matchIds}
                    onToggle={toggle}
                  />
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

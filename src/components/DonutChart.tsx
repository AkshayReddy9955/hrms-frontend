import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export interface DonutSlice {
  key: string
  label: string
  value: number
  color: string
  onClick?: () => void
}

interface DonutChartProps {
  slices: DonutSlice[]
  /** Big number in the middle (defaults to the sum of all slices). */
  centerValue?: ReactNode
  centerLabel?: string
  size?: number
  /** Accessible description of what the chart shows. */
  label: string
  /** Hide the legend when the caller renders its own (e.g. clickable stat tiles). */
  hideLegend?: boolean
}

const R = 40
const CIRC = 2 * Math.PI * R

/**
 * A donut ("pie") chart in plain SVG: slices show a tooltip on hover or
 * keyboard focus, the centre shows the total, the legend lists value and
 * share. Every slice is reachable with Tab, announces "Label: value (share)",
 * and activates with Enter or Space when it is clickable; Escape hides the
 * tooltip.
 */
export function DonutChart({ slices, centerValue, centerLabel, size = 168, label, hideLegend }: DonutChartProps) {
  const visible = slices.filter((s) => s.value > 0)
  const total = visible.reduce((sum, s) => sum + s.value, 0)
  let offset = 0
  const [tip, setTip] = useState<{ slice: DonutSlice; x: number; y: number } | null>(null)

  return (
    <div className="donut">
      <div className="donut-figure" style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" width={size} height={size} role="group" aria-label={label}>
          <circle cx="50" cy="50" r={R} className="donut-track" />
          {total > 0 &&
            visible.map((s) => {
              const length = (s.value / total) * CIRC
              const circle = (
                <circle
                  key={s.key}
                  cx="50"
                  cy="50"
                  r={R}
                  className="donut-slice"
                  pathLength={CIRC}
                  stroke={s.color}
                  strokeDasharray={`${Math.max(length - (visible.length > 1 ? 0.8 : 0), 0)} ${CIRC}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 50 50)"
                  onClick={s.onClick}
                  style={s.onClick ? { cursor: 'pointer' } : undefined}
                  role={s.onClick ? 'button' : 'img'}
                  tabIndex={0}
                  aria-label={`${s.label}: ${s.value} (${Math.round((s.value / total) * 100)}%)`}
                  onMouseEnter={(e) => setTip({ slice: s, x: e.clientX, y: e.clientY })}
                  onMouseMove={(e) => setTip({ slice: s, x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => setTip(null)}
                  onFocus={(e) => {
                    const box = e.currentTarget.getBoundingClientRect()
                    setTip({ slice: s, x: box.left + box.width / 2, y: box.top + box.height / 2 })
                  }}
                  onBlur={() => setTip(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setTip(null)
                    else if (s.onClick && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault()
                      s.onClick()
                    }
                  }}
                />
              )
              offset += length
              return circle
            })}
        </svg>
        <div className="donut-center">
          <span className="donut-center-value">{centerValue ?? total}</span>
          {centerLabel && <span className="donut-center-label">{centerLabel}</span>}
        </div>
        {tip &&
          createPortal(
            <div className="donut-tooltip" style={{ left: tip.x + 14, top: tip.y + 14 }} role="tooltip">
              <span className="donut-swatch" style={{ background: tip.slice.color }} />
              <span className="donut-tooltip-label">{tip.slice.label}</span>
              <span className="donut-tooltip-value">
                {tip.slice.value}
                <span className="donut-legend-pct"> · {Math.round((tip.slice.value / total) * 100)}%</span>
              </span>
            </div>,
            document.body,
          )}
      </div>
      {!hideLegend && (
        <ul className="donut-legend">
          {slices.map((s) => (
            <li key={s.key}>
              <button type="button" className="donut-legend-item" onClick={s.onClick} disabled={!s.onClick}>
                <span className="donut-swatch" style={{ background: s.color }} />
                <span className="donut-legend-label">{s.label}</span>
                <span className="donut-legend-value">
                  {s.value}
                  {total > 0 && <span className="donut-legend-pct"> · {Math.round((s.value / total) * 100)}%</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const PALETTE = ['#4c8bd6', '#2e9d5b', '#e08a1e', '#8b5cf6', '#d9527a', '#14b8a6', '#c2a33a']
const OTHER = '#8b95a5'

/** Turns {label,count} rows into slices: the biggest `max` get their own colour, the rest are folded into "Other". */
export function toSlices(items: Array<{ label: string; count: number }>, opts: { max?: number; labelMap?: Record<string, string>; colors?: Record<string, string> } = {}): DonutSlice[] {
  const max = opts.max ?? 7
  const sorted = [...items].filter((i) => i.count > 0)
  const head = sorted.slice(0, max)
  const rest = sorted.slice(max)
  const slices: DonutSlice[] = head.map((i, idx) => ({
    key: i.label,
    label: opts.labelMap?.[i.label] ?? i.label,
    value: i.count,
    color: opts.colors?.[i.label] ?? PALETTE[idx % PALETTE.length],
  }))
  if (rest.length > 0) {
    slices.push({ key: '__other', label: `Other (${rest.length})`, value: rest.reduce((s, i) => s + i.count, 0), color: OTHER })
  }
  return slices
}

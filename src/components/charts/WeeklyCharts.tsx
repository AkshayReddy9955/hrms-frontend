import { useState } from 'react'

// Small, dependency-free SVG trend charts for the MSS team dashboard (no
// charting library is installed in this project, and this environment's
// package registry access is blocked — see MssDashboardPage.tsx's own
// comment). Deliberately narrow in scope: exactly the two shapes the
// dashboard needs (grouped/reference-line bars, and up-to-two-series
// lines), not a general-purpose charting component. Both share one
// fixed-order categorical palette (never cycled — a given series key always
// gets the same color across every chart on the page) and the same
// axis/gridline/tooltip conventions.

export interface ChartSeries {
  key: string
  label: string
  color: string
  values: number[]
}

const PLOT_WIDTH = 640
const PLOT_HEIGHT = 200
const MARGIN = { top: 12, right: 12, bottom: 28, left: 44 }
const WIDTH = PLOT_WIDTH + MARGIN.left + MARGIN.right
const HEIGHT = PLOT_HEIGHT + MARGIN.top + MARGIN.bottom

function niceMax(rawMax: number): number {
  if (rawMax <= 0) return 4
  const withHeadroom = rawMax * 1.15
  const magnitude = Math.pow(10, Math.floor(Math.log10(withHeadroom)))
  const normalized = withHeadroom / magnitude
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return step * magnitude
}

// Every Nth x-axis label is shown (always the first and last) so labels
// don't collide once there are more than ~8 weeks on screen.
function labelStride(count: number): number {
  if (count <= 8) return 1
  if (count <= 16) return 2
  return 3
}

function Gridlines({ max, formatter }: { max: number; formatter: (v: number) => string }) {
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max)
  return (
    <g>
      {ticks.map((t) => {
        const y = PLOT_HEIGHT - (t / max) * PLOT_HEIGHT
        return (
          <g key={t}>
            <line x1={0} x2={PLOT_WIDTH} y1={y} y2={y} className="chart-gridline" />
            <text x={-8} y={y} className="chart-axis-label" textAnchor="end" dominantBaseline="middle">
              {formatter(t)}
            </text>
          </g>
        )
      })}
      <line x1={0} x2={0} y1={0} y2={PLOT_HEIGHT} className="chart-axis-line" />
      <line x1={0} x2={PLOT_WIDTH} y1={PLOT_HEIGHT} y2={PLOT_HEIGHT} className="chart-axis-line" />
    </g>
  )
}

function XLabels({ weeks }: { weeks: string[] }) {
  const stride = labelStride(weeks.length)
  const step = weeks.length > 1 ? PLOT_WIDTH / (weeks.length - 1) : 0
  return (
    <g>
      {weeks.map((w, i) => {
        if (i % stride !== 0 && i !== weeks.length - 1) return null
        const x = weeks.length > 1 ? i * step : PLOT_WIDTH / 2
        return (
          <text key={w + i} x={x} y={PLOT_HEIGHT + 18} className="chart-axis-label" textAnchor="middle">
            {w}
          </text>
        )
      })}
    </g>
  )
}

export function ChartLegend({ series, referenceLabel }: { series: ChartSeries[]; referenceLabel?: string }) {
  if (series.length < 2 && !referenceLabel) return null
  return (
    <div className="chart-legend">
      {series.map((s) => (
        <span key={s.key} className="chart-legend-item">
          <span className="chart-legend-swatch" style={{ background: s.color }} />
          {s.label}
        </span>
      ))}
      {referenceLabel && (
        <span className="chart-legend-item">
          <span className="chart-legend-swatch chart-legend-swatch-dashed" />
          {referenceLabel}
        </span>
      )}
    </div>
  )
}

interface TooltipState {
  x: number
  y: number
  weekLabel: string
  rows: { label: string; color: string; value: string }[]
}

function Tooltip({ tip }: { tip: TooltipState | null }) {
  if (!tip) return null
  return (
    <div className="chart-tooltip" style={{ left: tip.x, top: tip.y }}>
      <div className="chart-tooltip-title">{tip.weekLabel}</div>
      {tip.rows.map((r) => (
        <div key={r.label} className="chart-tooltip-row">
          <span className="chart-legend-swatch" style={{ background: r.color }} />
          <span>{r.label}</span>
          <strong>{r.value}</strong>
        </div>
      ))}
    </div>
  )
}

interface WeeklyBarChartProps {
  weeks: string[]
  series: ChartSeries[]
  referenceLine?: { label: string; values: number[] }
  valueFormatter?: (v: number) => string
}

/** Grouped bars (1-2 series) with an optional dashed reference/target line overlaid on the same axis — e.g. hours logged vs. a flat expected-hours threshold. */
export function WeeklyBarChart({ weeks, series, referenceLine, valueFormatter = String }: WeeklyBarChartProps) {
  const [tip, setTip] = useState<TooltipState | null>(null)
  const allValues = series.flatMap((s) => s.values).concat(referenceLine?.values ?? [])
  const max = niceMax(Math.max(0, ...allValues))
  const groupWidth = weeks.length > 0 ? PLOT_WIDTH / weeks.length : PLOT_WIDTH
  const barGap = 2
  const barWidth = Math.max(2, (groupWidth - barGap * (series.length + 1)) / Math.max(series.length, 1))

  function showTip(i: number, evt: React.MouseEvent) {
    const rect = (evt.currentTarget as SVGElement).ownerSVGElement?.getBoundingClientRect()
    setTip({
      x: evt.clientX - (rect?.left ?? 0) + 12,
      y: evt.clientY - (rect?.top ?? 0) - 8,
      weekLabel: weeks[i],
      rows: series.map((s) => ({ label: s.label, color: s.color, value: valueFormatter(s.values[i] ?? 0) })),
    })
  }

  return (
    <div className="chart-wrap">
      <ChartLegend series={series} referenceLabel={referenceLine?.label} />
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="chart-svg" role="img">
        <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
          <Gridlines max={max} formatter={valueFormatter} />
          {weeks.map((w, i) => {
            const groupX = i * groupWidth
            return (
              <g key={w + i} onMouseMove={(e) => showTip(i, e)} onMouseLeave={() => setTip(null)}>
                <rect x={groupX} y={0} width={groupWidth} height={PLOT_HEIGHT} fill="transparent" />
                {series.map((s, si) => {
                  const v = s.values[i] ?? 0
                  const h = (v / max) * PLOT_HEIGHT
                  const x = groupX + barGap + si * (barWidth + barGap)
                  return (
                    <rect
                      key={s.key}
                      x={x}
                      y={PLOT_HEIGHT - h}
                      width={barWidth}
                      height={h}
                      rx={3}
                      fill={s.color}
                    />
                  )
                })}
              </g>
            )
          })}
          {referenceLine &&
            weeks.length > 0 &&
            (() => {
              const step = weeks.length > 1 ? PLOT_WIDTH / (weeks.length - 1) : 0
              const points = referenceLine.values
                .map((v, i) => {
                  const x = weeks.length > 1 ? i * step : PLOT_WIDTH / 2
                  const y = PLOT_HEIGHT - (v / max) * PLOT_HEIGHT
                  return `${x},${y}`
                })
                .join(' ')
              return <polyline points={points} className="chart-reference-line" fill="none" />
            })()}
          <XLabels weeks={weeks} />
        </g>
      </svg>
      <Tooltip tip={tip} />
    </div>
  )
}

interface WeeklyLineChartProps {
  weeks: string[]
  series: ChartSeries[]
  valueFormatter?: (v: number) => string
}

/** Up to two line series sharing one y-axis (e.g. submitted vs. decided volume per week). */
export function WeeklyLineChart({ weeks, series, valueFormatter = String }: WeeklyLineChartProps) {
  const [tip, setTip] = useState<TooltipState | null>(null)
  const allValues = series.flatMap((s) => s.values)
  const max = niceMax(Math.max(0, ...allValues))
  const step = weeks.length > 1 ? PLOT_WIDTH / (weeks.length - 1) : 0

  function xAt(i: number) {
    return weeks.length > 1 ? i * step : PLOT_WIDTH / 2
  }
  function yAt(v: number) {
    return PLOT_HEIGHT - (v / max) * PLOT_HEIGHT
  }

  function showTip(i: number, evt: React.MouseEvent) {
    const rect = (evt.currentTarget as SVGElement).ownerSVGElement?.getBoundingClientRect()
    setTip({
      x: evt.clientX - (rect?.left ?? 0) + 12,
      y: evt.clientY - (rect?.top ?? 0) - 8,
      weekLabel: weeks[i],
      rows: series.map((s) => ({ label: s.label, color: s.color, value: valueFormatter(s.values[i] ?? 0) })),
    })
  }

  return (
    <div className="chart-wrap">
      <ChartLegend series={series} />
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="chart-svg" role="img">
        <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
          <Gridlines max={max} formatter={valueFormatter} />
          {series.map((s) => (
            <polyline
              key={s.key}
              points={s.values.map((v, i) => `${xAt(i)},${yAt(v)}`).join(' ')}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {weeks.map((w, i) => (
            <g key={w + i}>
              <rect
                x={xAt(i) - PLOT_WIDTH / Math.max(weeks.length, 1) / 2}
                y={0}
                width={PLOT_WIDTH / Math.max(weeks.length, 1)}
                height={PLOT_HEIGHT}
                fill="transparent"
                onMouseMove={(e) => showTip(i, e)}
                onMouseLeave={() => setTip(null)}
              />
              {series.map((s) => (
                <circle key={s.key} cx={xAt(i)} cy={yAt(s.values[i] ?? 0)} r={3} fill={s.color} pointerEvents="none" />
              ))}
            </g>
          ))}
          <XLabels weeks={weeks} />
        </g>
      </svg>
      <Tooltip tip={tip} />
    </div>
  )
}

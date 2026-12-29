import { useMemo, useState } from 'react'
import type { Simulation } from '../model'
import { eurKg } from '../format'

const TONE: Record<string, string> = {
  fob: '#b84a27',
  ocean: '#1f5f73',
  cold: '#6d8790',
  border: '#a67c2d',
  wc: '#3d4f57',
  margin: '#8a3a22',
}

interface Step {
  key: string
  label: string
  direct: number
  hub: number
  directStart: number
  hubStart: number
}

export function CostChart({ sim }: { sim: Simulation }) {
  const [hover, setHover] = useState<string | null>(null)
  const steps = useMemo(() => stack(sim.direct.chart), [sim])
  const logistics = useMemo(
    () => stack(sim.direct.chart.filter((row) => row.key !== 'fob')),
    [sim],
  )
  const active = sim.direct.chart.find((s) => s.key === hover) ?? null

  return (
    <figure className="chart">
      <figcaption>
        <p className="kicker">Cost waterfall</p>
        <h2>What builds one saleable kilo</h2>
        <p>
          Each step is shown per shipped kilo, then spoilage is folded in so the
          stack equals landed cost per saleable kilo. {sim.dutyNote}.
        </p>
      </figcaption>

      <Waterfall
        steps={steps}
        max={Math.max(sim.direct.landedPerSaleableKg, sim.hub.landedPerSaleableKg)}
        hover={hover}
        onHover={setHover}
        label="Full landed-cost waterfall"
      />
      <p className="zoom-label">Logistics, compliance, cash and hub margin, magnified</p>
      <Waterfall
        steps={logistics}
        max={Math.max(
          ...logistics.flatMap((s) => [s.directStart + s.direct, s.hubStart + s.hub]),
          0.01,
        )}
        hover={hover}
        onHover={setHover}
        label="Magnified logistics waterfall"
      />

      <div className="chart-readout">
        {active ? (
          <>
            <strong>{active.label}</strong>
            <span>
              Direct {eurKg(active.direct)} · Hub {eurKg(active.hub)}
            </span>
          </>
        ) : (
          <>
            <strong>Hover a step</strong>
            <span>
              Direct lands at {eurKg(sim.direct.landedPerSaleableKg)}. Hub lands
              at {eurKg(sim.hub.landedPerSaleableKg)}.
            </span>
          </>
        )}
      </div>
    </figure>
  )
}

function stack(rows: Simulation['direct']['chart']): Step[] {
  let d = 0
  let h = 0
  return rows.map((row) => {
    const step = {
      key: row.key,
      label: row.label,
      direct: row.direct,
      hub: row.hub,
      directStart: d,
      hubStart: h,
    }
    d += row.direct
    h += row.hub
    return step
  })
}

function Waterfall({
  steps,
  max,
  hover,
  onHover,
  label,
}: {
  steps: Step[]
  max: number
  hover: string | null
  onHover: (key: string | null) => void
  label: string
}) {
  const w = 720
  const h = 250
  const pad = { l: 36, r: 12, t: 16, b: 42 }
  const plotW = w - pad.l - pad.r
  const plotH = h - pad.t - pad.b
  const groupW = plotW / Math.max(steps.length, 1)
  const barW = Math.min(22, groupW * 0.28)
  const y = (v: number) => pad.t + plotH - (v / max) * plotH

  return (
    <svg
      className="waterfall"
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={label}
      onMouseLeave={() => onHover(null)}
      onPointerLeave={() => onHover(null)}
    >
      {[0, 0.5, 1].map((t) => {
        const val = max * (1 - t)
        const yy = pad.t + t * plotH
        return (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={yy} y2={yy} className="grid" />
            <text x={pad.l - 6} y={yy + 3} textAnchor="end" className="axis">
              {val.toFixed(1)}
            </text>
          </g>
        )
      })}
      {steps.map((step, i) => {
        const cx = pad.l + groupW * i + groupW / 2
        const dTop = y(step.directStart + step.direct)
        const dBot = y(step.directStart)
        const hTop = y(step.hubStart + step.hub)
        const hBot = y(step.hubStart)
        const lit = hover === null || hover === step.key
        return (
          <g
            key={step.key}
            className={lit ? 'lit' : 'dim'}
            onMouseEnter={() => onHover(step.key)}
            onClick={() => onHover(step.key)}
          >
            <rect
              x={cx - barW - 2}
              y={Math.min(dTop, dBot)}
              width={barW}
              height={Math.max(1.5, Math.abs(dBot - dTop))}
              fill={TONE[step.key]}
            />
            <rect
              x={cx + 2}
              y={Math.min(hTop, hBot)}
              width={barW}
              height={Math.max(1.5, Math.abs(hBot - hTop))}
              fill={TONE[step.key]}
              opacity={0.5}
            />
            <text x={cx} y={h - 16} textAnchor="middle" className="step-label">
              {shortLabel(step.label)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function shortLabel(label: string): string {
  if (label.startsWith('FOB')) return 'FOB'
  if (label.startsWith('Ocean')) return 'Freight'
  if (label.startsWith('Inland')) return label.includes('cold') ? 'Cold chain' : 'Warehouse'
  if (label.startsWith('BCP')) return 'Border'
  if (label.startsWith('Working')) return 'Cash & spoil'
  return 'Hub margin'
}

import { useMemo, useState, type MouseEvent } from 'react'
import type { Simulation } from '../model'
import { eurKg, mt } from '../format'

export function BreakEvenChart({ sim }: { sim: Simulation }) {
  const [hoverMt, setHoverMt] = useState<number | null>(null)
  const w = 720
  const h = 340
  const pad = { l: 46, r: 22, t: 28, b: 42 }
  const minX = 5
  const maxX = 240
  const ys = sim.curve.flatMap((p) => [p.direct, p.hub])
  const minY = Math.min(...ys) * 0.96
  const maxY = Math.max(...ys) * 1.04
  const x = (mtVal: number) =>
    pad.l + ((mtVal - minX) / (maxX - minX)) * (w - pad.l - pad.r)
  const y = (v: number) =>
    pad.t + (1 - (v - minY) / (maxY - minY || 1)) * (h - pad.t - pad.b)

  const path = (key: 'direct' | 'hub') =>
    sim.curve
      .map(
        (p, i) =>
          `${i === 0 ? 'M' : 'L'} ${x(p.mt).toFixed(1)} ${y(p[key]).toFixed(1)}`,
      )
      .join(' ')

  const focus = useMemo(() => {
    const target = hoverMt ?? sim.inputs.annualMt
    return sim.curve.reduce((best, p) =>
      Math.abs(p.mt - target) < Math.abs(best.mt - target) ? p : best,
    )
  }, [hoverMt, sim])

  const be = sim.breakEvenMt

  function onMove(event: MouseEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const px = ((event.clientX - rect.left) / rect.width) * w
    const ratio = (px - pad.l) / (w - pad.l - pad.r)
    const mtVal = minX + Math.min(1, Math.max(0, ratio)) * (maxX - minX)
    setHoverMt(mtVal)
  }

  return (
    <figure className="chart">
      <figcaption>
        <p className="kicker">Break-even curve</p>
        <h2>Volume is the lever that flips the route</h2>
        <p>
          Direct cost falls as containers fill, then steps when another container
          opens. The hub line stays almost flat.
        </p>
      </figcaption>

      <svg
        className="curve"
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label="Break-even volume curve"
        onMouseMove={onMove}
        onMouseLeave={() => setHoverMt(null)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = minY + (maxY - minY) * (1 - t)
          const yy = pad.t + t * (h - pad.t - pad.b)
          return (
            <g key={t}>
              <line x1={pad.l} x2={w - pad.r} y1={yy} y2={yy} className="grid" />
              <text x={pad.l - 8} y={yy + 4} textAnchor="end" className="axis">
                {val.toFixed(1)}
              </text>
            </g>
          )
        })}
        {[5, 44, 110, 180, 240].map((tick) => (
          <text key={tick} x={x(tick)} y={h - 14} textAnchor="middle" className="axis">
            {tick}
          </text>
        ))}
        <path d={path('hub')} className="line hub" />
        <path d={path('direct')} className="line direct" />
        {be !== null && (
          <g>
            <line
              x1={x(be)}
              x2={x(be)}
              y1={pad.t}
              y2={h - pad.b}
              className="be-line"
            />
            <text x={Math.min(x(be) + 8, w - 120)} y={pad.t + 14} className="callout">
              Crossover {mt(be)}
            </text>
          </g>
        )}
        <line
          className="crosshair"
          x1={x(focus.mt)}
          x2={x(focus.mt)}
          y1={pad.t}
          y2={h - pad.b}
        />
        <line
          className="crosshair"
          x1={pad.l}
          x2={w - pad.r}
          y1={y(focus.direct)}
          y2={y(focus.direct)}
        />
        <circle cx={x(focus.mt)} cy={y(focus.direct)} r="4.5" className="dot direct" />
        <circle cx={x(focus.mt)} cy={y(focus.hub)} r="4.5" className="dot hub" />
      </svg>

      <div className="chart-readout">
        <strong>
          {mt(focus.mt, 0)} · Direct {eurKg(focus.direct)} · Hub {eurKg(focus.hub)}
        </strong>
        <span>
          {be === null
            ? 'Direct does not win inside 5–240 MT on these levers.'
            : `Break-even ${mt(be)}. Hover the curve for a crosshair.`}
        </span>
      </div>
    </figure>
  )
}

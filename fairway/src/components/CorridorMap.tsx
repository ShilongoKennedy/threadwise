import { memo, startTransition, useEffect, useMemo, useRef, useState } from 'react'
import { dropPoint, riskLabel, voyageStages, type Incoterm, type RouteId, type Simulation } from '../model'
import { destinationById, hubById, kmBetween, originById } from '../lanes'
import { landFill, projector, type DrawnCountry, type LonLat } from '../chartView'
import { requestChart } from '../chartClient'
import type { ChartResult } from '../chartWorker'
import { eur, eurKg, num } from '../format'
import { VehicleMark, type VehicleKind } from './Vehicle'

const WIDTH = 1400
const HEIGHT = 860

interface Stop {
  id: string
  name: string
  place: string
  lon: number
  lat: number
  days: { direct: number; hub: number }
  note: string
  cost: number
}

interface Props {
  sim: Simulation
  route: RouteId
  onRoute: (route: RouteId) => void
  incoterm: Incoterm
  variant?: 'poster' | 'working' | 'cinema'
  voyage?: number
  onVoyage?: (place: (t: number) => void) => void
}

function loadPlace(sim: Simulation) {
  const origin = originById(sim.inputs.origin)
  if (sim.inputs.haul === 'air') return origin.airport
  if (sim.inputs.haul === 'road') return origin.plant
  return origin.port
}

function dropPlace(sim: Simulation) {
  return dropPoint(sim.inputs)
}

function stopsFor(sim: Simulation, route: RouteId, mid: LonLat): Stop[] {
  const origin = originById(sim.inputs.origin)
  const hub = hubById(sim.inputs.hub)
  const load = loadPlace(sim)
  const drop = dropPlace(sim)
  const laneEnd =
    sim.inputs.haul === 'ocean' && route === 'hub' ? hub.port : drop
  const directDays = sim.doorToDoorDays.direct
  const hubDays = sim.doorToDoorDays.hub
  const laneName =
    sim.inputs.haul === 'air' ? 'Air lane' : sim.inputs.haul === 'road' ? 'Road lane' : 'Sea lane'
  return [
    {
      id: 'origin',
      name: origin.plant.name,
      place: 'Origin plant',
      lon: origin.plant.lon,
      lat: origin.plant.lat,
      days: { direct: 0, hub: 0 },
      note: 'Inland movement and export papers sit before the load point, except under EXW.',
      cost: sim.originPerCont,
    },
    {
      id: 'load',
      name: load.name,
      place:
        sim.inputs.haul === 'air'
          ? 'Origin airport'
          : sim.inputs.haul === 'road'
            ? 'Origin gate'
            : 'Load port',
      lon: load.lon,
      lat: load.lat,
      days: { direct: 1, hub: 1 },
      note: 'FOB and CIF risk both pass when the goods leave the seller’s control here.',
      cost: sim.freightPerCont,
    },
    {
      id: 'lane',
      name: laneName,
      place: `${load.name} → ${laneEnd.name}`,
      lon: mid.lon,
      lat: mid.lat,
      days: { direct: Math.max(2, directDays / 2), hub: Math.max(2, hubDays / 2) },
      note: sim.workbook
        ? 'ONE 40ft HC reefer proxy, South Africa → Rotterdam, USD 4,800 plus surcharges.'
        : 'Planning freight for the selected haul, container and congestion case.',
      cost: sim.freightPerCont,
    },
    {
      id: 'hub',
      name: hub.name,
      place: 'Hub and EU entry',
      lon: hub.port.lon,
      lat: hub.port.lat,
      days: {
        direct: Math.max(3, directDays - 4),
        hub: Math.max(4, hubDays - 3),
      },
      note: 'Direct treats the hub as a transit call. The hub clears, holds and resells.',
      cost: sim.destPerCont,
    },
    {
      id: 'destination',
      name: drop.name,
      place: 'Destination',
      lon: drop.lon,
      lat: drop.lat,
      days: { direct: directDays, hub: hubDays },
      note: 'Final delivery into the buyer’s warehouse.',
      cost: sim.destPerCont,
    },
  ]
}

function riskStop(incoterm: Incoterm): string {
  if (incoterm === 'EXW Windhoek') return 'origin'
  if (incoterm === 'DDP Helsinki') return 'destination'
  return 'load'
}

interface ProjectedVoyage {
  points: { x: number; y: number }[]
  lengths: number[]
  total: number
}

function projectVoyage(
  points: LonLat[],
  project: (lon: number, lat: number) => { x: number; y: number },
): ProjectedVoyage {
  const projected = points.map((point) => project(point.lon, point.lat))
  const lengths = [0]
  for (let i = 1; i < projected.length; i += 1) {
    lengths.push(
      lengths[i - 1] + Math.hypot(projected[i].x - projected[i - 1].x, projected[i].y - projected[i - 1].y),
    )
  }
  return { points: projected, lengths, total: lengths[lengths.length - 1] || 1 }
}

function pointAlongProjected(voyage: ProjectedVoyage, t: number): { x: number; y: number; nx: number; ny: number } {
  const { points, lengths, total } = voyage
  if (points.length === 0) return { x: 0, y: 0, nx: 1, ny: 0 }
  if (points.length === 1 || t <= 0) {
    const next = points[1] ?? points[0]
    return { x: points[0].x, y: points[0].y, nx: next.x, ny: next.y }
  }
  const target = Math.min(1, t) * total
  let lo = 1
  let hi = lengths.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (lengths[mid] < target) lo = mid + 1
    else hi = mid
  }
  const index = Math.max(1, lo)
  const span = lengths[index] - lengths[index - 1] || 1
  const f = Math.min(1, Math.max(0, (target - lengths[index - 1]) / span))
  const a = points[index - 1]
  const b = points[index]
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    nx: b.x,
    ny: b.y,
  }
}

function nearestFraction(points: LonLat[], target: LonLat, lengths: number[], total: number) {
  if (points.length === 0) return 0
  let best = 0
  let bestD = Infinity
  for (let i = 0; i < points.length; i += 1) {
    const d = Math.hypot(points[i].lon - target.lon, points[i].lat - target.lat)
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  return (lengths[best] ?? 0) / (total || 1)
}

function voyageKm(points: LonLat[]) {
  const km = [0]
  for (let i = 1; i < points.length; i += 1) {
    km.push(
      km[i - 1] +
        kmBetween(
          { name: '', lon: points[i - 1].lon, lat: points[i - 1].lat },
          { name: '', lon: points[i].lon, lat: points[i].lat },
        ),
    )
  }
  return { km, total: km[km.length - 1] || 0 }
}

function voyageMarks(points: LonLat[], sim: Simulation, route: RouteId) {
  const projected = points
  const lengths = [0]
  for (let i = 1; i < projected.length; i += 1) {
    lengths.push(lengths[i - 1] + Math.hypot(projected[i].lon - projected[i - 1].lon, projected[i].lat - projected[i - 1].lat))
  }
  const total = lengths[lengths.length - 1] || 1
  const load = loadPlace(sim)
  const hub = hubById(sim.inputs.hub).port
  return {
    loadT: nearestFraction(points, load, lengths, total),
    hubT: nearestFraction(points, hub, lengths, total),
    dropT: nearestFraction(points, dropPlace(sim), lengths, total),
    route,
  }
}

function vehicleAt(t: number, sim: Simulation, route: RouteId, marks: { loadT: number; hubT: number }): VehicleKind {
  const haul = sim.inputs.haul
  if (haul === 'road') return t > 0.88 ? 'last' : 'truck'
  if (t < Math.max(0.02, marks.loadT - 0.01)) return 'truck'
  if (haul === 'air') return t > 0.9 ? 'last' : 'air'
  const feederAt = route === 'hub' ? Math.max(marks.hubT, 0.72) : 0.86
  if (t >= feederAt) return sim.inputs.lastMile === 'truck' ? 'last' : 'feeder'
  return 'ship'
}

function legName(kind: VehicleKind, sim: Simulation) {
  if (kind === 'truck') return sim.inputs.product && productCold(sim) ? 'Inland reefer' : 'Inland haul'
  if (kind === 'air') return 'Air freight'
  if (kind === 'feeder') return 'Feeder vessel'
  if (kind === 'last') return 'Last mile'
  return 'Sea freight'
}

function productCold(sim: Simulation) {
  return sim.inputs.mode !== 'Ambient'
}

function runningCost(sim: Simulation, route: RouteId, t: number) {
  const stages = voyageStages(sim, route)
  let running = 0
  for (let index = 0; index < stages.length; index += 1) {
    const start = index / stages.length
    const local = Math.min(1, Math.max(0, (t - start) * stages.length))
    running += stages[index].perKg * local
  }
  return running
}

function voyageEvent(t: number, sim: Simulation, route: RouteId, marks: { loadT: number; hubT: number; dropT: number }) {
  const load = loadPlace(sim)
  const drop = dropPlace(sim)
  const hub = hubById(sim.inputs.hub)
  if (t + 0.01 < marks.loadT) return `Inland to ${load.name}`
  if (Math.abs(t - marks.loadT) < 0.045) return `Port call · ${load.name}`
  if ((route === 'hub' || sim.workbook) && Math.abs(t - marks.hubT) < 0.05) {
    return `Border and duty · ${hub.name} · ${sim.dutyNote}`
  }
  if (t > 0.94) return `Port call · ${drop.name}`
  if (sim.inputs.delayRisk >= 0.015) {
    const left = Math.max(0, sim.shelfLife - t * sim.doorToDoorDays[route])
    return `Shelf clock · ${Math.round(left)} days left`
  }
  return sim.coldTarget
}

function toPath(
  points: LonLat[],
  project: (lon: number, lat: number) => { x: number; y: number },
): string {
  return points
    .map((point, index) => {
      const p = project(point.lon, point.lat)
      return `${index === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    })
    .join(' ')
}

function labelShift(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
): { transform: string } {
  const nearRight = x > width * 0.78
  const nearLeft = x < width * 0.16
  const nearTop = y < height * 0.14
  const nearBottom = y > height * 0.86
  if (id === 'origin') {
    return { transform: `translate(${nearRight ? 'calc(-100% - 10px)' : '12px'}, ${nearBottom ? '-22px' : '16px'})` }
  }
  if (id === 'load') {
    return { transform: `translate(${nearLeft ? '12px' : 'calc(-100% - 10px)'}, ${nearBottom ? '-52px' : '18px'})` }
  }
  if (id === 'lane') {
    return { transform: `translate(${nearLeft ? '14px' : 'calc(-100% - 18px)'}, -28px)` }
  }
  if (id === 'hub') {
    return { transform: `translate(${nearRight ? 'calc(-100% - 8px)' : '-36%'}, ${nearTop ? '14px' : '-26px'})` }
  }
  return { transform: `translate(${nearRight ? 'calc(-100% - 8px)' : '-70%'}, ${nearTop ? '14px' : '-26px'})` }
}

export const CorridorMap = memo(function CorridorMap({
  sim,
  route,
  onRoute,
  incoterm,
  variant = 'working',
  voyage,
  onVoyage,
}: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const camera = useRef<HTMLDivElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  const chartCanvas = useRef<HTMLCanvasElement>(null)
  const traveled = useRef<SVGPathElement>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const ship = useRef<SVGGElement>(null)
  const wake = useRef<SVGPathElement>(null)
  const callout = useRef<HTMLDivElement>(null)
  const origin = originById(sim.inputs.origin)
  const dest = destinationById(sim.inputs.destination)

  const [drawn, setDrawn] = useState<ChartResult | null>(null)
  const [chromeOn, setChromeOn] = useState(variant !== 'cinema')
  useEffect(() => {
    const node = stage.current
    if (!node) return
    let timer = 0
    const sync = () => {
      const rect = node.getBoundingClientRect()
      const width = Math.max(320, Math.round(rect.width))
      const height = Math.max(220, Math.round(rect.height))
      setSize((prev) =>
        prev && Math.abs(prev.width - width) < 8 && Math.abs(prev.height - height) < 8
          ? prev
          : { width, height },
      )
    }
    sync()
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(sync, 80)
    })
    observer.observe(node)
    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    if (!size) return
    let live = true
    const zoom = variant === 'cinema' ? 1.36 : 1
    requestChart({
      inputs: sim.inputs,
      route,
      width: Math.round(size.width * zoom),
      height: Math.round(size.height * zoom),
      paintLanes: variant === 'cinema',
    }).then((result) => {
      if (!live) return
      const canvas = chartCanvas.current
      const bitmap = result.bitmap
      const commit = () => {
        if (!live) return
        startTransition(() => setDrawn(result))
        requestAnimationFrame(() => {
          if (live) window.dispatchEvent(new Event('fairway-chart-ready'))
        })
      }
      const paint = () => {
        if (!live) return
        if (canvas && bitmap && canvas.width === result.width && canvas.height === result.height) {
          canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
        }
        requestAnimationFrame(() => {
          const idle = window.requestIdleCallback
          if (idle) idle.call(window, commit, { timeout: 180 })
          else window.setTimeout(commit, 0)
        })
      }
      requestAnimationFrame(paint)
    })
    return () => {
      live = false
    }
  }, [sim, route, size, variant])

  useEffect(() => {
    if (!drawn || variant !== 'cinema') return
    const frame = requestAnimationFrame(() => setChromeOn(true))
    return () => cancelAnimationFrame(frame)
  }, [drawn, variant])

  const chartW = drawn?.width ?? size?.width ?? WIDTH
  const chartH = drawn?.height ?? size?.height ?? HEIGHT
  const stops = useMemo(() => {
    const voyage = drawn?.voyagePoints ?? []
    const mid = voyage[Math.floor(voyage.length * 0.38)] ?? {
      lon: (loadPlace(sim).lon + dropPlace(sim).lon) / 2,
      lat: (loadPlace(sim).lat + dropPlace(sim).lat) / 2,
    }
    return stopsFor(sim, route, mid)
  }, [sim, route, drawn])
  const riskId =
    riskStop(incoterm) === 'load' &&
    stops[0].lon === stops[1].lon &&
    stops[0].lat === stops[1].lat
      ? 'origin'
      : riskStop(incoterm)
  const activeId = picked ?? riskId
  const active = stops.find((stop) => stop.id === activeId) ?? stops[1]

  const chart = useMemo(() => {
    const project = drawn
      ? projector(drawn.mercWest, drawn.mercEast, drawn.mercSouth, drawn.mercNorth, chartW, chartH)
      : (lon: number, lat: number) => ({ x: ((lon + 180) / 360) * chartW, y: ((90 - lat) / 180) * chartH })
    return {
      lands: (drawn?.lands ?? []) as DrawnCountry[],
      grid: drawn?.grid ?? [],
      project,
      inlandPath: drawn?.inlandPath ?? '',
      directPath: drawn?.directPath ?? '',
      hubPath: drawn?.hubPath ?? '',
      onwardPath: drawn?.onwardPath ?? '',
      channels: drawn?.channels ?? [],
      voyagePoints: drawn?.voyagePoints ?? [],
      projected: projectVoyage(
        drawn?.voyagePoints ?? [],
        drawn
          ? projector(drawn.mercWest, drawn.mercEast, drawn.mercSouth, drawn.mercNorth, chartW, chartH)
          : (lon: number, lat: number) => ({ x: ((lon + 180) / 360) * chartW, y: ((90 - lat) / 180) * chartH }),
      ),
      marks: voyageMarks(drawn?.voyagePoints ?? [], sim, route),
      km: voyageKm(drawn?.voyagePoints ?? []),
    }
  }, [drawn, chartW, chartH, route, sim])

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let lastWake = -1
    let cardW = 228
    let cardH = 96
    let cardStamp = ''
    const place = (t: number) => {
      const p = pointAlongProjected(chart.projected, t)
      const lookT = t < 0.985 ? Math.min(1, t + 0.016) : Math.max(0, t - 0.016)
      const look = pointAlongProjected(chart.projected, lookT)
      const deg =
        t < 0.985
          ? (Math.atan2(look.y - p.y, look.x - p.x) * 180) / Math.PI
          : (Math.atan2(p.y - look.y, p.x - look.x) * 180) / Math.PI
      const stageWidth = size?.width ?? chartW
      const scale =
        variant === 'cinema'
          ? Math.max(stageWidth < 520 ? 1.02 : 1.16, Math.min(1.48, stageWidth / 640))
          : (stageWidth / 1400) * 2.1
      const kind = vehicleAt(t, sim, route, chart.marks)
      ship.current?.setAttribute('data-kind', kind)
      ship.current?.setAttribute(
        'transform',
        `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(${scale.toFixed(3)})`,
      )
      const card = callout.current
      if (card) {
        const km = chart.km.total * Math.min(1, Math.max(0, t))
        const day = t * sim.doorToDoorDays[route]
        const leg = card.querySelector('[data-leg]')
        const meta = card.querySelector('[data-meta]')
        const cost = card.querySelector('[data-cost]')
        const event = card.querySelector('[data-event]')
        if (leg) leg.textContent = legName(kind, sim)
        if (meta) meta.textContent = `Day ${day.toFixed(1)} · ${Math.round(km).toLocaleString('en-IE')} km`
        if (cost) cost.textContent = `${sim.coldTarget} · ${eurKg(runningCost(sim, route, t))}`
        if (event) event.textContent = voyageEvent(t, sim, route, chart.marks)
        const stamp = `${leg?.textContent}|${meta?.textContent}|${cost?.textContent}|${event?.textContent}`
        if (stamp !== cardStamp) {
          cardStamp = stamp
          cardW = card.offsetWidth || cardW
          cardH = card.offsetHeight || cardH
        }
      }
      if (traveled.current) traveled.current.style.strokeDashoffset = String(1 - Math.min(1, Math.max(0, t)))
      if (variant === 'cinema') {
        const stageW = size?.width ?? chartW
        const stageH = size?.height ?? chartH
        const fit = stageW / chartW
        let transform = `scale(${fit.toFixed(4)})`
        if (!reduce) {
          let tx = stageW * 0.48 - p.x
          let ty = stageH * 0.5 - p.y
          const minTx = Math.min(0, stageW - chartW)
          const minTy = Math.min(0, stageH - chartH)
          tx = Math.min(0, Math.max(minTx, tx))
          ty = Math.min(0, Math.max(minTy, ty))
          const marginX = Math.max(72, Math.min(120, stageW * 0.16))
          const marginY = Math.max(88, Math.min(128, stageH * 0.2))
          let screenX = p.x + tx
          let screenY = p.y + ty
          if (screenX < marginX) tx += marginX - screenX
          if (screenX > stageW - marginX) tx -= screenX - (stageW - marginX)
          if (screenY < marginY) ty += marginY - screenY
          if (screenY > stageH - marginY) ty -= screenY - (stageH - marginY)
          screenX = p.x + tx
          screenY = p.y + ty
          if (screenX < marginX) tx += marginX - screenX
          if (screenX > stageW - marginX) tx -= screenX - (stageW - marginX)
          if (screenY < marginY) ty += marginY - screenY
          if (screenY > stageH - marginY) ty -= screenY - (stageH - marginY)
          transform = `translate3d(${(Math.round(tx * 2) / 2).toFixed(1)}px, ${(Math.round(ty * 2) / 2).toFixed(1)}px, 0)`
        }
        if (camera.current && camera.current.style.transform !== transform) {
          camera.current.style.transform = transform
        }
        if (lens.current && lens.current.style.transform !== transform) {
          lens.current.style.transform = transform
        }
        const card = callout.current
        if (card) {
          const moved = /translate3d\(([-\d.]+)px,\s*([-\d.]+)px/.exec(transform)
          const scaled = /scale\(([-\d.]+)\)/.exec(transform)
          const fit = moved ? 1 : scaled ? Number(scaled[1]) : 1
          const tx = moved ? Number(moved[1]) : 0
          const ty = moved ? Number(moved[2]) : 0
          const sx = p.x * fit + tx
          const sy = p.y * fit + ty
          const stageW = size?.width ?? chartW
          const stageH = size?.height ?? chartH
          const halfW = (kind === 'air' ? 40 : kind === 'feeder' ? 30 : kind === 'last' ? 28 : kind === 'truck' ? 36 : 40) * scale
          const halfH = (kind === 'air' ? 22 : 12) * scale
          const reach = Math.hypot(halfW, halfH) + 14
          const spots: [number, number, string][] = [
            [sx + reach, sy - cardH - 18, 'right'],
            [sx - cardW - reach, sy - cardH - 18, 'left'],
            [sx + reach, sy + 18, 'right'],
            [sx - cardW - reach, sy + 18, 'left'],
            [sx - cardW / 2, sy - cardH - reach, 'above'],
            [sx - cardW / 2, sy + reach, 'below'],
          ]
          const clearOfVehicle = (left: number, top: number) =>
            left + cardW < sx - halfW - 8 ||
            left > sx + halfW + 8 ||
            top + cardH < sy - halfH - 8 ||
            top > sy + halfH + 8
          const insideStage = (left: number, top: number) =>
            left >= 10 && top >= 10 && left + cardW <= stageW - 10 && top + cardH <= stageH - 10
          const fitSpot =
            spots.find(([left, top]) => insideStage(left, top) && clearOfVehicle(left, top)) ??
            spots.find(([left, top]) => insideStage(left, top)) ??
            spots[0]
          const left = Math.min(stageW - cardW - 10, Math.max(10, fitSpot[0]))
          const top = Math.min(stageH - cardH - 10, Math.max(10, fitSpot[1]))
          card.style.left = `${left}px`
          card.style.top = `${top}px`
          card.dataset.side = fitSpot[2]
          const stageBox = stage.current?.getBoundingClientRect()
          const shipBox = ship.current?.getBoundingClientRect()
          const labels = lens.current?.querySelectorAll<HTMLElement>('.map-label')
          if (stageBox && labels) {
            const cardBox = {
              left: stageBox.left + left,
              top: stageBox.top + top,
              right: stageBox.left + left + cardW,
              bottom: stageBox.top + top + cardH,
            }
            const hits = (box: { left: number; top: number; right: number; bottom: number }, pad: number) =>
              (rect: DOMRect) =>
                rect.right > box.left - pad &&
                rect.left < box.right + pad &&
                rect.bottom > box.top - pad &&
                rect.top < box.bottom + pad
            const hitsCard = hits(cardBox, 6)
            const hitsShip = shipBox ? hits(shipBox, 4) : () => false
            labels.forEach((label) => {
              const rect = label.getBoundingClientRect()
              label.style.opacity = hitsCard(rect) || hitsShip(rect) ? '0' : '1'
            })
          }
        }
      } else if (callout.current) {
        callout.current.style.left = `${(p.x / chartW) * 100}%`
        callout.current.style.top = `${(p.y / chartH) * 100}%`
      }
      if (wake.current && Math.abs(t - lastWake) >= 0.01) {
        lastWake = t
        const start = Math.max(0, t - 0.16)
        let d = ''
        for (let i = 0; i <= 8; i += 1) {
          const point = pointAlongProjected(chart.projected, start + ((t - start) * i) / 8)
          d += `${i === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`
        }
        wake.current.setAttribute('d', d)
      }
    }
    if (voyage !== undefined) place(voyage)
    onVoyage?.(place)
  }, [chart, chartH, chartW, chromeOn, onVoyage, route, sim, size, variant, voyage])

  useEffect(() => {
    const canvas = chartCanvas.current
    const bitmap = drawn?.bitmap
    if (!canvas || !bitmap || !drawn) return
    canvas.width = drawn.width
    canvas.height = drawn.height
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
    bitmap.close()
  }, [drawn])

  const days = active.days[route]
  const remaining = Math.max(0, sim.shelfLife - days)

  return (
    <section
      className={`hero-map ${variant === 'poster' || variant === 'cinema' ? 'poster' : ''} ${variant === 'cinema' ? 'cinema' : ''}`}
      aria-label="Supply chain chart"
    >
      <div className="map-chrome">
        <div>
          <p className="kicker">
            {sim.workbook ? 'Workbook lane · Natural Earth' : 'Planning lane · Natural Earth'}
          </p>
          <p className="map-title">{sim.laneTitle}</p>
        </div>
        <div className="route-switch" role="group" aria-label="Route focus">
          <button type="button" aria-pressed={route === 'direct'} className={route === 'direct' ? 'on direct' : ''} onClick={() => onRoute('direct')}>
            Direct
          </button>
          <button type="button" aria-pressed={route === 'hub'} className={route === 'hub' ? 'on hub' : ''} onClick={() => onRoute('hub')}>
            {sim.hubName} hub
          </button>
        </div>
      </div>

      <div className="map-frame">
        <div className="map-stage" ref={stage}>
          <div
            className="chart-camera chart-plate"
            ref={camera}
            style={variant === 'cinema' ? { width: chartW, height: chartH } : undefined}
          >
            <canvas ref={chartCanvas} className="chart-base" width={chartW} height={chartH} aria-hidden="true" />
          </div>
          <div
            className="chart-camera chart-lens"
            ref={lens}
            style={variant === 'cinema' ? { width: chartW, height: chartH } : undefined}
          >
          <svg viewBox={`0 0 ${chartW} ${chartH}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Chart of ${sim.laneTitle}`}>
            <rect width={chartW} height={chartH} fill={drawn ? 'transparent' : '#0d151c'} />
            {chart.grid.map((d) => (
              <path key={d.slice(0, 24)} d={d} className="graticule" />
            ))}
            {Object.entries(
              chart.lands.reduce<Record<string, string[]>>((groups, land) => {
                if (!land.d) return groups
                const fill = landFill(land.name, land.continent, origin.mapName, dest.mapName)
                groups[fill] = groups[fill] ?? []
                groups[fill].push(land.d)
                return groups
              }, {}),
            ).map(([fill, paths]) => (
              <path key={fill} d={paths.join(' ')} fill={fill} fillRule="nonzero" className="land" />
            ))}
            {chart.channels.map((channel) => (
              <path
                key={channel.d.slice(0, 28)}
                d={channel.d}
                className="waterway"
                strokeWidth={channel.width}
              />
            ))}
            {variant !== 'cinema' && chart.inlandPath && <path d={chart.inlandPath} className="lane inland" />}
            {variant !== 'cinema' && (
              <path d={chart.directPath} className={`lane direct ${route === 'direct' ? 'hot' : ''}`} />
            )}
            {variant !== 'cinema' && (
              <path d={chart.hubPath} className={`lane hub ${route === 'hub' ? 'hot' : ''}`} />
            )}
            {variant !== 'cinema' && chart.onwardPath && (
              <path d={chart.onwardPath} className={`lane hub ${route === 'hub' ? 'hot' : ''}`} />
            )}
            {voyage !== undefined && chart.voyagePoints.length > 1 && (variant !== 'cinema' || chromeOn) && (
              <path
                ref={traveled}
                className="lane traveled"
                pathLength={1}
                d={toPath(chart.voyagePoints, chart.project)}
              />
            )}
            {voyage !== undefined && chromeOn && (
              <>
                <path ref={wake} className="wake" />
                <g ref={ship} className="ship" data-kind="ship" aria-hidden="true">
                  <g className="vehicle-bob">
                    <VehicleMark kind="ship" />
                    <VehicleMark kind="feeder" />
                    <VehicleMark kind="air" />
                    <VehicleMark kind="truck" />
                    <VehicleMark kind="last" />
                  </g>
                </g>
              </>
            )}
            {chromeOn && stops.map((stop) => {
              if (
                stop.id === 'load' &&
                stop.lon === origin.plant.lon &&
                stop.lat === origin.plant.lat
              ) {
                return null
              }
              if (variant === 'cinema' && stop.id === 'lane') return null
              const p = chart.project(stop.lon, stop.lat)
              if (variant === 'cinema' && stop.id === 'origin') {
                const load = chart.project(loadPlace(sim).lon, loadPlace(sim).lat)
                if (Math.hypot(p.x - load.x, p.y - load.y) < 36) return null
              }
              const selected = active.id === stop.id
              return (
                <g
                  key={stop.id}
                  className={`pin ${selected ? 'selected' : ''} ${riskId === stop.id ? 'risk' : ''}`}
                  transform={`translate(${p.x} ${p.y})`}
                  onClick={() => setPicked(stop.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setPicked(stop.id)
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={stop.name}
                >
                  <circle r="16" className="pin-hit" />
                  <circle r={selected ? 7 : 5} className="pin-ring" />
                  <circle r="2.2" className="pin-core" />
                </g>
              )
            })}
          </svg>
          <div className="map-overlay" aria-hidden="true">
            {chromeOn && chart.lands
              .filter((land) => land.name === origin.mapName || land.name === dest.mapName)
              .map((land) => (
                <span
                  key={`country-${land.name}`}
                  className={`country-tag ${variant === 'cinema' ? 'cinema-tag' : ''}`}
                  style={{
                    left: `${(land.label.x / chartW) * 100}%`,
                    top: `${(land.label.y / chartH) * 100}%`,
                  }}
                >
                  {land.name === 'United States of America' ? 'United States' : land.name}
                </span>
              ))}
            {chromeOn && stops.map((stop) => {
              if (
                stop.id === 'load' &&
                stop.lon === origin.plant.lon &&
                stop.lat === origin.plant.lat
              ) {
                return null
              }
              const p = chart.project(stop.lon, stop.lat)
              const crowded = stops.some((other) => {
                if (other.id === stop.id) return false
                if (
                  other.id === 'load' &&
                  other.lon === origin.plant.lon &&
                  other.lat === origin.plant.lat
                ) {
                  return false
                }
                const q = chart.project(other.lon, other.lat)
                return Math.hypot(p.x - q.x, p.y - q.y) < chartW * 0.11
              })
              if (variant === 'cinema' && stop.id === 'lane') {
                return (
                  <span
                    key={stop.id}
                    className="map-label lane-label"
                    style={{
                      left: `${(p.x / chartW) * 100}%`,
                      top: `${(p.y / chartH) * 100}%`,
                      transform: 'translate(calc(-100% - 22px), -34px)',
                    }}
                  >
                    {stop.name}
                  </span>
                )
              }
              if (crowded && active.id !== stop.id && !(variant === 'cinema' && (stop.id === 'origin' || stop.id === 'load'))) return null
              const shift =
                variant === 'cinema' && stop.id === 'origin'
                  ? { transform: 'translate(calc(-100% - 26px), 30px)' }
                  : variant === 'cinema' && stop.id === 'load'
                    ? { transform: 'translate(calc(-100% - 14px), -36px)' }
                    : labelShift(stop.id, p.x, p.y, chartW, chartH)
              return (
                <span
                  key={stop.id}
                  className={`map-label ${active.id === stop.id ? 'on' : ''}`}
                  style={{
                    left: `${(p.x / chartW) * 100}%`,
                    top: `${(p.y / chartH) * 100}%`,
                    ...shift,
                  }}
                >
                  {stop.name}
                </span>
              )
            })}
          </div>
          </div>
          {variant === 'cinema' && chromeOn && voyage !== undefined && (
            <div ref={callout} className="voyage-callout" data-side="right">
              <strong data-leg>Inland reefer</strong>
              <span data-meta>Day 0.0 · 0 km</span>
              <span data-cost>{sim.coldTarget} · {eurKg(0)}</span>
              <em data-event>Inland to {loadPlace(sim).name}</em>
            </div>
          )}
        </div>
      </div>

      <ol className="stop-rail">
        {stops.map((stop) => (
          <li key={stop.id}>
            <button type="button" className={active.id === stop.id ? 'on' : ''} onClick={() => setPicked(stop.id)}>
              <span>{stop.place}</span>
              <strong>{stop.name}</strong>
            </button>
          </li>
        ))}
      </ol>

      {variant !== 'cinema' && <p className="poster-note">{riskLabel(incoterm, sim.inputs)}</p>}

      {variant === 'working' && (
        <aside className="telemetry">
          <div>
            <p className="kicker">{active.place}</p>
            <h2>{active.name}</h2>
            <p className="quiet">{active.note}</p>
          </div>
          <dl>
            <div>
              <dt>Transit</dt>
              <dd>{num(days, 1)} d</dd>
            </div>
            <div>
              <dt>Handling</dt>
              <dd>{sim.coldTarget}</dd>
            </div>
            <div>
              <dt>Shelf life left</dt>
              <dd>
                {num(remaining, 0)} / {sim.shelfLife} d
              </dd>
            </div>
            <div>
              <dt>Leg cost</dt>
              <dd>{eur(active.cost, 0)}</dd>
            </div>
          </dl>
          <div className="telemetry-risk">
            <div className="shelf" aria-hidden="true">
              <span style={{ width: `${Math.max(4, (remaining / sim.shelfLife) * 100)}%` }} />
            </div>
            <p className="risk-line">{riskLabel(incoterm, sim.inputs)}</p>
          </div>
        </aside>
      )}
    </section>
  )
})

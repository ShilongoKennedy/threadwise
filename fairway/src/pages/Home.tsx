import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LiveFigure } from '../components/LiveFigure'

import { VoyageStage } from '../components/VoyageStage'
import { loadAtlas } from '../atlasBrowser'
import { canUseSpatial } from '../spatial/capability'
import { buildLanePath, costProgress, storyProgress, type LanePath } from '../spatial/lanePath'

import { ROOMS } from '../content'
import { eur, eurKg, mt } from '../format'
import { laneHref } from '../laneUrl'
import { destinationById, originById } from '../lanes'
import { voyageStages, type Inputs, type RouteId, type Simulation } from '../model'
import { productById } from '../products'

const RouteBuilder = lazy(() =>
  import('../components/RouteBuilder').then((mod) => ({ default: mod.RouteBuilder })),
)

interface Props {
  sim: Simulation
  route: RouteId
  onRoute: (route: RouteId) => void
  inputs: Inputs
  onChange: (patch: Partial<Inputs>) => void
}

function paintStack(
  list: HTMLOListElement | null,
  stages: { label: string; perKg: number }[],
  progress: number,
  runningNode: HTMLElement | null,
  stageNode: HTMLElement | null,
) {
  if (!list) return
  const items = list.children
  let running = 0
  let active = stages[0]?.label ?? ''
  for (let index = 0; index < stages.length; index += 1) {
    const start = index / stages.length
    const local = Math.min(1, Math.max(0, (progress - start) * stages.length))
    const item = items[index] as HTMLElement | undefined
    const fill = item?.querySelector('i')
    if (item) item.classList.toggle('on', local > 0.02)
    if (fill) fill.style.transform = `scaleX(${local.toFixed(3)})`
    running += stages[index].perKg * local
    if (local > 0) active = stages[index].label
    const amount = item?.querySelector('b')
    if (amount) amount.textContent = eur(local > 0 ? running : 0, 2)
  }
  if (stageNode && stageNode.textContent !== active) stageNode.textContent = active
  const figure = runningNode?.querySelector('.num')
  if (figure) figure.textContent = eurKg(running)
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduced(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  return reduced
}

export function Home({ sim, route, onRoute, inputs, onChange }: Props) {
  const origin = originById(sim.inputs.origin)
  const dest = destinationById(sim.inputs.destination)
  const product = productById(sim.inputs.product)
  const reduced = usePrefersReducedMotion()
  const cinema = useRef<HTMLElement>(null)
  const close = useRef<HTMLElement>(null)
  const builderSlot = useRef<HTMLDivElement>(null)
  const placeShip = useRef<((t: number) => void) | null>(null)
  const voyageProgress = useRef(0)
  const stack = useRef<HTMLOListElement>(null)
  const runningNode = useRef<HTMLElement>(null)
  const stageNode = useRef<HTMLSpanElement>(null)
  const [landed, setLanded] = useState(false)
  const [chartOn, setChartOn] = useState(false)
  const [builderOn, setBuilderOn] = useState(false)
  const [spatial, setSpatial] = useState(false)
  const [ledgerOpen, setLedgerOpen] = useState(false)
  const lanePath = useRef<LanePath | null>(null)

  useEffect(() => {
    let idle = 0
    let timer = 0
    const start = () => setChartOn(true)
    setSpatial(!reduced && canUseSpatial())
    if (window.requestIdleCallback) idle = window.requestIdleCallback(start, { timeout: 280 })
    else timer = window.setTimeout(start, 1)
    return () => {
      if (idle) window.cancelIdleCallback(idle)
      if (timer) window.clearTimeout(timer)
    }
  }, [reduced])
  useEffect(() => {
    const node = builderSlot.current
    if (!node) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setBuilderOn(true)
      },
      { rootMargin: '480px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const stages = useMemo(() => voyageStages(sim, route), [sim, route])
  useEffect(() => {
    let dead = false
    void loadAtlas().then(() => {
      if (!dead) lanePath.current = buildLanePath(sim, route)
    })
    return () => {
      dead = true
    }
  }, [sim, route])
  const shownLanded = route === 'direct' ? sim.direct.landedPerSaleableKg : sim.hub.landedPerSaleableKg
  const winner = sim.cheaper === 'direct' ? 'Direct' : `the ${sim.hubName} hub`

  const bindVoyage = useCallback((place: (t: number) => void) => {
    placeShip.current = place
    place(voyageProgress.current)
    const clock =
      spatial && lanePath.current
        ? costProgress(storyProgress(voyageProgress.current, lanePath.current), lanePath.current, route)
        : voyageProgress.current
    paintStack(stack.current, stages, clock, runningNode.current, stageNode.current)
  }, [spatial, stages])

  useEffect(() => {
    if (reduced) {
      voyageProgress.current = 1
      placeShip.current?.(1)
      return
    }
    let frame = 0
    let origin = 0
    let span = 1
    const syncBox = () => {
      const node = cinema.current
      if (!node) return
      origin = node.offsetTop
      span = Math.max(1, node.offsetHeight - window.innerHeight)
    }
    const measure = () => {
      const raw = Math.min(1, Math.max(0, (window.scrollY - origin) / span))
      const eased = raw * raw * (3 - 2 * raw)
      const progress = eased
      voyageProgress.current = progress
      placeShip.current?.(progress)
      const clock =
        spatial && lanePath.current
          ? costProgress(storyProgress(progress, lanePath.current), lanePath.current, route)
          : progress
      paintStack(stack.current, stages, clock, runningNode.current, stageNode.current)
    }
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    const onResize = () => {
      syncBox()
      onScroll()
    }
    syncBox()
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
    }
  }, [reduced, sim, route, spatial, stages])

  useEffect(() => {
    const node = close.current
    if (!node) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setLanded(true)
      },
      { threshold: 0.35 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const opening = stages[0]
  const landedTotal = stages.reduce((sum, stage) => sum + stage.perKg, 0)

  useEffect(() => {
    if (reduced) return
    paintStack(stack.current, stages, 0, runningNode.current, stageNode.current)
  }, [reduced, stages])

  return (
    <>
      <section
        ref={cinema}
        className={`voyage-cinema ${reduced ? 'is-static' : ''}`}
        aria-label="How the landed cost builds"
      >
        <div className={`voyage-sticky ${spatial && !reduced ? 'is-spatial' : ''}`}>
          <div className="voyage-copy">
            <p className="kicker">
              {product.name} · {origin.country} to {dest.city}
            </p>
            <h1>Watch the cost land, kilo by kilo.</h1>
            <p>
              {reduced
                ? 'The lane is shown complete. Each stage is part of the landed cost: the price after the goods arrive ready to sell.'
                : 'Scroll and the camera follows the cargo. Each stage adds to the landed cost: the price after the goods arrive ready to sell.'}
            </p>
            <p className="voyage-now">
              <span ref={stageNode}>{reduced ? stages[stages.length - 1].label : opening.label}</span>
              <strong ref={runningNode}>
                <span className="num">{eurKg(reduced ? landedTotal : 0)}</span>
              </strong>
            </p>
            <button
              type="button"
              className="ledger-toggle"
              aria-expanded={ledgerOpen}
              onClick={() => setLedgerOpen((open) => !open)}
            >
              {ledgerOpen ? 'Hide the stages' : 'Show the stages'}
            </button>
            <ol ref={stack} className={`cost-stack ${ledgerOpen ? 'is-open' : ''}`} aria-label="Landed cost building by stage">
              {stages.map((stage) => {
                const total = stages.reduce((sum, item) => sum + Math.max(item.perKg, 0), 0) || 1
                const share = Math.max(stage.perKg, 0) / total
                const filled = reduced
                return (
                  <li
                    key={stage.id}
                    className={filled ? 'on' : ''}
                    style={{ ['--slab' as string]: `${Math.max(22, Math.round(share * 168))}px` }}
                  >
                    <i style={{ transform: `scaleX(${filled ? 1 : 0})` }} />
                    <span>{stage.label}</span>
                    <b>{eur(reduced ? stage.perKg : 0, 2)}</b>
                  </li>
                )
              })}
            </ol>
            <div className="route-switch cinema-switch" role="group" aria-label="Route focus">
              <button type="button" aria-pressed={route === 'direct'} className={route === 'direct' ? 'on direct' : ''} onClick={() => onRoute('direct')}>
                Direct
              </button>
              <button type="button" aria-pressed={route === 'hub'} className={route === 'hub' ? 'on hub' : ''} onClick={() => onRoute('hub')}>
                {sim.hubName} hub
              </button>
            </div>
          </div>

          {chartOn ? (
            <Suspense fallback={<div className="hero-map cinema poster" aria-hidden="true" />}>
              <VoyageStage
                sim={sim}
                route={route}
                onRoute={onRoute}
                incoterm={sim.inputs.incoterm}
                voyage={reduced ? 1 : 0}
                onVoyage={bindVoyage}
                reduced={reduced}
              />
            </Suspense>
          ) : (
            <div className="hero-map cinema poster" aria-hidden="true" />
          )}

        </div>
      </section>

      <div ref={builderSlot}>
        {builderOn ? (
          <Suspense fallback={<div className="route-builder" aria-hidden="true" />}>
            <RouteBuilder
              inputs={inputs}
              onChange={onChange}
              direct={sim.direct.landedPerSaleableKg}
              hub={sim.hub.landedPerSaleableKg}
              hubName={sim.hubName}
            />
          </Suspense>
        ) : (
          <div className="route-builder" aria-hidden="true" />
        )}
      </div>

      <section ref={close} className={`home-close ${landed || reduced ? 'is-landed' : ''}`}>
        <p className="landed-stamp">{landed || reduced ? 'Landed' : 'The quay'}</p>
        <h2 className="landed-title">
          {landed || reduced ? 'The cost has landed.' : 'The cargo is still in transit.'}
        </h2>
        <div className="home-figures">
          <div>
            <span>Direct, landed</span>
            <strong className="terra landed-price">
              <LiveFigure value={sim.direct.landedPerSaleableKg} format={eurKg} />
            </strong>
          </div>
          <div>
            <span>{sim.hubName} hub, landed</span>
            <strong className="teal landed-price">
              <LiveFigure value={sim.hub.landedPerSaleableKg} format={eurKg} />
            </strong>
          </div>
          <div>
            <span>Break-even volume</span>
            <strong>{sim.breakEvenMt === null ? '—' : mt(sim.breakEvenMt)}</strong>
          </div>
        </div>
        <p className="home-note">
          Landed cost is the full cost of one saleable kilo at the destination.
          At {sim.inputs.annualMt} tonnes a year, {winner} is cheaper.{' '}
          {sim.savingPerKg >= 0
            ? `Direct saves ${eur(sim.savingPerKg, 2)} a kilo.`
            : `Direct costs ${eur(Math.abs(sim.savingPerKg), 2)} a kilo more.`}{' '}
          Duty on this lane: {sim.dutyNote}. The route in view ends at{' '}
          {eurKg(shownLanded)}.
        </p>
        <div className="home-actions">
          <a href={laneHref('/mission', sim.inputs)}>Play the first mission</a>
          <a href={laneHref('/economics', sim.inputs)}>See the cost breakdown</a>
          <a href={laneHref('/desk', sim.inputs)}>Compare the three seats</a>
        </div>
      </section>

      <section className="rooms">
        <p className="kicker">Five rooms, one lane</p>
        <div className="room-list">
          {ROOMS.map((room) => (
            <a key={room.path} href={laneHref(room.path, sim.inputs)}>
              <em>{room.index}</em>
              <strong>{room.title}</strong>
              <span>{room.body}</span>
            </a>
          ))}
        </div>
      </section>
    </>
  )
}

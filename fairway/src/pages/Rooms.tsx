import { lazy, Suspense } from 'react'
import { LaneStory } from '../components/LaneStory'
import { RoomVignette } from '../components/RoomVignette'
import { LiveFigure } from '../components/LiveFigure'
import { PAGES, SCENARIOS, type PageId } from '../content'
import { eur, eurKg, mt, num, pct, signedEur } from '../format'
import { laneHref } from '../laneUrl'
import { incotermLabel, incotermSplit, type Inputs, type RouteId, type Seat, type Simulation } from '../model'
import { productById } from '../products'

const BreakEvenChart = lazy(() =>
  import('../components/BreakEvenChart').then((mod) => ({ default: mod.BreakEvenChart })),
)
const ControlDeck = lazy(() =>
  import('../components/ControlDeck').then((mod) => ({ default: mod.ControlDeck })),
)
const CostChart = lazy(() =>
  import('../components/CostChart').then((mod) => ({ default: mod.CostChart })),
)
const IncotermsBoard = lazy(() =>
  import('../components/IncotermsBoard').then((mod) => ({ default: mod.IncotermsBoard })),
)
const KraljicMatrix = lazy(() =>
  import('../components/KraljicMatrix').then((mod) => ({ default: mod.KraljicMatrix })),
)
const SeatDesk = lazy(() =>
  import('../components/SeatDesk').then((mod) => ({ default: mod.SeatDesk })),
)
const Method = lazy(() => import('./Method').then((mod) => ({ default: mod.Method })))
const RouteBuilder = lazy(() =>
  import('../components/RouteBuilder').then((mod) => ({ default: mod.RouteBuilder })),
)

function RoomTurn({ page, inputs }: { page: PageId; inputs: Inputs }) {
  const index = PAGES.findIndex((item) => item.id === page)
  const prev = PAGES[index - 1]
  const next = PAGES[index + 1]
  return (
    <nav className="room-turn" aria-label="Continue through the site">
      {prev ? (
        <a href={laneHref(prev.path, inputs)}>
          <span>Previous</span>
          <strong>{prev.label}</strong>
        </a>
      ) : (
        <span />
      )}
      {next ? (
        <a href={laneHref(next.path, inputs)} className="next">
          <span>Next room</span>
          <strong>{next.label}</strong>
        </a>
      ) : (
        <a href={laneHref('/', inputs)} className="next">
          <span>Return</span>
          <strong>Fairway</strong>
        </a>
      )}
    </nav>
  )
}

export function Rooms({
  page,
  inputs,
  sim,
  route,
  seat,
  scenarioId,
  onRoute,
  onSeat,
  onPatch,
  onReset,
  onScenario,
}: {
  page: Exclude<PageId, 'home'>
  inputs: Inputs
  sim: Simulation
  route: RouteId
  seat: Seat
  scenarioId: string | null
  onRoute: (route: RouteId) => void
  onSeat: (seat: Seat) => void
  onPatch: (patch: Partial<Inputs>) => void
  onReset: () => void
  onScenario: (id: string) => void
}) {
  const split = incotermSplit(sim)
  const scenario = SCENARIOS.find((item) => item.id === scenarioId) ?? null
  const savingPositive = sim.savingPerKg >= 0

  return (
    <Suspense fallback={<p className="boot-error">Opening the next room.</p>}>
      <LaneStory page={page} sim={sim} />
      <RoomVignette page={page} sim={sim} route={route} />
      {page === 'economics' && (
        <>
          <section className="page-intro">
            <p className="kicker">01 · Costs</p>
            <h1>What one saleable kilo really costs.</h1>
            <p>
              {productById(inputs.product).name} from {sim.laneTitle}. Direct
              means you import the whole lot yourself and pay for whole
              containers. The hub buys the lot, clears it, and sells you kilos,
              with a margin on each one. Saleable means the kilos still fit to
              sell after loss in transit.
            </p>
          </section>
          <section className="economics economics-lead">
            <div className="kpi-row">
              <div>
                <span>Direct</span>
                <strong className="terra">
                  <LiveFigure
                    value={sim.direct.landedPerSaleableKg}
                    format={(n) => eurKg(n)}
                  />
                </strong>
                <em>
                  {num(sim.direct.containers)}{' '}
                  {sim.direct.containers === 1 ? 'container' : 'containers'} · fill{' '}
                  {pct(sim.direct.fillRate)}
                </em>
              </div>
              <div>
                <span>{sim.hubName} hub</span>
                <strong className="teal">
                  <LiveFigure
                    value={sim.hub.landedPerSaleableKg}
                    format={(n) => eurKg(n)}
                  />
                </strong>
                <em>Margin {pct(inputs.hubMargin, 0)} · fractional containers</em>
              </div>
              <div>
                <span>
                  Net annual {savingPositive ? 'saving' : 'penalty'} from Direct
                </span>
                <strong>
                  <LiveFigure
                    value={sim.savingPerKg}
                    format={(n) => `${signedEur(n, 2)}/kg`}
                  />
                </strong>
                <em>{signedEur(sim.savingPerYear, 0)} / year</em>
              </div>
              <div>
                <span>Break-even volume</span>
                <strong>
                  {sim.breakEvenMt === null ? '—' : mt(sim.breakEvenMt)}
                </strong>
                <em>
                  {sim.cheaper === 'direct'
                    ? 'Current volume: Direct is cheaper'
                    : 'Current volume: Hub is cheaper'}
                </em>
              </div>
            </div>
          </section>
          <section className="economics">
            <div className="split-line">
              <div>
                <p className="kicker">Who pays, on the Direct route</p>
                <h2>
                  {incotermLabel(inputs.incoterm, inputs)}: the buyer pays {eur(split.buyerPays, 0)}.
                  The exporter pays {eur(split.sellerLegs, 0)} of the journey.
                </h2>
                <p>
                  An Incoterm is the trade rule for who books each leg. Changing
                  it does not change the landed cost. It changes who pays, and
                  where the risk of loss moves from seller to buyer.
                </p>
              </div>
              <div className="split-bars">
                <span
                  style={{
                    width: `${
                      split.buyerLegs + split.sellerLegs === 0
                        ? 100
                        : (split.buyerLegs /
                            (split.buyerLegs + split.sellerLegs)) *
                          100
                    }%`,
                  }}
                >
                  Buyer legs
                </span>
                <span>Exporter legs</span>
              </div>
            </div>

            <div className="charts">
              <CostChart sim={sim} />
              <BreakEvenChart sim={sim} />
            </div>

            {scenario && (
              <blockquote className="debrief">
                <p className="kicker">Active crisis · {scenario.title}</p>
                <p>{scenario.debrief(sim)}</p>
              </blockquote>
            )}
          </section>
          <ControlDeck
            inputs={inputs}
            fillRate={sim.direct.fillRate}
            containers={sim.direct.containers}
            onChange={onPatch}
            onReset={onReset}
          />
          <RouteBuilder
            inputs={inputs}
            onChange={onPatch}
            direct={sim.direct.landedPerSaleableKg}
            hub={sim.hub.landedPerSaleableKg}
            hubName={sim.hubName}
          />
          <RoomTurn page="economics" inputs={inputs} />
        </>
      )}

      {page === 'incoterms' && (
        <>
          <IncotermsBoard
            incoterm={inputs.incoterm}
            inputs={inputs}
            route={route}
            onIncoterm={(incoterm) => onPatch({ incoterm })}
          />
          <RouteBuilder
            inputs={inputs}
            onChange={onPatch}
            direct={sim.direct.landedPerSaleableKg}
            hub={sim.hub.landedPerSaleableKg}
            hubName={sim.hubName}
          />
          <RoomTurn page="incoterms" inputs={inputs} />
        </>
      )}

      {page === 'desk' && (
        <>
          <SeatDesk
            sim={sim}
            seat={seat}
            route={route}
            onSeat={onSeat}
            onRoute={onRoute}
          />
          <RouteBuilder
            inputs={inputs}
            onChange={onPatch}
            direct={sim.direct.landedPerSaleableKg}
            hub={sim.hub.landedPerSaleableKg}
            hubName={sim.hubName}
          />
          <RoomTurn page="desk" inputs={inputs} />
        </>
      )}

      {page === 'lab' && (
        <>
          <KraljicMatrix
            scenarioId={scenarioId}
            onScenario={onScenario}
            sim={sim}
          />
          <RouteBuilder
            inputs={inputs}
            onChange={onPatch}
            direct={sim.direct.landedPerSaleableKg}
            hub={sim.hub.landedPerSaleableKg}
            hubName={sim.hubName}
          />
          <RoomTurn page="lab" inputs={inputs} />
        </>
      )}

      {page === 'method' && (
        <>
          <Method sim={sim} />
          <RouteBuilder
            inputs={inputs}
            onChange={onPatch}
            direct={sim.direct.landedPerSaleableKg}
            hub={sim.hub.landedPerSaleableKg}
            hubName={sim.hubName}
          />
          <RoomTurn page="method" inputs={inputs} />
        </>
      )}
    </Suspense>
  )
}

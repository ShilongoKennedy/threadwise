import { useState } from 'react'
import { KRALJIC, SCENARIOS, type Scenario } from '../content'
import { eurKg, mt, signedEur } from '../format'
import { laneHref } from '../laneUrl'
import { originById } from '../lanes'
import type { Simulation } from '../model'
import { productById } from '../products'
import { LiveFigure } from './LiveFigure'

function placedQuad(sim: Simulation): (typeof KRALJIC)[number]['id'] {
  if (sim.workbook) return 'bottleneck'
  const product = productById(sim.inputs.product)
  const origin = originById(sim.inputs.origin)
  if (product.family === 'Health') return 'strategic'
  if (product.cold && origin.regime !== 'eu') return 'bottleneck'
  if (!product.cold && product.fob < 5) return 'leverage'
  if (origin.regime === 'eu') return 'leverage'
  return 'strategic'
}

interface Props {
  scenarioId: string | null
  onScenario: (id: string) => void
  sim: Simulation
}

export function KraljicMatrix({ scenarioId, onScenario, sim }: Props) {
  const placed = placedQuad(sim)
  const stamp = `${sim.inputs.origin}-${sim.inputs.product}-${sim.workbook}`
  const [choice, setChoice] = useState<{ stamp: string; id: (typeof KRALJIC)[number]['id'] } | null>(null)
  const active = choice?.stamp === stamp ? choice.id : placed
  const current = KRALJIC.find((q) => q.id === active) ?? KRALJIC[0]
  const scenario: Scenario | undefined = SCENARIOS.find((s) => s.id === scenarioId)

  return (
    <section className="view lab-view">
      <header className="view-head">
        <p className="kicker">04 · Shocks</p>
        <h1>
          {sim.workbook
            ? 'The locked lane is a hard buy to secure.'
            : `${productById(sim.inputs.product).name} on ${sim.laneTitle} is a live buying choice.`}
        </h1>
        <p>
          Place the buy on the grid, then try a shock and watch the landed cost
          move on the lane you chose.
        </p>
      </header>

      <div className="kraljic-stage">
        <div>
          <p className="axis-caption">High supply risk</p>
          <div className="kraljic" role="list">
            {KRALJIC.map((q) => (
              <button
                key={q.id}
                type="button"
                role="listitem"
                className={`quad ${active === q.id ? 'on' : ''} ${
                  q.id === placed ? 'placed' : ''
                }`}
                onClick={() => setChoice({ stamp, id: q.id })}
              >
                <em>{q.risk}</em>
                <strong>{q.name}</strong>
                <span>{q.tactic}</span>
                {q.id === placed && <b>{sim.laneTitle}</b>}
              </button>
            ))}
          </div>
          <div className="axis-foot">
            <span>Low supply risk</span>
            <span>Spend / profit impact →</span>
          </div>
        </div>
        <article className="quad-copy">
          <p className="kicker">{current.spend}</p>
          <h2>{current.name}</h2>
          <p>{current.body}</p>
        </article>
      </div>

      <div className="crisis">
        <p className="kicker">Playable crises</p>
        <div className="crisis-list">
          {SCENARIOS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={scenarioId === item.id ? 'on' : ''}
              onClick={() => onScenario(item.id)}
            >
              <em>{item.kicker}</em>
              <strong>{item.title}</strong>
              <span>{item.blurb}</span>
            </button>
          ))}
        </div>
        {scenario && (
          <blockquote className="debrief">
            <p className="kicker">Executive debrief</p>
            <h2>{scenario.title}</h2>
            <p>{scenario.debrief(sim)}</p>
            <div className="crisis-readout">
              <div>
                <span>Direct</span>
                <strong className="terra">
                  <LiveFigure
                    value={sim.direct.landedPerSaleableKg}
                    format={eurKg}
                  />
                </strong>
              </div>
              <div>
                <span>{sim.hubName} hub</span>
                <strong className="teal">
                  <LiveFigure
                    value={sim.hub.landedPerSaleableKg}
                    format={eurKg}
                  />
                </strong>
              </div>
              <div>
                <span>Direct against the hub</span>
                <strong>{signedEur(sim.savingPerKg, 2)}/kg</strong>
              </div>
              <div>
                <span>Break-even</span>
                <strong>
                  {sim.breakEvenMt === null ? '—' : mt(sim.breakEvenMt)}
                </strong>
              </div>
            </div>
            <a className="crisis-link" href={laneHref('/economics', sim.inputs)}>
              Read the shocked economics
            </a>
          </blockquote>
        )}
      </div>
    </section>
  )
}

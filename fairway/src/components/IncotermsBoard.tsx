import {
  incotermLabel,
  incotermLegs,
  payerFor,
  riskLabel,
  riskWaypoint,
  type Incoterm,
  type Inputs,
  type RouteId,
  isWorkbookLane,
} from '../model'
import { destinationById, hubById, originById } from '../lanes'

const TERMS: Incoterm[] = [
  'EXW Windhoek',
  'FOB Walvis Bay',
  'CIF Helsinki',
  'DDP Helsinki',
]

interface Props {
  incoterm: Incoterm
  inputs: Inputs
  route: RouteId
  onIncoterm: (incoterm: Incoterm) => void
}

export function IncotermsBoard({ incoterm, inputs, route, onIncoterm }: Props) {
  const risk = riskWaypoint(incoterm)
  const legs = incotermLegs(inputs, route)
  const origin = originById(inputs.origin)
  const dest = destinationById(inputs.destination)
  const hub = hubById(inputs.hub)
  const showHub = inputs.haul === 'ocean' && (route === 'hub' || isWorkbookLane(inputs))
  const loadName = inputs.haul === 'air' ? origin.airport.name : inputs.haul === 'road' ? origin.plant.name : origin.port.name
  const sameGate = loadName === origin.plant.name
  const railRisk = sameGate && risk === 'walvis' ? 'windhoek' : risk
  const rail = [
    { id: 'windhoek', name: origin.plant.name },
    ...(sameGate ? [] : [{ id: 'walvis', name: loadName }]),
    { id: 'atlantic', name: inputs.haul === 'air' ? 'Air lane' : inputs.haul === 'road' ? 'Road lane' : 'Sea lane' },
    ...(showHub ? [{ id: 'rotterdam', name: `${hub.name} Hub` }] : []),
    { id: 'helsinki', name: inputs.haul === 'air' ? dest.airport.name : inputs.haul === 'road' ? dest.city : dest.port.name },
  ]

  return (
    <section className="view terms-view">
      <header className="view-head">
        <p className="kicker">02 · Who pays</p>
        <h1>Who pays is not the same as who carries the risk.</h1>
        <p>
          An Incoterm is the trade rule for who books each leg. On a delivered
          price into {dest.city}, it does not remove a cost from the journey.
          CIF is the easy mistake: the seller pays freight and insurance to{' '}
          {dest.city}, but the risk of loss still passes at{' '}
          {inputs.haul === 'air' ? origin.airport.name : inputs.haul === 'road' ? origin.plant.name : origin.port.name}.
        </p>
      </header>

      <div className="term-switch" role="group" aria-label="Incoterms 2020">
        {TERMS.map((term) => (
          <button
            key={term}
            type="button"
            className={term === incoterm ? 'on' : ''}
            onClick={() => onIncoterm(term)}
          >
            {incotermLabel(term, inputs)}
          </button>
        ))}
      </div>

      <ol className="risk-rail">
        {rail.map((wp) => (
          <li key={wp.id} className={wp.id === railRisk ? 'here' : ''}>
            <span>{wp.name}</span>
            {wp.id === railRisk && <b>RISK TRANSFERS HERE</b>}
          </li>
        ))}
      </ol>
      <p className="risk-copy">{riskLabel(incoterm, inputs)}</p>

      <p className="swipe-hint">Swipe sideways to compare every Incoterm.</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Cost leg</th>
              {TERMS.map((term) => (
                <th key={term} className={term === incoterm ? 'sel' : ''}>
                  {incotermLabel(term, inputs)}
                </th>
              ))}
              <th>Selected term</th>
            </tr>
          </thead>
          <tbody>
            {legs.map((leg) => {
              const payer = payerFor(leg, incoterm)
              return (
                <tr key={leg.id}>
                  <td>{leg.label}</td>
                  {TERMS.map((term) => {
                    const who = payerFor(leg, term)
                    return (
                      <td
                        key={term}
                        className={`${who === 'Buyer' ? 'buyer' : 'seller'} ${
                          term === incoterm ? 'sel' : ''
                        }`}
                      >
                        {who}
                      </td>
                    )
                  })}
                  <td className={payer === 'Buyer' ? 'buyer' : 'seller'}>
                    {payer === 'Buyer' ? `${dest.country} buyer` : `${origin.country} exporter`}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <p className="footnote">
        For containerised goods, Incoterms 2020 prefers FCA to FOB and CIP to CIF,
        because the box is handed to the carrier at the terminal. The four terms
        here follow the Day 1 brief. Delivered landed cost stays the
        same when the Incoterm changes.
      </p>
    </section>
  )
}

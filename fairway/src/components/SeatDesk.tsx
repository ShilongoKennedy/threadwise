import { SEAT_COPY } from '../content'
import { eur, eurKg, num, pct } from '../format'
import { destinationById, originById } from '../lanes'
import { seatBooks, type RouteId, type Seat, type Simulation } from '../model'
import { LiveFigure } from './LiveFigure'

const SEATS: Seat[] = ['buyer', 'exporter', 'hub']

interface Props {
  sim: Simulation
  seat: Seat
  route: RouteId
  onSeat: (seat: Seat) => void
  onRoute: (route: RouteId) => void
}

export function SeatDesk({ sim, seat, route, onSeat, onRoute }: Props) {
  const books = seatBooks(sim, seat, route)
  const copy = SEAT_COPY[seat]
  const origin = originById(sim.inputs.origin)
  const dest = destinationById(sim.inputs.destination)
  const maxDays = Math.max(books.cashDays, 1)

  return (
    <section className={`view seat-view seat-${seat}`}>
      <header className="view-head">
        <p className="kicker">03 · Three seats</p>
        <h1>Sit in the chair. The profit changes with the seat.</h1>
        <p>{copy.question}</p>
      </header>

      <div className="seat-switch" role="group" aria-label="Trading seat">
        {SEATS.map((id) => (
          <button
            key={id}
            type="button"
            className={seat === id ? 'on' : ''}
            onClick={() => onSeat(id)}
          >
            <em>{SEAT_COPY[id].short}</em>
            <strong>
              {id === 'buyer'
                ? `${dest.country} Buyer`
                : id === 'exporter'
                  ? `${origin.country} Exporter`
                  : `${sim.hubName} Hub`}
            </strong>
          </button>
        ))}
      </div>

      <div className="route-switch slim">
        <button
          type="button"
          className={route === 'direct' ? 'on direct' : ''}
          onClick={() => onRoute('direct')}
        >
          Direct {sim.laneTitle.split(' → ')[0]}
        </button>
        <button
          type="button"
          className={route === 'hub' ? 'on hub' : ''}
          onClick={() => onRoute('hub')}
        >
          {sim.hubName} Hub
        </button>
      </div>

      <p className="seat-anchor">
        Delivered {sim.laneTitle.split(' → ')[1]}, {sim.inputs.annualMt} MT · Direct{' '}
        {eurKg(sim.direct.landedPerSaleableKg)} · Hub{' '}
        {eurKg(sim.hub.landedPerSaleableKg)}
      </p>

      <div className="seat-stage">
        <article>
          <p className="kicker">{books.role}</p>
          <h2>{books.title}</h2>
          <div className="seat-figures">
            <div>
              <span>{seat === 'exporter' ? 'Net proceeds' : 'Seat profit'}</span>
              <strong>
                <LiveFigure value={books.profit} format={(n) => eur(n, 0)} />
              </strong>
            </div>
            <div>
              <span>Cash conversion</span>
              <strong>
                <LiveFigure
                  value={books.cashDays}
                  format={(n) => `${num(n, 0)} days`}
                />
              </strong>
            </div>
            <div>
              <span>
                {books.cashTied < 0
                  ? 'Supplier credit in the cycle'
                  : 'Cash tied in the cycle'}
              </span>
              <strong>
                <LiveFigure
                  value={Math.abs(books.cashTied)}
                  format={(n) => eur(n, 0)}
                />
              </strong>
            </div>
          </div>

          <div className="cash-line" aria-hidden="true">
            <i style={{ width: `${Math.min(100, (Math.abs(books.cashDays) / Math.max(maxDays, 60)) * 100)}%` }} />
          </div>
          <p className="quiet">
            Cash conversion {num(books.cashDays, 0)} days on the{' '}
            chosen {route === 'direct' ? 'Direct' : 'hub'} route, {sim.inputs.payTerm}.
          </p>

          {seat === 'buyer' && sim.finDays < 0 && (
            <p className="quiet">
              Net 60 pays 28 days after arrival, so cash conversion shrinks and
              the cycle shows supplier credit rather than cash tied up.
            </p>
          )}
          {seat === 'exporter' && (
            <p className="quiet">
              Net proceeds are invoice minus the legs this Incoterm puts on the
              exporter.{' '}
              {sim.workbook
                ? 'Production cost sits outside the Day 1 workbook.'
                : 'Production cost sits outside this delivered comparison.'}
            </p>
          )}

          <ul className="ledger">
            {books.lines.map((line) => (
              <li key={line.label}>
                <span>{line.label}</span>
                <b>
                  {line.hint === '€ / kg'
                    ? eurKg(line.value)
                    : line.hint === 'spoilage rate'
                      ? pct(line.value)
                      : eur(line.value, 0)}
                </b>
              </li>
            ))}
          </ul>
        </article>

        <aside className="levers">
          <p className="kicker">Negotiation levers</p>
          {books.levers.map((lever) => (
            <div key={lever.title}>
              <h3>{lever.title}</h3>
              <p>{lever.body}</p>
            </div>
          ))}
        </aside>
      </div>
    </section>
  )
}

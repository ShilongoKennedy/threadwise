import { useState, type FormEvent } from 'react'
import { eur, eurKg, mt, num, pct } from '../format'
import { MISSION_INCOTERMS, MISSION_PAY_TERMS } from '../missions'
import type { Incoterm, PayTerm, RouteId } from '../model'
import type {
  MissionCheck,
  MissionDecision,
  MissionMasteryEntry,
  MissionPhaseId,
  MissionRole,
  MissionSeatSpec,
  MissionSource,
  MissionState,
} from '../missions'

const INCOTERMS: readonly Incoterm[] = MISSION_INCOTERMS
const PAY_TERMS: readonly PayTerm[] = MISSION_PAY_TERMS

const ROLE_CAVEAT: Record<MissionRole, string> = {
  producer:
    'Net receipts are invoice minus the legs this Incoterm puts on the producer. Production cost is outside the workbook.',
  buyer:
    'Gross margin is wholesale sales minus landed cost. Retail operating costs and VAT are outside the workbook.',
  intermediary:
    'Hub margin is the spread over buy-in landed cost. Hub overhead, customer mix and inventory financing are outside the workbook.',
}

function lineValue(line: { value: number; hint?: string }): string {
  if (line.hint === '€ / kg') return eurKg(line.value)
  if (line.hint === 'spoilage rate') return pct(line.value)
  return eur(line.value, 0)
}

export function MissionNumbers({
  state,
  seat,
  revealInsight = false,
}: {
  state: MissionState
  seat: MissionRole
  revealInsight?: boolean
}) {
  const { sim, books } = state
  const routeName = state.route === 'direct' ? 'Direct' : 'Rotterdam hub'
  const chosen = state.route === 'direct' ? sim.direct.landedPerSaleableKg : sim.hub.landedPerSaleableKg

  return (
    <section className="mission-numbers" aria-label="Consequence numbers">
      <div className="mission-kpis">
        <div>
          <span>Direct</span>
          <strong className="terra">{eurKg(sim.direct.landedPerSaleableKg)}</strong>
          <em>
            {num(sim.direct.containers)} {sim.direct.containers === 1 ? 'container' : 'containers'} · fill{' '}
            {pct(sim.direct.fillRate, 1)}
          </em>
        </div>
        <div>
          <span>{sim.hubName} hub</span>
          <strong className="teal">{eurKg(sim.hub.landedPerSaleableKg)}</strong>
          <em>Margin {pct(sim.inputs.hubMargin, 2)} · fractional consolidation</em>
        </div>
        <div>
          <span>Break-even</span>
          <strong>{sim.breakEvenMt === null ? '—' : mt(sim.breakEvenMt)}</strong>
          <em>{sim.cheaper === 'direct' ? 'Current route view: Direct is cheaper' : 'Current route view: Hub is cheaper'}</em>
        </div>
        <div>
          <span>Route in view</span>
          <strong>{routeName}</strong>
          <em>{eurKg(chosen)} landed · {sim.inputs.incoterm}</em>
        </div>
      </div>

      <div className="mission-ledger-card">
        <div>
          <p className="kicker">Seat ledger</p>
          <h3>{books.title}</h3>
          <p className="quiet">{books.role}</p>
        </div>
        <ul className="ledger">
          {books.lines.map((line) => (
            <li key={line.label}>
              <span>{line.label}</span>
              <b>{lineValue(line)}</b>
            </li>
          ))}
        </ul>
      </div>
      <p className="mission-caveat">{ROLE_CAVEAT[seat]}</p>

      <dl className="mission-detail-list">
        <div>
          <dt>Remaining shelf life</dt>
          <dd>
            Direct {num(sim.remainingShelf.direct, 0)} days · hub {num(sim.remainingShelf.hub, 0)} days
          </dd>
        </div>
        <div>
          <dt>Door to door</dt>
          <dd>
            Direct {num(sim.doorToDoorDays.direct, 1)} days · hub {num(sim.doorToDoorDays.hub, 1)} days
          </dd>
        </div>
        <div>
          <dt>Payment term</dt>
          <dd>{sim.inputs.payTerm}</dd>
        </div>
      </dl>

      {revealInsight && seat === 'intermediary' && state.hubMarginCap !== null ? (
        <p className="mission-insight">
          At {mt(state.volume)}, the buyer’s direct alternative caps your hub margin at{' '}
          <strong>{pct(state.hubMarginCap, 2)}</strong>. Above that, the workbook-cheaper route
          flips to Direct.
        </p>
      ) : null}
    </section>
  )
}

export function MissionDecisionForm({
  seatSpec,
  seat,
  phase,
  state,
  onSubmit,
}: {
  seatSpec: MissionSeatSpec
  seat: MissionRole
  phase: MissionPhaseId
  state: MissionState
  onSubmit: (decision: MissionDecision) => void
}) {
  const [route, setRoute] = useState<RouteId | ''>(
    seat === 'buyer' && phase === 'pilot' ? '' : state.route,
  )
  const [incoterm, setIncoterm] = useState<Incoterm>(state.inputs.incoterm)
  const [payTerm, setPayTerm] = useState<PayTerm>(state.inputs.payTerm)
  const [margin, setMargin] = useState(state.inputs.hubMargin)
  const [rationale, setRationale] = useState('')
  const [error, setError] = useState('')
  const isPilot = phase === 'pilot'
  const label = isPilot ? 'pilot' : '44 MT scale'

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = rationale.trim()
    if (text.length < 20) {
      setError('Write at least one sentence explaining the trade-off you are choosing.')
      return
    }
    if (seat === 'buyer') {
      if (!route) {
        setError('Choose Direct or the Rotterdam hub first.')
        return
      }
      onSubmit({
        kind: 'buyer',
        phase: isPilot ? 'pilot' : 'scale',
        route,
        incoterm,
        payTerm,
        rationale: text,
        at: Date.now(),
      })
      return
    }
    if (seat === 'producer') {
      onSubmit({
        kind: 'producer',
        phase: isPilot ? 'pilot' : 'scale',
        incoterm,
        payTerm,
        rationale: text,
        at: Date.now(),
      })
      return
    }
    onSubmit({
      kind: 'intermediary',
      phase: isPilot ? 'pilot' : 'scale',
      hubMargin: Math.min(0.5, Math.max(0, margin)),
      rationale: text,
      at: Date.now(),
    })
  }

  return (
    <form className="mission-decision" onSubmit={submit}>
      <p className="kicker">{isPilot ? 'Pilot decision' : 'Scale decision'}</p>
      <h2>{isPilot ? seatSpec.pilotPrompt : seatSpec.scalePrompt}</h2>
      <p className="mission-decision-context">
        You are deciding for the {label}: {isPilot ? '12 MT' : '44 MT'} a year, on the locked
        workbook lane.
      </p>

      {seat === 'buyer' ? (
        <fieldset className="mission-field">
          <legend>Route</legend>
          <div className="mission-choice-grid">
            <button
              type="button"
              className={route === 'direct' ? 'on' : ''}
              aria-pressed={route === 'direct'}
              onClick={() => setRoute('direct')}
            >
              <strong>Direct import</strong>
              <span>Pay for whole containers and carry the import overhead.</span>
            </button>
            <button
              type="button"
              className={route === 'hub' ? 'on' : ''}
              aria-pressed={route === 'hub'}
              onClick={() => setRoute('hub')}
            >
              <strong>Rotterdam hub</strong>
              <span>Buy cleared stock by the kilo; the hub consolidates.</span>
            </button>
          </div>
        </fieldset>
      ) : null}

      {seat === 'producer' ? (
        <p className="mission-seat-note">
          Your seat quotes terms. The buyer’s route is not yours to choose; the 3D view shows
          the workbook’s cheaper route at this volume.
        </p>
      ) : null}

      {seat === 'intermediary' ? (
        <p className="mission-seat-note">
          The buyer chooses the cheaper landed route. Set a margin, then watch whether the hub
          still beats their direct option.
        </p>
      ) : null}

      {seat !== 'intermediary' ? (
        <div className="mission-field-row">
          <label className="mission-field">
            <span>Incoterm</span>
            <select value={incoterm} onChange={(event) => setIncoterm(event.target.value as Incoterm)}>
              {INCOTERMS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="mission-field">
            <span>Payment term</span>
            <select value={payTerm} onChange={(event) => setPayTerm(event.target.value as PayTerm)}>
              {PAY_TERMS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}

      {seat === 'intermediary' ? (
        <label className="mission-field mission-margin-field">
          <span>
            Hub margin <b>{pct(margin, 2)}</b>
          </span>
          <input
            type="range"
            min={0}
            max={0.2}
            step={0.0025}
            value={margin}
            onChange={(event) => setMargin(Number(event.target.value))}
          />
        </label>
      ) : null}

      <label className="mission-field">
        <span>Why this choice?</span>
        <textarea
          value={rationale}
          rows={4}
          maxLength={1200}
          placeholder="Name the cost, risk or cash trade-off you are choosing."
          onChange={(event) => setRationale(event.target.value)}
        />
      </label>
      {error ? (
        <p className="mission-coach-error" role="status">
          {error}
        </p>
      ) : null}
      <button type="submit" className="mission-primary">
        Commit {isPilot ? 'pilot' : 'scale'} decision
      </button>
    </form>
  )
}

export function MissionChecks({
  checks,
  answers,
  onAnswer,
}: {
  checks: MissionCheck[]
  answers: Record<string, string>
  onAnswer: (checkId: string, optionId: string) => void
}) {
  return (
    <section className="mission-checks" aria-label="Concept checks">
      <p className="kicker">Diagnostic checks</p>
      <h2>Six ideas, no leaderboard.</h2>
      <p className="mission-check-intro">
        These diagnose the original mission. The transfer bench is the final test. Pick one answer,
        read the explanation, and revise; no points are recorded.
      </p>
      {checks.map((check, index) => {
        const answer = answers[check.id]
        const correct = answer === check.correct
        return (
          <fieldset className="mission-check" key={check.id}>
            <legend>
              {index + 1}. {check.prompt}
            </legend>
            <div className="mission-check-options">
              {check.options.map((option) => (
                <label key={option.id} className={answer === option.id ? 'on' : ''}>
                  <input
                    type="radio"
                    name={check.id}
                    value={option.id}
                    checked={answer === option.id}
                    onChange={() => onAnswer(check.id, option.id)}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
            {answer ? (
              <p className={correct ? 'mission-check-feedback ok' : 'mission-check-feedback'}>
                <strong>{correct ? 'Matches the model.' : 'Not yet — read the explanation and try again.'}</strong>{' '}
                {check.explanation}
              </p>
            ) : null}
          </fieldset>
        )
      })}
    </section>
  )
}

const LEVEL_NAMES = ['Not yet', 'Tried', 'Applied', 'Used in rationale'] as const

export function MissionMastery({ entries }: { entries: MissionMasteryEntry[] }) {
  return (
    <section className="mission-mastery" aria-label="Mastery evidence">
      <p className="kicker">Diagnostic profile</p>
      <h2>What the diagnostics reveal.</h2>
      <p className="mission-check-intro">
        A level is diagnostic evidence from the six checks, not a final grade. The transfer bench is
        the mastery gate because it asks you to move the idea to a new case.
      </p>
      <ol>
        {entries.map((entry) => (
          <li key={entry.dimension}>
            <div>
              <strong>{entry.label}</strong>
              <span>{LEVEL_NAMES[entry.level]}</span>
            </div>
            <div className="mission-pips" aria-hidden="true">
              {[1, 2, 3].map((level) => (
                <i key={level} className={level <= entry.level ? 'on' : ''} />
              ))}
            </div>
            <p>{entry.evidence}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function MissionSources({ sources }: { sources: MissionSource[] }) {
  return (
    <section className="mission-sources" aria-label="Sources and assumptions">
      <p className="kicker">Sources and assumptions</p>
      <h2>What this mission is allowed to claim.</h2>
      <ul>
        {sources.map((source) => (
          <li key={source.id}>
            <div>
              <strong>{source.title}</strong>
              <em>
                {source.publisher} · as of {source.asOf} · {source.status}
              </em>
            </div>
            <p>{source.note}</p>
            {source.url ? (
              <a href={source.url} target="_blank" rel="noreferrer">
                Open source
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

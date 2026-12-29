import { useEffect, useMemo, useState } from 'react'
import { MissionCoach, MissionDebriefCoach } from '../components/MissionCoach'
import {
  MissionChecks,
  MissionDecisionForm,
  MissionMastery,
  MissionNumbers,
  MissionSources,
} from '../components/MissionPanels'
import { MissionVoyage } from '../components/MissionVoyage'
import { mt } from '../format'
import {
  FIRST_MISSION,
  FIRST_MISSION_ID,
  FIRST_MISSION_VERSION,
  MISSION_PHASES,
  buildMissionFacts,
  buildMissionState,
  checksForSeat,
  evaluateMastery,
  factsForRole,
  freshProgress,
  type MissionDecision,
  type MissionDecisionPhase,
  type MissionPhaseId,
  type MissionProgress,
  type MissionRole,
} from '../missions'

const ROLE_ORDER: MissionRole[] = ['producer', 'buyer', 'intermediary']
const LAST_SEAT_KEY = `fairway:v1:mission:${FIRST_MISSION_ID}:last-seat`
const STORAGE_PREFIX = `fairway:v1:mission:${FIRST_MISSION_ID}:`
const EMPTY_DECISIONS: MissionDecision[] = []

function storageKey(seat: MissionRole): string {
  return `${STORAGE_PREFIX}${seat}`
}

function isRole(value: string | null): value is MissionRole {
  return value === 'producer' || value === 'buyer' || value === 'intermediary'
}

function readLastSeat(): string | null {
  try {
    return window.localStorage.getItem(LAST_SEAT_KEY)
  } catch {
    return null
  }
}

function writeLastSeat(seat: MissionRole | null) {
  try {
    if (seat) window.localStorage.setItem(LAST_SEAT_KEY, seat)
    else window.localStorage.removeItem(LAST_SEAT_KEY)
  } catch {
    // Private mode: the run can still continue in memory.
  }
}

function readProgress(seat: MissionRole): MissionProgress | null {
  try {
    const raw = window.localStorage.getItem(storageKey(seat))
    if (!raw) return null
    const parsed = JSON.parse(raw) as MissionProgress
    if (
      parsed.version !== 1 ||
      parsed.missionId !== FIRST_MISSION_ID ||
      parsed.specVersion !== FIRST_MISSION_VERSION ||
      parsed.seat !== seat
    ) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function writeProgress(progress: MissionProgress) {
  try {
    window.localStorage.setItem(storageKey(progress.seat), JSON.stringify(progress))
  } catch {
    // The mission still works when storage is unavailable.
  }
}

function savedFlags(): Record<MissionRole, boolean> {
  return {
    producer: Boolean(readProgress('producer')),
    buyer: Boolean(readProgress('buyer')),
    intermediary: Boolean(readProgress('intermediary')),
  }
}

function RegulatoryNotice() {
  return (
    <aside className="mission-regulation">
      <p className="kicker">Live status · teaching counterfactual</p>
      <h2>{FIRST_MISSION.regulatory.headline}</h2>
      <p>{FIRST_MISSION.regulatory.status}</p>
    </aside>
  )
}

function SeatPicker({
  saved,
  onStart,
}: {
  saved: Record<MissionRole, boolean>
  onStart: (seat: MissionRole) => void
}) {
  return (
    <div className="mission-picker">
      <header className="view-head mission-head">
        <p className="kicker">Mission 01 · {FIRST_MISSION.minutes} minutes</p>
        <h1>Choose the chair before the volume grows.</h1>
        <p>
          One locked lane, Namibia chilled beef to Helsinki through Rotterdam. The order starts
          at 12 MT and grows to 44 MT. Your seat changes which trade-off matters.
        </p>
      </header>

      <div className="mission-seat-grid">
        {ROLE_ORDER.map((role) => {
          const seat = FIRST_MISSION.seats[role]
          return (
            <button
              key={role}
              type="button"
              className={`mission-seat-card mission-seat-${role}`}
              onClick={() => onStart(role)}
            >
              <span className="kicker">{seat.label}</span>
              <strong>{seat.short}</strong>
              <span className="mission-seat-objective">{seat.objective}</span>
              <span className="mission-seat-cta">{saved[role] ? 'Resume saved run' : 'Sit here'}</span>
            </button>
          )
        })}
      </div>

      <div className="mission-picker-notes">
        <div>
          <p className="kicker">What you will do</p>
          <p>
            Read the landed-cost chain, decide for 12 MT, watch the order grow to 44 MT,
            re-decide, then test the reasoning. No points and no leaderboard.
          </p>
        </div>
        <div>
          <p className="kicker">Guest-first</p>
          <p>
            Progress stays in this browser. The AI coach uses the existing server-side keys and
            this mission’s source pack. It does not see other seats’ notes.
          </p>
        </div>
      </div>

      <RegulatoryNotice />
      <p className="mission-picker-foot">
        The locked workbook remains Direct €16.01/kg, Rotterdam hub €17.39/kg and 12.1 MT
        break-even. Other lanes remain planning cases.
      </p>
    </div>
  )
}

export function Mission() {
  const [progress, setProgress] = useState<MissionProgress | null>(null)
  const [saved, setSaved] = useState<Record<MissionRole, boolean>>({
    producer: false,
    buyer: false,
    intermediary: false,
  })
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const flags = savedFlags()
    setSaved(flags)
    const last = readLastSeat()
    if (isRole(last) && flags[last]) {
      const found = readProgress(last)
      if (found) setProgress(found)
    }
    setReady(true)
  }, [])

  const seat = progress?.seat ?? 'producer'
  const decisions = progress?.decisions ?? EMPTY_DECISIONS
  const phase = progress?.phase ?? 'brief'
  const seatSpec = FIRST_MISSION.seats[seat]

  const pilotState = useMemo(
    () =>
      buildMissionState(FIRST_MISSION, seat, decisions, {
        scope: 'pilot',
        volume: FIRST_MISSION.pilotMt,
      }),
    [seat, decisions],
  )
  const scalePreviewState = useMemo(
    () =>
      buildMissionState(FIRST_MISSION, seat, decisions, {
        scope: 'scale',
        volume: FIRST_MISSION.scaleMt,
      }),
    [seat, decisions],
  )
  const scaleState = useMemo(
    () => buildMissionState(FIRST_MISSION, seat, decisions, { scope: 'scale' }),
    [seat, decisions],
  )
  const activeState =
    phase === 'scale'
      ? scalePreviewState
      : phase === 'scale-result' || phase === 'debrief'
        ? scaleState
        : pilotState
  const activeFacts = useMemo(
    () => factsForRole(buildMissionFacts(FIRST_MISSION, activeState, seat), seat),
    [activeState, seat],
  )
  const checks = useMemo(() => checksForSeat(FIRST_MISSION, seat), [seat])
  const mastery = useMemo(
    () => (progress ? evaluateMastery(FIRST_MISSION, seat, progress) : []),
    [progress, seat],
  )
  const phaseIndex = MISSION_PHASES.findIndex((item) => item.id === phase)

  function updateProgress(updater: (current: MissionProgress) => MissionProgress) {
    setProgress((current) => {
      if (!current) return current
      const next = { ...updater(current), updatedAt: Date.now() }
      writeProgress(next)
      return next
    })
  }

  function startSeat(nextSeat: MissionRole) {
    const existing = readProgress(nextSeat)
    const next = existing ?? freshProgress(FIRST_MISSION, nextSeat)
    writeLastSeat(nextSeat)
    writeProgress(next)
    setSaved((current) => ({ ...current, [nextSeat]: true }))
    setProgress(next)
  }

  function changeSeat() {
    writeLastSeat(null)
    setSaved(savedFlags())
    setProgress(null)
  }

  function restart() {
    if (!progress) return
    if (progress.decisions.length > 0 && !window.confirm('Restart this mission and clear this seat’s saved progress?')) {
      return
    }
    const next = freshProgress(FIRST_MISSION, progress.seat)
    writeProgress(next)
    setProgress(next)
  }

  function go(nextPhase: MissionPhaseId) {
    updateProgress((current) => ({ ...current, phase: nextPhase }))
  }

  function submitDecision(phaseToChange: MissionDecisionPhase, decision: MissionDecision) {
    updateProgress((current) => ({
      ...current,
      decisions: [...current.decisions.filter((item) => item.phase !== phaseToChange), decision],
      phase: phaseToChange === 'pilot' ? 'pilot-result' : 'scale-result',
    }))
  }

  if (!ready) {
    return (
      <section className="view mission-view">
        <p className="kicker">Mission 01</p>
        <h1>Opening the lane…</h1>
      </section>
    )
  }

  if (!progress) {
    return (
      <section className="view mission-view">
        <SeatPicker saved={saved} onStart={startSeat} />
      </section>
    )
  }

  const showMap = phase !== 'brief'
  const current = MISSION_PHASES[phaseIndex]
  const resultMode = phase === 'pilot-result' || phase === 'scale-result' || phase === 'debrief'

  return (
    <section className="view mission-view">
      <div className="mission-topbar">
        <div>
          <p className="kicker">Mission 01 · {seatSpec.label}</p>
          <h1>{FIRST_MISSION.title}</h1>
          <p>
            {mt(FIRST_MISSION.pilotMt)} → {mt(FIRST_MISSION.scaleMt)} a year · {seatSpec.short}
          </p>
        </div>
        <div className="mission-topbar-actions">
          <span>{current?.label ?? phase}</span>
          <button type="button" onClick={restart}>
            Restart
          </button>
          <button type="button" onClick={changeSeat}>
            Change seat
          </button>
        </div>
      </div>

      <ol className="mission-progress" aria-label="Mission phases">
        {MISSION_PHASES.map((item, index) => (
          <li
            key={item.id}
            className={index < phaseIndex ? 'done' : index === phaseIndex ? 'on' : ''}
            aria-current={index === phaseIndex ? 'step' : undefined}
          >
            <span>{String(index + 1).padStart(2, '0')}</span>
            {item.short}
          </li>
        ))}
      </ol>

      <div className="mission-grid">
        <main className="mission-main">
          {phase === 'brief' ? (
            <section className="mission-panel mission-brief">
              <p className="kicker">Your chair</p>
              <h2>{seatSpec.label}</h2>
              <p className="mission-brief-role">{seatSpec.short}</p>
              <p className="mission-brief-text">{seatSpec.brief}</p>
              <p className="mission-objective">
                <strong>Objective.</strong> {seatSpec.objective}
              </p>
              <p className="quiet">
                The locked workbook is the reference. The live market-access status below is not
                the same thing as the tariff teaching baseline.
              </p>
              <RegulatoryNotice />
              <div className="mission-actions">
                <button type="button" className="mission-primary" onClick={() => go('read')}>
                  Read the chain
                </button>
              </div>
            </section>
          ) : null}

          {phase === 'read' ? (
            <section className="mission-panel mission-read">
              <p className="kicker">Read the chain</p>
              <h2>The same lane, two very different prices.</h2>
              <p>
                Direct pays for whole containers and the importer’s overhead. The hub consolidates
                many orders, clears the stock and sells kilos. At 12 MT the direct box is only
                about half full; at 44 MT the fixed costs have somewhere to spread.
              </p>
              <div className="mission-fact-strip">
                <span>12 MT: hub wins by a cent</span>
                <span>44 MT: Direct wins by €1.38/kg</span>
                <span>Break-even: 12.1 MT</span>
              </div>
              <div className="mission-actions">
                <button type="button" className="mission-primary" onClick={() => go('pilot')}>
                  Make the pilot decision
                </button>
              </div>
            </section>
          ) : null}

          {phase === 'pilot' ? (
            <MissionDecisionForm
              key={`pilot-${seat}`}
              seatSpec={seatSpec}
              seat={seat}
              phase="pilot"
              state={pilotState}
              onSubmit={(decision) => submitDecision('pilot', decision)}
            />
          ) : null}

          {phase === 'pilot-result' ? (
            <section className="mission-panel">
              <p className="kicker">Pilot consequence</p>
              <h2>The 12 MT answer is not the 44 MT answer.</h2>
              <p>
                {seat === 'buyer'
                  ? 'The workbook shows which route is cheaper at 12 MT. The hub edge is tiny, because the direct container is only just half full. The real question is what happens when the order grows.'
                  : seat === 'producer'
                    ? 'The invoice changes with the Incoterm, but the legs you fund change too. The 3D view keeps the route in view; your seat is about cash and risk as much as price.'
                    : 'At 12 MT the buyer’s direct alternative is weak. Your margin can sit near the top of the range. The cap is not a fixed fact of the market; it moves with the buyer’s volume.'}
              </p>
              <div className="mission-actions">
                <button type="button" className="mission-primary" onClick={() => go('scale')}>
                  Take the order to 44 MT
                </button>
              </div>
            </section>
          ) : null}

          {phase === 'scale' ? (
            <section className="mission-panel mission-scale-event">
              <p className="kicker">Scale event</p>
              <h2>The retailer grows the programme to 44 MT.</h2>
              <p>
                Two containers now fill completely. The direct route carries its own fixed import
                overhead over more kilos. The buyer’s outside option just got stronger.
              </p>
              <MissionNumbers state={scalePreviewState} seat={seat} />
              <MissionDecisionForm
                key={`scale-${seat}`}
                seatSpec={seatSpec}
                seat={seat}
                phase="scale"
                state={scalePreviewState}
                onSubmit={(decision) => submitDecision('scale', decision)}
              />
            </section>
          ) : null}

          {phase === 'scale-result' ? (
            <section className="mission-panel">
              <p className="kicker">Scale consequence</p>
              <h2>Fixed costs have somewhere to spread.</h2>
              <p>
                {seat === 'buyer'
                  ? 'At 44 MT the direct containers fill. The direct route’s fixed overhead is now spread across two full boxes, while the hub keeps its margin on every kilo.'
                  : seat === 'producer'
                    ? 'A larger programme changes the cash and risk you are being asked to carry, even when the invoice looks more impressive. Compare the funded legs, not just the top line.'
                    : 'The buyer can now fill containers and carry the import overhead. Your margin headroom has to respect that outside option; price alone may no longer keep the account.'}
              </p>
              <div className="mission-actions">
                <button type="button" className="mission-primary" onClick={() => go('debrief')}>
                  Go to the debrief
                </button>
              </div>
            </section>
          ) : null}

          {phase === 'debrief' ? (
            <>
              <section className="mission-panel mission-debrief-intro">
                <p className="kicker">Debrief</p>
                <h2>What did the volume change?</h2>
                <p>
                  You have the workbook comparison at 12 MT and 44 MT. Check the six ideas, then
                  ask the coach to connect your rationale to the evidence.
                </p>
              </section>
              <MissionChecks
                checks={checks}
                answers={progress.checks}
                onAnswer={(checkId, optionId) =>
                  updateProgress((currentValue) => ({
                    ...currentValue,
                    checks: { ...currentValue.checks, [checkId]: optionId },
                  }))
                }
              />
              <MissionMastery entries={mastery} />
              <MissionDebriefCoach
                spec={FIRST_MISSION}
                seat={seat}
                phase={phase}
                decisions={decisions}
                facts={activeFacts}
                checks={progress.checks}
              />
              <MissionSources sources={FIRST_MISSION.sources} />
            </>
          ) : null}

          {showMap && current ? (
            <section className="mission-map-card" aria-label="3D lane consequence">
              <div className="mission-map-head">
                <p className="kicker">3D lane · {activeState.route === 'direct' ? 'Direct' : 'Rotterdam hub'}</p>
                <span>
                  {mt(activeState.volume)} · {activeState.inputs.incoterm} · {activeState.inputs.payTerm}
                </span>
              </div>
              <MissionVoyage state={activeState} />
              <p className="mission-map-foot">
                Route in view at {mt(activeState.volume)}. The cost stack is the workbook landed
                cost; the atlas imagery is credited on the Method page.
              </p>
            </section>
          ) : null}

          {phase === 'pilot-result' || phase === 'scale-result' || phase === 'debrief' ? (
            <MissionNumbers state={activeState} seat={seat} revealInsight={resultMode} />
          ) : null}

          {phase === 'read' || phase === 'pilot' ? (
            <MissionNumbers state={activeState} seat={seat} />
          ) : null}

          {phase === 'brief' ? (
            <section className="mission-panel mission-how">
              <p className="kicker">How the 36 minutes work</p>
              <ol>
                {MISSION_PHASES.map((item) => (
                  <li key={item.id}>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </main>

        <aside className="mission-aside">
          <MissionCoach
            spec={FIRST_MISSION}
            seat={seat}
            phase={phase}
            decisions={decisions}
            facts={activeFacts}
          />
          <div className="mission-aside-note">
            <p className="kicker">Guest run</p>
            <p>
              Saved in this browser only. Nothing is uploaded to Supabase. No AI chat transcript
              is stored.
            </p>
          </div>
        </aside>
      </div>
    </section>
  )
}

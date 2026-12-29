import { useEffect, useMemo, useRef, useState } from "react";
import { MissionCoach, MissionDebriefCoach } from "../components/MissionCoach";
import {
  MissionChecks,
  MissionDecisionForm,
  MissionMastery,
  MissionSources,
} from "../components/MissionPanels";
import { MissionVoyage } from "../components/MissionVoyage";
import { SimHeader } from "../components/SimHeader";
import { SimSeatCards } from "../components/SimSeatCards";
import { eur, eurKg, mt, num, pct } from "../format";
import { BASELINE, type Inputs, type RouteId } from "../model";
import {
  FIRST_MISSION,
  MISSION_PHASES,
  beginMissionSeat,
  buildMissionFacts,
  buildMissionState,
  checksForSeat,
  evaluateMastery,
  factsForRole,
  freshProgress,
  isMissionRole,
  missionSavedFlags,
  missionStateForPhase,
  readLastMissionSeat,
  readMissionProgress,
  writeMissionProgress,
  type MissionDecision,
  type MissionDecisionPhase,
  type MissionInboxMessage,
  type MissionProgress,
  type MissionRole,
} from "../missions";

const ROLE_CAVEAT: Record<MissionRole, string> = {
  producer:
    "Net receipts are invoice minus the legs this Incoterm puts on the producer. Production cost is outside the workbook.",
  buyer:
    "Gross margin is wholesale sales minus landed cost. Retail operating costs and VAT are outside the workbook.",
  intermediary:
    "Hub margin is the spread over buy-in landed cost. Hub overhead, customer mix and inventory financing are outside the workbook.",
};

function routeName(route: RouteId): string {
  return route === "direct" ? "Direct" : "Rotterdam hub";
}

function lineValue(line: { value: number; hint?: string }): string {
  if (line.hint === "€ / kg") return eurKg(line.value);
  if (line.hint === "spoilage rate") return pct(line.value);
  return eur(line.value, 0);
}

function CockpitMetric({
  label,
  value,
  note,
  onWhy,
}: {
  label: string;
  value: string;
  note?: string;
  onWhy?: () => void;
}) {
  return (
    <div className="cockpit-metric">
      <span>{label}</span>
      <strong>{value}</strong>
      <em>{note ?? ""}</em>
      {onWhy ? (
        <button type="button" onClick={onWhy}>
          Why?
        </button>
      ) : null}
    </div>
  );
}

function Inbox({ messages }: { messages: MissionInboxMessage[] }) {
  return (
    <section className="cockpit-card cockpit-inbox">
      <div className="cockpit-card-head">
        <p className="kicker">Inbox</p>
        <span>{messages.length}</span>
      </div>
      <div className="cockpit-messages">
        {messages.map((message, index) => (
          <article key={`${message.phase}-${message.from}-${index}`}>
            <div>
              <span>{message.from}</span>
              <em>{message.phase === "pilot" ? "Pilot" : "Scale"}</em>
            </div>
            <strong>{message.subject}</strong>
            <p>{message.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Mission({ inputs = BASELINE }: { inputs?: Inputs }) {
  const [progress, setProgress] = useState<MissionProgress | null>(null);
  const [saved, setSaved] = useState<Record<MissionRole, boolean>>({
    producer: false,
    buyer: false,
    intermediary: false,
  });
  const [ready, setReady] = useState(false);
  const [coachPrompt, setCoachPrompt] = useState<{ id: number; question: string } | null>(null);
  const [voyage, setVoyage] = useState(1);
  const promptId = useRef(0);
  const animation = useRef<number | null>(null);

  useEffect(() => {
    const flags = missionSavedFlags();
    setSaved(flags);
    const last = readLastMissionSeat();
    if (isMissionRole(last) && flags[last]) {
      const found = readMissionProgress(last);
      if (found) setProgress(found);
    }
    setReady(true);
  }, []);

  const seat = progress?.seat ?? "producer";
  const decisions = progress?.decisions ?? [];
  const phase = progress?.phase ?? "brief";
  const seatSpec = FIRST_MISSION.seats[seat];

  const pilotState = useMemo(
    () =>
      buildMissionState(FIRST_MISSION, seat, decisions, {
        scope: "pilot",
        volume: FIRST_MISSION.pilotMt,
      }),
    [seat, decisions],
  );
  const scalePreviewState = useMemo(
    () =>
      buildMissionState(FIRST_MISSION, seat, decisions, {
        scope: "scale",
        volume: FIRST_MISSION.scaleMt,
      }),
    [seat, decisions],
  );
  const scaleState = useMemo(
    () => buildMissionState(FIRST_MISSION, seat, decisions, { scope: "scale" }),
    [seat, decisions],
  );
  const activeState = useMemo(
    () => missionStateForPhase(FIRST_MISSION, seat, decisions, phase),
    [seat, decisions, phase],
  );
  const activeFacts = useMemo(
    () => factsForRole(buildMissionFacts(FIRST_MISSION, activeState, seat), seat),
    [activeState, seat],
  );
  const checks = useMemo(() => checksForSeat(FIRST_MISSION, seat), [seat]);
  const mastery = useMemo(
    () => (progress ? evaluateMastery(FIRST_MISSION, seat, progress) : []),
    [progress, seat],
  );
  const phaseIndex = MISSION_PHASES.findIndex((item) => item.id === phase);
  const current = MISSION_PHASES[phaseIndex];

  useEffect(() => {
    setVoyage(1);
  }, [activeState]);

  useEffect(() => {
    setCoachPrompt(null);
  }, [phase, decisions.length]);

  useEffect(
    () => () => {
      if (animation.current !== null) cancelAnimationFrame(animation.current);
    },
    [],
  );

  function updateProgress(updater: (currentValue: MissionProgress) => MissionProgress) {
    setProgress((currentValue) => {
      if (!currentValue) return currentValue;
      const next = { ...updater(currentValue), updatedAt: Date.now() };
      writeMissionProgress(next);
      return next;
    });
  }

  function startSeat(nextSeat: MissionRole) {
    const next = beginMissionSeat(nextSeat);
    setSaved((currentValue) => ({ ...currentValue, [nextSeat]: true }));
    setProgress(next);
  }

  function go(nextPhase: MissionProgress["phase"]) {
    updateProgress((currentValue) => ({ ...currentValue, phase: nextPhase }));
  }

  function restart() {
    if (!progress) return;
    if (
      progress.decisions.length > 0 &&
      !window.confirm("Restart this mission and clear this seat’s saved progress?")
    ) {
      return;
    }
    const next = freshProgress(FIRST_MISSION, progress.seat);
    writeMissionProgress(next);
    setProgress(next);
  }

  function submitDecision(phaseToChange: MissionDecisionPhase, decision: MissionDecision) {
    updateProgress((currentValue) => ({
      ...currentValue,
      decisions: [
        ...currentValue.decisions.filter((item) => item.phase !== phaseToChange),
        decision,
      ],
      phase: phaseToChange === "pilot" ? "pilot-result" : "scale-result",
    }));
  }

  function askWhy(question: string) {
    promptId.current += 1;
    setCoachPrompt({ id: promptId.current, question });
  }

  function replayRoute() {
    if (animation.current !== null) cancelAnimationFrame(animation.current);
    const start = performance.now();
    setVoyage(0.04);
    const tick = (now: number) => {
      const next = Math.min(1, 0.04 + ((now - start) / 4200) * 0.96);
      setVoyage(next);
      if (next < 1) animation.current = requestAnimationFrame(tick);
      else animation.current = null;
    };
    animation.current = requestAnimationFrame(tick);
  }

  if (!ready) {
    return (
      <div className="sim-page cockpit-page">
        <SimHeader inputs={inputs} />
        <p className="sim-loading">Opening the mission…</p>
      </div>
    );
  }

  if (!progress) {
    return (
      <div className="sim-page cockpit-page">
        <SimHeader inputs={inputs} />
        <section className="cockpit-picker">
          <p className="kicker">Mission 01 · {FIRST_MISSION.minutes} minutes</p>
          <h1>Choose the chair.</h1>
          <p>
            One locked lane. 12 MT, then 44 MT. Pick the seat whose decision you are willing to
            defend.
          </p>
          <SimSeatCards saved={saved} onStart={startSeat} />
        </section>
      </div>
    );
  }

  if (phase === "debrief") {
    const finalLanded =
      scaleState.route === "direct"
        ? scaleState.sim.direct.landedPerSaleableKg
        : scaleState.sim.hub.landedPerSaleableKg;
    return (
      <div className="sim-page debrief-page">
        <SimHeader inputs={inputs} />
        <header className="debrief-top">
          <div>
            <p className="kicker">Mission 01 · Debrief · {seatSpec.label}</p>
            <h1>
              The route flipped.
              <em>Show the reasoning.</em>
            </h1>
            <p>
              Check the six ideas, then defend the decision to the coach. The evidence profile
              updates as you answer; no points are assigned.
            </p>
          </div>
          <div className="debrief-actions">
            <button type="button" onClick={restart}>
              Restart mission
            </button>
            <button type="button" onClick={() => (window.location.hash = "/")}>
              Choose another seat
            </button>
          </div>
        </header>

        <section className="debrief-stage">
          <div className="debrief-map">
            <MissionVoyage state={scaleState} progress={1} />
          </div>
          <div className="debrief-stage-copy">
            <p className="kicker">Final state</p>
            <h2>
              {mt(scaleState.volume)} · {routeName(scaleState.route)}
            </h2>
            <strong>{eurKg(finalLanded)}</strong>
            <p>
              Shelf life {num(scaleState.sim.remainingShelf[scaleState.route], 0)} days · cash cycle{" "}
              {num(scaleState.books.cashDays, 0)} days
            </p>
          </div>
        </section>

        <div className="debrief-grid">
          <div className="debrief-main">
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
          </div>
          <aside className="debrief-side">
            <MissionDebriefCoach
              spec={FIRST_MISSION}
              seat={seat}
              phase={phase}
              decisions={decisions}
              facts={activeFacts}
              checks={progress.checks}
            />
            <MissionCoach
              spec={FIRST_MISSION}
              seat={seat}
              phase={phase}
              decisions={decisions}
              facts={activeFacts}
              prompt={coachPrompt}
            />
            <MissionSources sources={FIRST_MISSION.sources} />
          </aside>
        </div>
      </div>
    );
  }

  const chosenLanded =
    activeState.route === "direct"
      ? activeState.sim.direct.landedPerSaleableKg
      : activeState.sim.hub.landedPerSaleableKg;
  const roleLabel =
    seat === "producer" ? "Net receipts" : seat === "buyer" ? "Gross margin" : "Hub margin";
  const roleNote =
    seat === "producer"
      ? "before production cost"
      : seat === "buyer"
        ? "before retail costs"
        : "over buy-in";
  const direct = activeState.sim.direct;
  const hub = activeState.sim.hub;
  const visibleMessages = seatSpec.inbox.filter((message) => {
    if (phase === "scale" || phase === "scale-result") return true;
    return message.phase === "pilot";
  });

  return (
    <div className="sim-page cockpit-page">
      <div className="cockpit">
        <header className="cockpit-top">
          <a className="cockpit-brand" href="#/">
            Fairway
          </a>
          <button
            type="button"
            className="cockpit-seat-link"
            onClick={() => (window.location.hash = "/")}
          >
            ← Seats
          </button>
          <div className="cockpit-title">
            <p className="kicker">Mission 01 · {seatSpec.label}</p>
            <h1>{FIRST_MISSION.title}</h1>
          </div>
          <div className="cockpit-phase">
            <span>
              Phase {phaseIndex + 1} / {MISSION_PHASES.length}
            </span>
            <strong>{current?.label ?? phase}</strong>
          </div>
          <div className="cockpit-actions">
            <button type="button" onClick={restart}>
              Restart
            </button>
          </div>
        </header>

        <ol className="cockpit-progress" aria-label="Mission phases">
          {MISSION_PHASES.map((item, index) => (
            <li
              key={item.id}
              className={index < phaseIndex ? "done" : index === phaseIndex ? "on" : ""}
              aria-current={index === phaseIndex ? "step" : undefined}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
              {item.short}
            </li>
          ))}
        </ol>

        <div className="cockpit-hud">
          <CockpitMetric
            label="Day"
            value={`${num(activeState.sim.doorToDoorDays[activeState.route], 0)} days`}
            note={routeName(activeState.route)}
            onWhy={() =>
              askWhy(
                `Why does the ${routeName(activeState.route)} route take ${num(activeState.sim.doorToDoorDays[activeState.route], 0)} days, and what does that time do to shelf life?`,
              )
            }
          />
          <CockpitMetric
            label="Landed"
            value={eurKg(chosenLanded)}
            note={`Direct ${eurKg(direct.landedPerSaleableKg)} · Hub ${eurKg(hub.landedPerSaleableKg)}`}
            onWhy={() =>
              askWhy(
                `Why is the landed cost ${eurKg(chosenLanded)} on ${routeName(activeState.route)} at ${mt(activeState.volume)}?`,
              )
            }
          />
          <CockpitMetric
            label="Break-even"
            value={activeState.sim.breakEvenMt === null ? "—" : mt(activeState.sim.breakEvenMt)}
            note="Direct versus hub"
            onWhy={() =>
              askWhy(
                `Why is the break-even volume ${mt(activeState.sim.breakEvenMt ?? 0)}, and what changes it?`,
              )
            }
          />
          <CockpitMetric
            label="Shelf life"
            value={`${num(activeState.sim.remainingShelf[activeState.route], 0)} days`}
            note={`Direct ${num(activeState.sim.remainingShelf.direct, 0)} · Hub ${num(activeState.sim.remainingShelf.hub, 0)}`}
            onWhy={() =>
              askWhy(
                `Why does the current route leave ${num(activeState.sim.remainingShelf[activeState.route], 0)} days of shelf life?`,
              )
            }
          />
          <CockpitMetric
            label="Cash cycle"
            value={`${num(activeState.books.cashDays, 0)} days`}
            note={activeState.inputs.payTerm}
            onWhy={() =>
              askWhy(
                `Why is the cash cycle ${num(activeState.books.cashDays, 0)} days, and who is carrying that cash?`,
              )
            }
          />
          <CockpitMetric
            label={roleLabel}
            value={eur(activeState.books.profit, 0)}
            note={roleNote}
            onWhy={() =>
              askWhy(
                `What does the ${seatSpec.label} seat earn or bear here, and what is still outside the workbook?`,
              )
            }
          />
        </div>

        <div className="cockpit-body">
          <aside className="cockpit-left">
            <section className="cockpit-card">
              <p className="kicker">Your chair</p>
              <h2>{seatSpec.label}</h2>
              <em>{seatSpec.short}</em>
              <p className="cockpit-objective">{seatSpec.objective}</p>
            </section>
            <Inbox messages={visibleMessages} />
            <section className="cockpit-card cockpit-ledger">
              <p className="kicker">Seat ledger</p>
              <h2>{activeState.books.title}</h2>
              <ul>
                {activeState.books.lines.map((line) => (
                  <li key={line.label}>
                    <span>{line.label}</span>
                    <b>{lineValue(line)}</b>
                  </li>
                ))}
              </ul>
              <p className="cockpit-caveat">{ROLE_CAVEAT[seat]}</p>
            </section>
            <details className="cockpit-status">
              <summary>Live market status</summary>
              <p>{FIRST_MISSION.regulatory.status}</p>
            </details>
          </aside>

          <main className="cockpit-stage">
            <div className="cockpit-map">
              <MissionVoyage state={activeState} progress={voyage} />
            </div>
            <div className="cockpit-map-controls">
              <button type="button" onClick={replayRoute}>
                Replay route
              </button>
              <input
                aria-label="Route position"
                type="range"
                min={0.04}
                max={1}
                step={0.01}
                value={voyage}
                onChange={(event) => setVoyage(Number(event.target.value))}
              />
              <span>{Math.round(voyage * 100)}%</span>
            </div>
            <div className="cockpit-map-badge">
              <span>{routeName(activeState.route)}</span>
              <b>{mt(activeState.volume)}</b>
            </div>
          </main>

          <aside className="cockpit-right">
            <MissionCoach
              spec={FIRST_MISSION}
              seat={seat}
              phase={phase}
              decisions={decisions}
              facts={activeFacts}
              prompt={coachPrompt}
            />
            <div className="cockpit-save">
              <p className="kicker">Guest run</p>
              <p>Saved in this browser. Nothing is uploaded to Supabase, and no chat is stored.</p>
            </div>
          </aside>
        </div>

        <section className="cockpit-dock">
          {phase === "brief" ? (
            <div className="cockpit-dock-copy">
              <p className="kicker">Brief</p>
              <h2>{seatSpec.label} at 12 MT.</h2>
              <p>{seatSpec.brief}</p>
              <p className="cockpit-live-inline">
                <strong>Live status.</strong> {FIRST_MISSION.regulatory.status}
              </p>
              <button type="button" className="mission-primary" onClick={() => go("read")}>
                Read the chain
              </button>
            </div>
          ) : null}

          {phase === "read" ? (
            <div className="cockpit-dock-copy">
              <p className="kicker">Read the chain</p>
              <h2>The same lane, two very different prices.</h2>
              <p>
                Direct pays for whole containers and the importer’s overhead. The hub consolidates
                many orders, clears the stock and sells kilos. At 12 MT the direct box is only about
                half full; at 44 MT the fixed costs have somewhere to spread.
              </p>
              <div className="cockpit-compare">
                <div>
                  <span>Direct</span>
                  <strong>{eurKg(direct.landedPerSaleableKg)}</strong>
                  <em>
                    {num(direct.containers)} {direct.containers === 1 ? "container" : "containers"}{" "}
                    · {pct(direct.fillRate, 1)} fill
                  </em>
                </div>
                <div>
                  <span>Rotterdam hub</span>
                  <strong>{eurKg(hub.landedPerSaleableKg)}</strong>
                  <em>Margin {pct(activeState.inputs.hubMargin, 2)} · consolidation</em>
                </div>
              </div>
              <button type="button" className="mission-primary" onClick={() => go("pilot")}>
                Issue the pilot order
              </button>
            </div>
          ) : null}

          {phase === "pilot" ? (
            <MissionDecisionForm
              key={`pilot-${seat}`}
              seatSpec={seatSpec}
              seat={seat}
              phase="pilot"
              state={pilotState}
              onSubmit={(decision) => submitDecision("pilot", decision)}
            />
          ) : null}

          {phase === "pilot-result" ? (
            <div className="cockpit-dock-copy">
              <p className="kicker">Pilot consequence</p>
              <h2>The 12 MT answer is not the 44 MT answer.</h2>
              <p>
                {seat === "buyer"
                  ? "The workbook shows which route is cheaper at 12 MT. The hub edge is tiny because the direct container is only just half full. The real question is what happens when the order grows."
                  : seat === "producer"
                    ? "The invoice changes with the Incoterm, but the legs you fund change too. Your seat is about cash and risk as much as price."
                    : "At 12 MT the buyer’s direct alternative is weak, so your margin can sit near the top of the range. That cap moves with the buyer’s volume."}
              </p>
              <button type="button" className="mission-primary" onClick={() => go("scale")}>
                Take the order to 44 MT
              </button>
            </div>
          ) : null}

          {phase === "scale" ? (
            <div className="cockpit-dock-copy">
              <p className="kicker">Scale event</p>
              <h2>The retailer grows the programme to 44 MT.</h2>
              <p>
                Two containers now fill completely. The direct route carries its own fixed import
                overhead over more kilos. The buyer’s outside option just got stronger.
              </p>
              <MissionDecisionForm
                key={`scale-${seat}`}
                seatSpec={seatSpec}
                seat={seat}
                phase="scale"
                state={scalePreviewState}
                onSubmit={(decision) => submitDecision("scale", decision)}
              />
            </div>
          ) : null}

          {phase === "scale-result" ? (
            <div className="cockpit-dock-copy">
              <p className="kicker">Scale consequence</p>
              <h2>Fixed costs have somewhere to spread.</h2>
              <p>
                {seat === "buyer"
                  ? "At 44 MT the direct containers fill. The direct route’s fixed overhead is now spread across two full boxes, while the hub keeps its margin on every kilo."
                  : seat === "producer"
                    ? "A larger programme changes the cash and risk you are being asked to carry, even when the invoice looks more impressive. Compare the funded legs, not just the top line."
                    : "The buyer can now fill containers and carry the import overhead. Your margin headroom has to respect that outside option; price alone may no longer keep the account."}
              </p>
              <button type="button" className="mission-primary" onClick={() => go("debrief")}>
                Go to the debrief
              </button>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

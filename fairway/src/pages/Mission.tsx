import { useEffect, useMemo, useRef, useState } from "react";
import { CohortSubmit } from "../components/CohortSubmit";
import { EvidencePanel } from "../components/EvidencePanel";
import { LedgerPanel } from "../components/LedgerPanel";
import { MissionCoach, MissionDebriefCoach } from "../components/MissionCoach";
import {
  MissionChecks,
  MissionDecisionForm,
  MissionMastery,
  MissionSources,
} from "../components/MissionPanels";
import { MissionVoyage } from "../components/MissionVoyage";
import { ScenarioLab } from "../components/ScenarioLab";
import { SimHeader } from "../components/SimHeader";
import { SimSeatCards } from "../components/SimSeatCards";
import { TransferBench } from "../components/TransferBench";
import { eur, eurKg, mt, num, pct } from "../format";
import { BASELINE, seatBooks, type Inputs, type RouteId } from "../model";
import {
  FIRST_MISSION,
  MISSION_PHASES,
  beginMissionSeat,
  buildMissionFacts,
  buildMissionRun,
  buildMissionState,
  challengeLink,
  checksForSeat,
  encodeLearningRecord,
  evaluateMastery,
  evaluateRoleOutcome,
  factsForRole,
  freshProgress,
  isMissionRole,
  learningRecordNote,
  makeChallenge,
  makeLearningRecord,
  missionSavedFlags,
  missionStateForPhase,
  negotiate,
  readChallenge,
  readCohortCode,
  readLastMissionSeat,
  readMissionProgress,
  writeMissionProgress,
  type MissionDecision,
  type MissionDecisionPhase,
  type MissionChallenge,
  type MissionInboxMessage,
  type MissionProgress,
  type MissionRole,
  type NegotiationReply,
  type RuntimeNodeId,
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
  primary = false,
}: {
  label: string;
  value: string;
  note?: string;
  onWhy?: () => void;
  primary?: boolean;
}) {
  return (
    <div className={`cockpit-metric ${primary ? "is-primary" : ""}`}>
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

function pressureLine(
  seat: MissionRole,
  volume: number,
  state: ReturnType<typeof buildMissionState>,
): string {
  const fill = pct(state.sim.direct.fillRate, 1);
  const direct = eurKg(state.sim.direct.landedPerSaleableKg);
  const hub = eurKg(state.sim.hub.landedPerSaleableKg);
  if (seat === "intermediary") {
    const cap = state.hubMarginCap;
    return cap === null
      ? `You are the hub. At ${volume} MT the buyer's outside option is set by the direct route.`
      : `You are the hub. At ${volume} MT the direct alternative caps your margin at ${pct(cap, 2)}. The buyer can see that number even if you do not show it.`;
  }
  if (seat === "producer") {
    return `You are the producer. The retailer is asking about terms, but the cash cycle and the funded legs are what your chair actually carries. The lane lands at ${direct} direct or ${hub} through the hub at ${volume} MT.`;
  }
  return `You are the buyer. At ${volume} MT the direct box is ${fill} full; direct is ${direct}, the hub ${hub}. The pilot and the scale do not have the same answer.`;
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

function NegotiationCard({
  reply,
  onAccept,
  onRevise,
  onHold,
}: {
  reply: NegotiationReply;
  onAccept: () => void;
  onRevise: () => void;
  onHold: () => void;
}) {
  return (
    <aside className={`negotiation-card is-${reply.stance}`}>
      <div className="negotiation-head">
        <p className="kicker">Counterparty reply · {reply.from}</p>
        <span>{reply.stance === "accepted" ? "Accepted" : "Countered"}</span>
      </div>
      <h3>{reply.headline}</h3>
      <p>{reply.body}</p>
      <p className="negotiation-round">
        Offer {reply.round} of {reply.maxRounds}
        {reply.stance === "countered"
          ? " · the next refusal is a walk-away"
          : reply.stance === "walked"
            ? " · the counterparty has left"
            : " · the counterparty has committed"}{" "}
        · they did not disclose their floor.
      </p>
      <div className="negotiation-actions">
        {reply.counter ? (
          <button type="button" className="mission-primary" onClick={onAccept}>
            Accept the counter · {reply.counterTerms}
          </button>
        ) : null}
        {reply.stance === "countered" ? (
          <button type="button" onClick={onRevise}>
            Revise my terms
          </button>
        ) : null}
        {reply.stance !== "accepted" ? (
          <button type="button" onClick={onHold}>
            {reply.stance === "walked" ? "Go to the loss debrief" : "Hold my terms"}
          </button>
        ) : null}
      </div>
      <p className="negotiation-policy">
        Terms are the role-play overlay. Landed cost, cash cycle, shelf life and margin cap stay
        workbook-locked.
      </p>
    </aside>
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
  const [runtimeDay, setRuntimeDay] = useState(0);
  const [instrumentsOpen, setInstrumentsOpen] = useState(false);
  const [rightTab, setRightTab] = useState<"coach" | "evidence" | "ledger">("coach");
  const [selectedNode, setSelectedNode] = useState<RuntimeNodeId | null>(null);
  const [showAlternative, setShowAlternative] = useState(false);
  const [challenge, setChallenge] = useState<MissionChallenge | null>(null);
  const [challengeStatus, setChallengeStatus] = useState("");
  const promptId = useRef(0);
  const animation = useRef<number | null>(null);

  useEffect(() => {
    const flags = missionSavedFlags();
    setSaved(flags);
    setChallenge(readChallenge());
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
  const activeRunBase = useMemo(() => buildMissionRun(activeState, 0), [activeState]);
  const activeRun = useMemo(
    () => buildMissionRun(activeState, runtimeDay),
    [activeState, runtimeDay],
  );
  const alternativeState = useMemo(() => {
    const altRoute: RouteId = activeState.route === "direct" ? "hub" : "direct";
    const altBooks = seatBooks(activeState.sim, seatSpec.seat, altRoute);
    return { ...activeState, route: altRoute, books: altBooks };
  }, [activeState, seatSpec.seat]);
  const alternativeRun = useMemo(
    () => buildMissionRun(alternativeState, runtimeDay),
    [alternativeState, runtimeDay],
  );
  const displayedState = showAlternative ? alternativeState : activeState;
  const displayedRun = showAlternative ? alternativeRun : activeRun;
  const missionOps = useMemo(
    () => ({
      nodes: activeRun.nodes.map((node) => ({
        id: node.id,
        name: node.name,
        cargoMt: node.cargoMt,
        status: node.status,
        risk: activeRun.risk.level,
        current: activeRun.currentNode === node.id,
      })),
      selected: selectedNode,
      volumeMt: activeState.volume,
      onSelect: (id: (typeof activeRun.nodes)[number]["id"]) => setSelectedNode(id),
    }),
    [activeRun, selectedNode, activeState.volume],
  );
  const checks = useMemo(() => checksForSeat(FIRST_MISSION, seat), [seat]);
  const mastery = useMemo(
    () => (progress ? evaluateMastery(FIRST_MISSION, seat, progress) : []),
    [progress, seat],
  );
  const phaseIndex = MISSION_PHASES.findIndex((item) => item.id === phase);
  const current = MISSION_PHASES[phaseIndex];

  useEffect(() => {
    setCoachPrompt(null);
  }, [phase, decisions.length]);

  useEffect(() => {
    if (animation.current !== null) {
      cancelAnimationFrame(animation.current);
      animation.current = null;
    }
    const total = activeRunBase.timelineDays;
    if (phase === "pilot-result" || phase === "scale-result") {
      const start = performance.now();
      setRuntimeDay(0);
      const tick = (now: number) => {
        const next = Math.min(total, ((now - start) / 4200) * total);
        setRuntimeDay(next);
        if (next < total) animation.current = requestAnimationFrame(tick);
        else animation.current = null;
      };
      animation.current = requestAnimationFrame(tick);
    } else {
      setRuntimeDay(total);
    }
    return () => {
      if (animation.current !== null) {
        cancelAnimationFrame(animation.current);
        animation.current = null;
      }
    };
  }, [activeState, phase, activeRunBase.timelineDays]);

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
      negotiation: {
        pilot: currentValue.negotiation?.pilot ?? 0,
        scale: currentValue.negotiation?.scale ?? 0,
        [phaseToChange]: (currentValue.negotiation?.[phaseToChange] ?? 0) + 1,
      },
      phase: phaseToChange === "pilot" ? "pilot-result" : "scale-result",
    }));
  }

  function walkAway(phase: MissionDecisionPhase) {
    updateProgress((currentValue) => ({
      ...currentValue,
      dealLost: { phase, at: Date.now() },
      phase: "debrief",
    }));
  }

  function askWhy(question: string) {
    promptId.current += 1;
    setCoachPrompt({ id: promptId.current, question });
  }

  function downloadMemo() {
    if (!progress) return;
    const memoLanded =
      scaleState.route === "direct"
        ? scaleState.sim.direct.landedPerSaleableKg
        : scaleState.sim.hub.landedPerSaleableKg;
    const memoRoleLabel =
      seat === "producer" ? "Net receipts" : seat === "buyer" ? "Gross margin" : "Hub margin";
    const lines: string[] = [
      `# Fairway Mission 01 — ${seatSpec.label}`,
      "",
      `Mission: ${FIRST_MISSION.title} · ${FIRST_MISSION.version}`,
      "Locked workbook lane: Namibia chilled beef to Helsinki via Rotterdam",
      "No points. Evidence is the decision log and the reasoning below.",
      "",
      "## Decision log",
    ];
    for (const decision of progress.decisions) {
      lines.push(`- **${decision.phase}**`);
      if (decision.kind === "buyer") {
        lines.push(`  - Route: ${routeName(decision.route)}`);
        lines.push(`  - Incoterm: ${decision.incoterm}`);
        lines.push(`  - Payment: ${decision.payTerm}`);
      } else if (decision.kind === "producer") {
        lines.push(`  - Incoterm: ${decision.incoterm}`);
        lines.push(`  - Payment: ${decision.payTerm}`);
      } else {
        lines.push(`  - Hub margin: ${pct(decision.hubMargin, 2)}`);
      }
      lines.push(`  - Reasoning: ${decision.rationale}`);
    }
    lines.push(
      "",
      "## Final state",
      `- Route: ${routeName(scaleState.route)}`,
      `- Landed cost: ${eurKg(memoLanded)}`,
      `- Shelf life at arrival: ${num(scaleState.sim.remainingShelf[scaleState.route], 0)} days`,
      `- Cash cycle: ${num(scaleState.books.cashDays, 0)} days`,
      `- Role result: ${eur(scaleState.books.profit, 0)} ${memoRoleLabel.toLowerCase()}`,
      "",
      "## Diagnostic checks",
    );
    for (const check of checks) {
      const chosen = progress.checks[check.id];
      const chosenLabel =
        check.options.find((option) => option.id === chosen)?.label ?? "unanswered";
      lines.push(`- ${check.prompt} — ${chosenLabel}`);
    }
    if (progress.dealLost) {
      lines.push(
        "",
        "## Deal outcome",
        `- The counterparty walked at the ${progress.dealLost.phase} phase.`,
      );
    }
    if (progress.transfer) {
      lines.push(
        "",
        "## Transfer bench",
        `- Case: ${progress.transfer.caseId}`,
        `- Chosen route: ${progress.transfer.choice}`,
        `- Model route: ${progress.transfer.expectedRoute}`,
        `- Verdict: ${progress.transfer.verdict}`,
      );
    }
    if (challenge) {
      lines.push(
        "",
        "## Seat exchange",
        `- From: ${FIRST_MISSION.seats[challenge.fromSeat].label}`,
        `- To: ${FIRST_MISSION.seats[challenge.toSeat].label}`,
      );
    }
    lines.push(
      "",
      "## Learning record",
      encodeLearningRecord(makeLearningRecord(progress, progress.startedAt)),
      "",
      learningRecordNote(),
      "",
      "## Evidence",
      ...FIRST_MISSION.sources.map(
        (source) => `- ${source.title} — ${source.publisher} (${source.asOf})`,
      ),
      "",
      "The transfer bench, shock lab and AI debrief are live in the browser; this memo records the run's decision log and diagnostics.",
    );
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `fairway-mission-01-${seat}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function copyRecord() {
    if (!progress) return;
    const code = encodeLearningRecord(makeLearningRecord(progress, progress.startedAt));
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        setChallengeStatus(
          "Learning record copied. Send the code to your instructor. It contains no name or account id.",
        );
      } else {
        setChallengeStatus(code);
      }
    } catch {
      setChallengeStatus(code);
    }
  }

  async function copyChallenge() {
    const next = makeChallenge(seat, decisions);
    const link = challengeLink(next);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(link);
        setChallengeStatus("Challenge link copied. Send it to the counterpart chair.");
      } else {
        setChallengeStatus(link);
      }
    } catch {
      setChallengeStatus(link);
    }
  }

  function playCycle() {
    if (animation.current !== null) cancelAnimationFrame(animation.current);
    const total = activeRunBase.timelineDays;
    const start = performance.now();
    setRuntimeDay(0);
    const tick = (now: number) => {
      const next = Math.min(total, ((now - start) / 4200) * total);
      setRuntimeDay(next);
      if (next < total) animation.current = requestAnimationFrame(tick);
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
    const challengeFrom =
      challenge && challenge.toSeat === seat
        ? buildMissionState(FIRST_MISSION, challenge.fromSeat, challenge.decisions)
        : null;
    const challengeFromLanded = challengeFrom
      ? challengeFrom.route === "direct"
        ? challengeFrom.sim.direct.landedPerSaleableKg
        : challengeFrom.sim.hub.landedPerSaleableKg
      : null;
    const learningRecordCode = encodeLearningRecord(
      makeLearningRecord(progress, progress.startedAt),
    );
    const roleOutcome = evaluateRoleOutcome(FIRST_MISSION, seat, decisions, scaleState, {
      dealLost: progress.dealLost,
      rounds: progress.negotiation,
    });
    return (
      <div className="sim-page debrief-page">
        <SimHeader inputs={inputs} />
        <header className="debrief-top">
          <div>
            <p className="kicker">Mission 01 · Debrief · {seatSpec.label}</p>
            <h1>
              {progress.dealLost ? "The order was lost." : "The route flipped."}
              <em>{progress.dealLost ? "Show what you would change." : "Show the reasoning."}</em>
            </h1>
            <p>
              {progress.dealLost
                ? "The counterparty walked. The workbook still shows the lane economics, but this order did not happen. Use the debrief to diagnose the offer and the walk-away, then restart."
                : "Take the unseen transfer case, then use the checks to diagnose the original mission. The evidence profile updates as you answer; no points are assigned."}
            </p>
          </div>
          <div className="debrief-actions">
            <button type="button" onClick={restart}>
              Restart mission
            </button>
            <button type="button" onClick={() => (window.location.hash = "/")}>
              Choose another seat
            </button>
            <button type="button" onClick={() => void copyChallenge()}>
              Challenge another chair
            </button>
            <button type="button" onClick={downloadMemo}>
              Download decision memo
            </button>
            <button type="button" onClick={() => void copyRecord()}>
              Copy learning record
            </button>
          </div>
        </header>
        {challengeStatus ? (
          <p className="challenge-status" role="status">
            {challengeStatus}
          </p>
        ) : null}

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
            <section className={`role-outcome is-${roleOutcome.status}`}>
              <p className="kicker">Your mandate · {seatSpec.label}</p>
              <h2>{roleOutcome.label}</h2>
              <p>{roleOutcome.detail}</p>
              <p className="role-outcome-mandate">{roleOutcome.mandate}</p>
            </section>
            {challenge && challengeFrom && challengeFromLanded !== null ? (
              <section className="challenge-card">
                <p className="kicker">Seat exchange</p>
                <h2>
                  Their {FIRST_MISSION.seats[challenge.fromSeat].label} chair. Your {seatSpec.label}{" "}
                  chair.
                </h2>
                <div className="challenge-runs">
                  <article>
                    <span>Their run · {FIRST_MISSION.seats[challenge.fromSeat].label}</span>
                    <strong>{routeName(challengeFrom.route)}</strong>
                    <em>{eur(challengeFrom.books.profit, 0)}</em>
                    <small>Landed {eurKg(challengeFromLanded)}</small>
                  </article>
                  <article>
                    <span>Your run · {seatSpec.label}</span>
                    <strong>{routeName(scaleState.route)}</strong>
                    <em>{eur(scaleState.books.profit, 0)}</em>
                    <small>Landed {eurKg(finalLanded)}</small>
                  </article>
                </div>
                <p>
                  Same locked lane, two chairs. Their decision log is the starting brief for yours;
                  the comparison is about what each seat could see, not who won.
                </p>
              </section>
            ) : null}
            <TransferBench
              onResult={(result) =>
                updateProgress((currentValue) => ({ ...currentValue, transfer: result }))
              }
            />
            <CohortSubmit recordCode={learningRecordCode} initialCode={readCohortCode()} />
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
            <ScenarioLab state={scaleState} />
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
  const resultPhase: MissionDecisionPhase | null =
    phase === "pilot-result" ? "pilot" : phase === "scale-result" ? "scale" : null;
  const resultDecision = resultPhase
    ? decisions.find((decision) => decision.phase === resultPhase)
    : undefined;
  const negotiation =
    resultPhase && resultDecision
      ? negotiate(
          FIRST_MISSION,
          seat,
          resultPhase,
          resultDecision,
          activeState,
          progress?.negotiation?.[resultPhase] ?? 1,
        )
      : null;
  const pressure = pressureLine(seat, activeState.volume, activeState);
  const selectedRuntimeNode = selectedNode
    ? activeRun.nodes.find((node) => node.id === selectedNode)
    : undefined;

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
            <button type="button" onClick={() => setInstrumentsOpen((open) => !open)}>
              {instrumentsOpen ? "Fewer metrics" : "All metrics"}
            </button>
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

        <div className="cockpit-pressure">
          <span>Pressure</span>
          <p>{pressure}</p>
        </div>

        <div className={`cockpit-hud ${instrumentsOpen ? "" : "is-compact"}`}>
          <CockpitMetric
            label="Cycle day"
            value={`${num(activeRun.day, 0)} / ${num(activeRun.timelineDays, 0)}`}
            note={activeRun.currentLocation}
            primary
            onWhy={() =>
              askWhy(
                `Why is the cycle at day ${num(activeRun.day, 0)}, and what is happening at ${activeRun.currentLocation}?`,
              )
            }
          />
          <CockpitMetric
            label="Landed"
            value={eurKg(chosenLanded)}
            note={`Direct ${eurKg(direct.landedPerSaleableKg)} · Hub ${eurKg(hub.landedPerSaleableKg)}`}
            primary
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
            value={`${num(activeRun.shelfNow, 0)} days`}
            note={`At arrival ${num(activeRun.shelfAtArrival, 0)} days`}
            onWhy={() =>
              askWhy(
                `Why does the cycle leave ${num(activeRun.shelfNow, 0)} days of shelf life at day ${num(activeRun.day, 0)}? The locked arrival shelf is ${num(activeRun.shelfAtArrival, 0)} days.`,
              )
            }
          />
          <CockpitMetric
            label="Cash cycle"
            value={`${num(activeRun.cashCycleDays, 0)} days`}
            note={`${activeState.inputs.payTerm} · ${activeRun.cashStatus}`}
            onWhy={() =>
              askWhy(
                `Why is the cash cycle ${num(activeRun.cashCycleDays, 0)} days, and who is carrying that cash?`,
              )
            }
          />
          <CockpitMetric
            label="Facility"
            value={`${eur(activeRun.facilityUsed, 0)} / ${eur(activeRun.facilityLimit, 0)}`}
            note={`${eur(activeRun.facilityHeadroom, 0)} headroom`}
            onWhy={() =>
              askWhy(
                `Why is the working-capital facility ${eur(activeRun.facilityUsed, 0)} used against ${eur(activeRun.facilityLimit, 0)} at day ${Math.round(activeRun.day)}?`,
              )
            }
          />
          <CockpitMetric
            label={roleLabel}
            value={eur(activeState.books.profit, 0)}
            note={roleNote}
            primary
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
              <p className="cockpit-mandate">Mandate: {seatSpec.mandate}</p>
              <p className="cockpit-objective">{seatSpec.objective}</p>
              <p className="cockpit-private">You do not see the other chairs' books.</p>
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
              <MissionVoyage
                state={displayedState}
                progress={showAlternative ? displayedRun.routeProgress : activeRun.routeProgress}
                ops={missionOps}
              />
            </div>
            <div className="cockpit-map-controls">
              <button type="button" onClick={playCycle}>
                Play cycle
              </button>
              <input
                aria-label="Cycle day"
                type="range"
                min={0}
                max={activeRunBase.timelineDays}
                step={0.25}
                value={Math.min(runtimeDay, activeRunBase.timelineDays)}
                onChange={(event) => setRuntimeDay(Number(event.target.value))}
              />
              <span>
                Day {Math.round(activeRun.day)} / {Math.round(activeRun.timelineDays)}
              </span>
              <button type="button" onClick={() => setShowAlternative((value) => !value)}>
                {showAlternative ? "Show chosen route" : "Compare route"}
              </button>
            </div>
            <div className="cockpit-map-badge">
              <span>
                {showAlternative ? "Comparison · " : ""}
                {routeName(displayedState.route)}
              </span>
              <b>{mt(displayedState.volume)}</b>
            </div>
            <div className="chain-board" aria-label="Operational chain">
              {activeRun.nodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  className={`chain-node ${activeRun.currentNode === node.id ? "is-current" : ""} ${selectedNode === node.id ? "is-selected" : ""}`}
                  onClick={() => setSelectedNode(selectedNode === node.id ? null : node.id)}
                >
                  <span>{node.index}</span>
                  <strong>{node.name}</strong>
                  <em>
                    {node.cargoMt > 0
                      ? `${mt(node.cargoMt)} here`
                      : node.status === "waiting"
                        ? "waiting"
                        : node.status}
                  </em>
                </button>
              ))}
            </div>
            {selectedRuntimeNode ? (
              <aside className="chain-inspector" aria-label={`${selectedRuntimeNode.name} status`}>
                <button
                  type="button"
                  className="chain-inspector-close"
                  onClick={() => setSelectedNode(null)}
                  aria-label="Close node inspector"
                >
                  ×
                </button>
                <p className="kicker">
                  {selectedRuntimeNode.index} · {selectedRuntimeNode.place}
                </p>
                <h3>{selectedRuntimeNode.name}</h3>
                <p>{selectedRuntimeNode.note}</p>
                <dl>
                  <div>
                    <dt>Cargo here</dt>
                    <dd>{mt(selectedRuntimeNode.cargoMt)}</dd>
                  </div>
                  <div>
                    <dt>Docs open</dt>
                    <dd>{selectedRuntimeNode.docsOpen}</dd>
                  </div>
                  <div>
                    <dt>Cash</dt>
                    <dd>
                      {selectedRuntimeNode.cashStatus === "tied"
                        ? `${eur(selectedRuntimeNode.cashTied, 0)} tied`
                        : selectedRuntimeNode.cashStatus === "benefit"
                          ? `${eur(Math.abs(selectedRuntimeNode.cashTied), 0)} supplier-funded`
                          : "released"}
                    </dd>
                  </div>
                  <div>
                    <dt>Lots here</dt>
                    <dd>
                      {mt(
                        activeRun.lots
                          .filter((lot) => lot.location === selectedRuntimeNode.id)
                          .reduce((sum, lot) => sum + lot.mt, 0),
                      )}
                    </dd>
                  </div>
                </dl>
              </aside>
            ) : null}
          </main>

          <aside className="cockpit-right">
            <div className="cockpit-right-tabs" role="tablist" aria-label="Right panel">
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === "coach"}
                className={rightTab === "coach" ? "on" : ""}
                onClick={() => setRightTab("coach")}
              >
                Coach
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === "evidence"}
                className={rightTab === "evidence" ? "on" : ""}
                onClick={() => setRightTab("evidence")}
              >
                Evidence
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === "ledger"}
                className={rightTab === "ledger" ? "on" : ""}
                onClick={() => setRightTab("ledger")}
              >
                Ledger
              </button>
            </div>
            {rightTab === "coach" ? (
              <MissionCoach
                spec={FIRST_MISSION}
                seat={seat}
                phase={phase}
                decisions={decisions}
                facts={activeFacts}
                prompt={coachPrompt}
              />
            ) : rightTab === "evidence" ? (
              <EvidencePanel facts={activeFacts} sources={FIRST_MISSION.sources} />
            ) : (
              <LedgerPanel run={activeRun} />
            )}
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
                  <em>
                    {seat === "intermediary"
                      ? `Margin ${pct(activeState.inputs.hubMargin, 2)} · consolidation`
                      : "Cleared stock · consolidation"}
                  </em>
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
              {negotiation ? (
                <NegotiationCard
                  reply={negotiation}
                  onAccept={() => {
                    if (negotiation.counter) submitDecision(negotiation.phase, negotiation.counter);
                  }}
                  onRevise={() => go(negotiation.phase)}
                  onHold={() => walkAway(negotiation.phase)}
                />
              ) : null}
              <p className="kicker">Pilot consequence</p>
              <h2>The 12 MT answer is not the 44 MT answer.</h2>
              <p>
                {seat === "buyer"
                  ? "The workbook shows which route is cheaper at 12 MT. The hub edge is tiny because the direct container is only just half full. The real question is what happens when the order grows."
                  : seat === "producer"
                    ? "The invoice changes with the Incoterm, but the legs you fund change too. Your seat is about cash and risk as much as price."
                    : "At 12 MT the buyer’s direct alternative is weak, so your margin can sit near the top of the range. That cap moves with the buyer’s volume."}
              </p>
              {negotiation?.stance === "accepted" ? (
                <button type="button" className="mission-primary" onClick={() => go("scale")}>
                  Take the order to 44 MT
                </button>
              ) : null}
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
              {negotiation ? (
                <NegotiationCard
                  reply={negotiation}
                  onAccept={() => {
                    if (negotiation.counter) submitDecision(negotiation.phase, negotiation.counter);
                  }}
                  onRevise={() => go(negotiation.phase)}
                  onHold={() => walkAway(negotiation.phase)}
                />
              ) : null}
              <p className="kicker">Scale consequence</p>
              <h2>Fixed costs have somewhere to spread.</h2>
              <p>
                {seat === "buyer"
                  ? "At 44 MT the direct containers fill. The direct route’s fixed overhead is now spread across two full boxes, while the hub keeps its margin on every kilo."
                  : seat === "producer"
                    ? "A larger programme changes the cash and risk you are being asked to carry, even when the invoice looks more impressive. Compare the funded legs, not just the top line."
                    : "The buyer can now fill containers and carry the import overhead. Your margin headroom has to respect that outside option; price alone may no longer keep the account."}
              </p>
              {negotiation?.stance === "accepted" ? (
                <button type="button" className="mission-primary" onClick={() => go("debrief")}>
                  Go to the debrief
                </button>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

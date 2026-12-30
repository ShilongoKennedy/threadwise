import { describe, expect, it } from "vitest";
import { cohortInputSchema } from "./cohort-schema";
import {
  FIRST_MISSION,
  analyzeCohort,
  buildMissionRun,
  buildMissionState,
  compareShock,
  decodeLearningRecord,
  encodeLearningRecord,
  evaluateRoleOutcome,
  makeLearningRecord,
  parseLearningRecords,
  counterpartSeat,
  decodeChallenge,
  encodeChallenge,
  makeChallenge,
  negotiate,
  parseTransferCase,
  TRANSFER_CASES,
  type MissionDecision,
  type MissionProgress,
} from "../../../fairway/src/missions";

const buyer: MissionDecision[] = [
  {
    kind: "buyer",
    phase: "pilot",
    route: "hub",
    incoterm: "FOB Walvis Bay",
    payTerm: "Letter of Credit (LC)",
    rationale: "At 12 MT the hub consolidates the half-full direct box.",
    at: 1,
  },
  {
    kind: "buyer",
    phase: "scale",
    route: "direct",
    incoterm: "FOB Walvis Bay",
    payTerm: "Letter of Credit (LC)",
    rationale: "At 44 MT the two containers fill and direct spreads its overhead.",
    at: 2,
  },
];

describe("Fairway v3 runtime", () => {
  it("splits the programme into lots and folds a cash ledger with a facility", () => {
    const state = buildMissionState(FIRST_MISSION, "buyer", buyer);
    const run = buildMissionRun(state);
    expect(run.lots).toHaveLength(2);
    expect(run.lots[0]?.mt).toBeCloseTo(22, 6);
    expect(run.ledger.length).toBeGreaterThan(4);
    expect(run.facilityLimit).toBeGreaterThan(0);
    expect(run.facilityUsed).toBeGreaterThanOrEqual(0);
    expect(run.ledger.some((entry) => entry.category === "revenue")).toBe(true);
    expect(run.ledger.some((entry) => entry.category === "cost")).toBe(true);
  });

  it("turns the locked workbook into a day-level teaching cycle", () => {
    const state = buildMissionState(FIRST_MISSION, "buyer", buyer, {
      scope: "pilot",
      volume: 12,
    });
    const run = buildMissionRun(state, 20);
    expect(run.shipmentDays).toBeCloseTo(33.7, 1);
    expect(run.timelineDays).toBeGreaterThan(run.shipmentDays);
    expect(run.currentLocation).toBe("Walvis Bay → Rotterdam");
    expect(run.cashStatus).toBe("tied");
    expect(run.inventoryMt).toBe(0);

    const hub = buildMissionRun(state, 21);
    expect(hub.currentNode).toBe("rotterdam");
    expect(hub.inventoryMt).toBe(12);
    expect(hub.nodes.find((node) => node.id === "rotterdam")?.cargoMt).toBe(12);

    const arrived = buildMissionRun(state, run.timelineDays);
    expect(arrived.currentNode).toBe("helsinki");
    expect(arrived.inventoryMt).toBe(12);
    expect(arrived.cashStatus).toBe("released");
    expect(arrived.shelfNow).toBeLessThan(arrived.shelfAtArrival);
    expect(arrived.events.some((event) => event.id === "cash")).toBe(true);
  });

  it("keeps the buyer's route from the decision log in the runtime", () => {
    const state = buildMissionState(FIRST_MISSION, "buyer", buyer);
    const run = buildMissionRun(state);
    expect(state.route).toBe("direct");
    expect(run.shipmentDays).toBeCloseTo(state.sim.doorToDoorDays.direct, 5);
    expect(run.shelfAtArrival).toBeCloseTo(state.sim.remainingShelf.direct, 5);
  });
});

describe("Fairway counterparty negotiation", () => {
  it("caps the hub margin at the buyer's direct alternative at 44 MT", () => {
    const state = buildMissionState(FIRST_MISSION, "intermediary", [], {
      scope: "scale",
      volume: 44,
    });
    const decision: MissionDecision = {
      kind: "intermediary",
      phase: "scale",
      hubMargin: 0.12,
      rationale: "Keep the account at 44 MT.",
      at: 1,
    };
    const reply = negotiate(FIRST_MISSION, "intermediary", "scale", decision, state);
    expect(reply.stance).toBe("countered");
    expect(reply.counter?.kind).toBe("intermediary");
    if (reply.counter?.kind === "intermediary") {
      expect(reply.counter.hubMargin).toBeCloseTo(0.0311, 3);
    }
    expect(reply.sourceIds).toContain("workbook-01");
  });

  it("walks away after the final refused offer", () => {
    const state = buildMissionState(FIRST_MISSION, "producer", [], {
      scope: "scale",
      volume: 44,
    });
    const fob: MissionDecision = {
      kind: "producer",
      phase: "scale",
      incoterm: "FOB Walvis Bay",
      payTerm: "100% Prepay",
      rationale: "Hold the seller-friendly terms.",
      at: 1,
    };
    const first = negotiate(FIRST_MISSION, "producer", "scale", fob, state, 1);
    expect(first.stance).toBe("countered");
    const second = negotiate(FIRST_MISSION, "producer", "scale", fob, state, 2);
    expect(second.stance).toBe("walked");
    expect(second.counter).toBeNull();
  });

  it("evaluates a buyer mandate and a lost deal", () => {
    const state = buildMissionState(FIRST_MISSION, "buyer", buyer);
    const held = evaluateRoleOutcome(FIRST_MISSION, "buyer", buyer, state);
    expect(held.status).toBe("held");
    const lost = evaluateRoleOutcome(FIRST_MISSION, "buyer", buyer, state, {
      dealLost: { phase: "scale", at: 2 },
    });
    expect(lost.status).toBe("lost");
  });

  it("lets the retailer accept DDP + Net 60 at 44 MT and counter weaker terms", () => {
    const state = buildMissionState(FIRST_MISSION, "producer", [], {
      scope: "scale",
      volume: 44,
    });
    const ddp: MissionDecision = {
      kind: "producer",
      phase: "scale",
      incoterm: "DDP Helsinki",
      payTerm: "Net 60",
      rationale: "Give the retailer the delivery and payment terms it asks for.",
      at: 1,
    };
    const accepted = negotiate(FIRST_MISSION, "producer", "scale", ddp, state);
    expect(accepted.stance).toBe("accepted");
    expect(accepted.counter).toBeNull();

    const fob: MissionDecision = {
      kind: "producer",
      phase: "scale",
      incoterm: "FOB Walvis Bay",
      payTerm: "100% Prepay",
      rationale: "Protect cash and keep risk at Walvis Bay.",
      at: 1,
    };
    const countered = negotiate(FIRST_MISSION, "producer", "scale", fob, state);
    expect(countered.stance).toBe("countered");
    expect(countered.counter?.kind).toBe("producer");
    if (countered.counter?.kind === "producer") {
      expect(countered.counter.incoterm).toBe("DDP Helsinki");
      expect(countered.counter.payTerm).toBe("Net 60");
    }
  });

  it("makes the buyer's supplier counter DDP + Net 60 at a small volume", () => {
    const state = buildMissionState(FIRST_MISSION, "buyer", [], {
      scope: "pilot",
      volume: 12,
    });
    const decision: MissionDecision = {
      kind: "buyer",
      phase: "pilot",
      route: "hub",
      incoterm: "DDP Helsinki",
      payTerm: "Net 60",
      rationale: "Ask the supplier to carry the most.",
      at: 1,
    };
    const reply = negotiate(FIRST_MISSION, "buyer", "pilot", decision, state);
    expect(reply.stance).toBe("countered");
    expect(reply.counter?.kind).toBe("buyer");
    if (reply.counter?.kind === "buyer") {
      expect(reply.counter.incoterm).toBe("FOB Walvis Bay");
      expect(reply.counter.payTerm).toBe("Letter of Credit (LC)");
      expect(reply.counter.route).toBe("hub");
    }
  });
});

describe("Fairway live cohort validation", () => {
  it("accepts create, load and submit actions with valid codes", () => {
    expect(cohortInputSchema.safeParse({ action: "create", title: "LUT class" }).success).toBe(true);
    expect(cohortInputSchema.safeParse({ action: "load", code: "k7m2qp" }).success).toBe(true);
    expect(
      cohortInputSchema.safeParse({
        action: "submit",
        code: "K7M2QP",
        record: "x".repeat(30),
      }).success,
    ).toBe(true);
  });

  it("rejects malformed cohort codes and empty records", () => {
    expect(cohortInputSchema.safeParse({ action: "load", code: "abc" }).success).toBe(false);
    expect(
      cohortInputSchema.safeParse({ action: "submit", code: "K7M2QP", record: "short" }).success,
    ).toBe(false);
  });
});

describe("Fairway learning records and cohort room", () => {
  it("round-trips a learning record with the transfer verdict", () => {
    const progress: MissionProgress = {
      version: 1,
      missionId: FIRST_MISSION.id,
      specVersion: FIRST_MISSION.version,
      seat: "buyer",
      phase: "debrief",
      decisions: buyer,
      checks: { "cost-44": "b", "cash-net60": "a" },
      transfer: {
        caseId: "shock-13",
        choice: "hub",
        choiceCorrect: true,
        expectedRoute: "hub",
        verdict: "sound",
        at: 3,
      },
      startedAt: 1,
      updatedAt: 3,
    };
    const record = makeLearningRecord(progress, 9);
    const code = encodeLearningRecord(record);
    expect(code.startsWith("FWR1.")).toBe(true);
    const decoded = decodeLearningRecord(code);
    expect(decoded?.seat).toBe("buyer");
    expect(decoded?.checks["cost-44"]).toBe("b");
    expect(decoded?.transfer?.verdict).toBe("sound");
    expect(decoded?.at).toBe(9);
  });

  it("imports multiple record codes one per line", () => {
    const first = makeLearningRecord({
      version: 1,
      missionId: FIRST_MISSION.id,
      specVersion: FIRST_MISSION.version,
      seat: "buyer",
      phase: "debrief",
      decisions: buyer,
      checks: { "cost-44": "b" },
      startedAt: 1,
      updatedAt: 2,
    });
    const second = makeLearningRecord({
      version: 1,
      missionId: FIRST_MISSION.id,
      specVersion: FIRST_MISSION.version,
      seat: "producer",
      phase: "debrief",
      decisions: [],
      checks: { "cost-44": "a" },
      startedAt: 1,
      updatedAt: 2,
    });
    const parsed = parseLearningRecords(
      `${encodeLearningRecord(first)}\n${encodeLearningRecord(second)}`,
    );
    expect(parsed).toHaveLength(2);
  });

  it("aggregates seats, routes, transfer verdicts and common misses", () => {
    const buyerRecord = makeLearningRecord({
      version: 1,
      missionId: FIRST_MISSION.id,
      specVersion: FIRST_MISSION.version,
      seat: "buyer",
      phase: "debrief",
      decisions: buyer,
      checks: { "cost-44": "b", "cash-net60": "a", "role-buyer": "b" },
      transfer: {
        caseId: "shock-13",
        choice: "hub",
        choiceCorrect: true,
        expectedRoute: "hub",
        verdict: "sound",
        at: 3,
      },
      startedAt: 1,
      updatedAt: 3,
    });
    const producerRecord = makeLearningRecord({
      version: 1,
      missionId: FIRST_MISSION.id,
      specVersion: FIRST_MISSION.version,
      seat: "producer",
      phase: "debrief",
      decisions: [],
      checks: { "cost-44": "a", "risk-cif": "a" },
      startedAt: 1,
      updatedAt: 2,
    });
    const summary = analyzeCohort([buyerRecord, producerRecord]);
    expect(summary.total).toBe(2);
    expect(summary.seats.buyer).toBe(1);
    expect(summary.seats.producer).toBe(1);
    expect(summary.finalRoutes.direct).toBe(1);
    expect(summary.finalRoutes.hub).toBe(1);
    expect(summary.transfer.sound).toBe(1);
    expect(summary.transfer.missing).toBe(1);
    expect(summary.commonMisses.length).toBeGreaterThan(0);
    expect(summary.checkRate.possible).toBeGreaterThan(0);
  });
});

describe("Fairway seat exchange", () => {
  it("round-trips a challenge into the counterpart chair", () => {
    const challenge = makeChallenge("buyer", buyer);
    expect(challenge.toSeat).toBe("producer");
    expect(counterpartSeat("producer")).toBe("buyer");
    const decoded = decodeChallenge(encodeChallenge(challenge));
    expect(decoded?.fromSeat).toBe("buyer");
    expect(decoded?.toSeat).toBe("producer");
    expect(decoded?.decisions).toHaveLength(2);
    expect(decoded?.decisions[0]?.rationale).toBe("Challenge run.");
  });

  it("rejects a challenge whose decisions do not belong to the sender", () => {
    const challenge = makeChallenge("buyer", buyer);
    const bad = encodeChallenge({ ...challenge, fromSeat: "producer" });
    expect(decodeChallenge(bad)).toBeNull();
  });
});

describe("Fairway v3 shock lab and transfer bench", () => {
  it("compares the learner's run against a port-delay branch", () => {
    const state = buildMissionState(FIRST_MISSION, "buyer", buyer);
    const comparison = compareShock(state, "port-delay");
    expect(comparison.branch.delayRisk).toBeGreaterThan(comparison.baseline.delayRisk);
    expect(comparison.branch.directLanded).toBeGreaterThanOrEqual(comparison.baseline.directLanded);
    expect(comparison.branch.directDays).toBeGreaterThan(comparison.baseline.directDays);
  });

  it("marks a market-access suspension as a hard stop, not a price", () => {
    const state = buildMissionState(FIRST_MISSION, "buyer", buyer);
    const comparison = compareShock(state, "regulatory");
    expect(comparison.branch.hardStop).toBe(true);
  });

  it("has an unseen transfer case whose shock moves the break-even", () => {
    const first = parseTransferCase("shock-13");
    expect(first?.expectedRoute).toBe("hub");
    expect(first?.expectedBreakEven).toBeCloseTo(14.2, 1);
    expect(first?.baselineBreakEven).toBeCloseTo(12.1, 1);
    expect(TRANSFER_CASES.length).toBeGreaterThanOrEqual(2);
    expect(TRANSFER_CASES[1]?.expectedRoute).toBe("direct");
  });
});

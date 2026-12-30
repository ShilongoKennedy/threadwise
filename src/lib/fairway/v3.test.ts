import { describe, expect, it } from "vitest";
import {
  FIRST_MISSION,
  buildMissionRun,
  buildMissionState,
  compareShock,
  counterpartSeat,
  decodeChallenge,
  encodeChallenge,
  makeChallenge,
  negotiate,
  parseTransferCase,
  TRANSFER_CASES,
  type MissionDecision,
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

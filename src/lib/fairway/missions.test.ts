import { describe, expect, it } from "vitest";
import {
  FIRST_MISSION,
  buildMissionFacts,
  buildMissionState,
  checksForSeat,
  evaluateMastery,
  factsForRole,
  freshProgress,
  missionStateForPhase,
  type MissionDecision,
  type MissionProgress,
  type MissionRole,
} from "../../../fairway/src/missions";
import { coachInputSchema, missionDecisionSchema } from "./schema";

const buyerDecisions: MissionDecision[] = [
  {
    kind: "buyer",
    phase: "pilot",
    route: "hub",
    incoterm: "FOB Walvis Bay",
    payTerm: "Letter of Credit (LC)",
    rationale:
      "At 12 MT the direct container is only half full, so the hub consolidation is cheaper.",
    at: 1,
  },
  {
    kind: "buyer",
    phase: "scale",
    route: "direct",
    incoterm: "FOB Walvis Bay",
    payTerm: "Letter of Credit (LC)",
    rationale:
      "At 44 MT the two containers fill and the fixed import overhead has somewhere to spread.",
    at: 2,
  },
];

describe("Fairway mission replay", () => {
  it("keeps the exact 12 MT and 44 MT workbook comparison", () => {
    const pilot = buildMissionState(FIRST_MISSION, "buyer", buyerDecisions, {
      scope: "pilot",
      volume: 12,
    });
    expect(pilot.sim.direct.landedPerSaleableKg).toBeCloseTo(17.397598772977407, 10);
    expect(pilot.sim.hub.landedPerSaleableKg).toBeCloseTo(17.388741060064756, 10);
    expect(pilot.sim.direct.fillRate).toBeCloseTo(0.5454545454545454, 10);
    expect(pilot.sim.cheaper).toBe("hub");

    const scale = buildMissionState(FIRST_MISSION, "buyer", buyerDecisions);
    expect(scale.volume).toBe(44);
    expect(scale.sim.direct.landedPerSaleableKg).toBeCloseTo(16.009706620685247, 10);
    expect(scale.sim.hub.landedPerSaleableKg).toBeCloseTo(17.38874106006476, 10);
    expect(scale.sim.cheaper).toBe("direct");
    expect(scale.sim.breakEvenMt).toBeCloseTo(12.1, 10);
  });

  it("replays the phase view without changing the decision log", () => {
    const pilot = missionStateForPhase(FIRST_MISSION, "buyer", buyerDecisions, "pilot");
    const pilotOnly = buyerDecisions.filter((decision) => decision.phase === "pilot");
    const scalePreview = missionStateForPhase(FIRST_MISSION, "buyer", pilotOnly, "scale");
    const final = missionStateForPhase(FIRST_MISSION, "buyer", buyerDecisions, "debrief");

    expect(pilot.volume).toBe(12);
    expect(pilot.route).toBe("hub");
    expect(scalePreview.volume).toBe(44);
    expect(scalePreview.route).toBe("hub");
    expect(final.volume).toBe(44);
    expect(final.route).toBe("direct");
  });

  it("uses the workbook-cheaper route for the producer seat", () => {
    const producer = [
      {
        kind: "producer" as const,
        phase: "pilot" as const,
        incoterm: "FOB Walvis Bay" as const,
        payTerm: "Letter of Credit (LC)" as const,
        rationale: "Protect net receipts and the cash cycle.",
        at: 1,
      },
    ];
    const pilot = buildMissionState(FIRST_MISSION, "producer", producer, {
      scope: "pilot",
      volume: 12,
    });
    const scale = buildMissionState(FIRST_MISSION, "producer", producer, {
      scope: "scale",
      volume: 44,
    });
    expect(pilot.route).toBe("hub");
    expect(scale.route).toBe("direct");
  });

  it("calculates the intermediary's buyer-option margin caps", () => {
    const pilot = buildMissionState(FIRST_MISSION, "intermediary", [], {
      scope: "pilot",
      volume: 12,
    });
    const scale = buildMissionState(FIRST_MISSION, "intermediary", [], {
      scope: "scale",
      volume: 44,
    });
    expect(pilot.hubMarginCap).toBeCloseTo(0.120571, 5);
    expect(scale.hubMarginCap).toBeCloseTo(0.031177, 5);
  });

  it("exposes provenance facts and valid source ids for every seat", () => {
    const sourceIds = new Set(FIRST_MISSION.sources.map((source) => source.id));
    for (const seat of ["producer", "buyer", "intermediary"] as MissionRole[]) {
      const state = buildMissionState(FIRST_MISSION, seat, []);
      const facts = factsForRole(buildMissionFacts(FIRST_MISSION, state, seat), seat);
      expect(facts.some((fact) => fact.id === "regulatory-status")).toBe(true);
      for (const fact of facts) {
        for (const sourceId of fact.sourceIds) {
          expect(sourceIds.has(sourceId)).toBe(true);
        }
        expect(fact.provenance).toBeTruthy();
      }
    }
  });
});

describe("Fairway mastery evidence", () => {
  function completed(seat: MissionRole): MissionProgress {
    const progress = freshProgress(FIRST_MISSION, seat);
    const answers: Record<string, string> = {
      "cost-44": "b",
      "risk-cif": "a",
      "cash-net60": "a",
      "cold-delay": "a",
      "regulatory-status": "b",
      "role-producer": "a",
      "role-buyer": "b",
      "role-intermediary": "b",
    };
    return {
      ...progress,
      phase: "debrief",
      decisions: buyerDecisions,
      checks: answers,
    };
  }

  it("returns one check per mastery dimension for each seat", () => {
    for (const seat of ["producer", "buyer", "intermediary"] as MissionRole[]) {
      const checks = checksForSeat(FIRST_MISSION, seat);
      const dimensions = checks.map((check) => check.dimension);
      expect(checks).toHaveLength(6);
      expect(new Set(dimensions).size).toBe(6);
      expect(checks.filter((check) => check.role).map((check) => check.role)).toEqual([seat]);
    }
  });

  it("records correct checks and rewards the idea appearing in the rationale", () => {
    const progress = completed("buyer");
    const entries = evaluateMastery(FIRST_MISSION, "buyer", progress);
    expect(entries).toHaveLength(6);
    expect(entries.every((entry) => entry.level >= 2)).toBe(true);
    const cost = entries.find((entry) => entry.dimension === "cost");
    expect(cost?.level).toBe(3);
    expect(cost?.evidence).toContain("fill");
  });

  it("keeps an unanswered dimension at zero and a wrong answer at one", () => {
    const progress = {
      ...completed("buyer"),
      checks: { "cost-44": "c" },
    };
    const entries = evaluateMastery(FIRST_MISSION, "buyer", progress);
    expect(entries.find((entry) => entry.dimension === "cost")?.level).toBe(1);
    expect(entries.find((entry) => entry.dimension === "risk")?.level).toBe(0);
  });
});

describe("Fairway server input contracts", () => {
  it("accepts a valid coach request", () => {
    const result = coachInputSchema.safeParse({
      missionId: FIRST_MISSION.id,
      specVersion: FIRST_MISSION.version,
      seat: "buyer",
      phase: "pilot",
      decisions: [buyerDecisions[0]],
      mode: "question",
      question: "What should I compare?",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid decision term", () => {
    const result = missionDecisionSchema.safeParse({
      ...buyerDecisions[0],
      incoterm: "DAP Helsinki",
    });
    expect(result.success).toBe(false);
  });
});

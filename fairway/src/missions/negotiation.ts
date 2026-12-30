import { pct } from "../format";
import { MISSION_INCOTERMS, MISSION_PAY_TERMS } from "./engine";
import type { Incoterm, PayTerm } from "../model";
import type {
  MissionDecision,
  MissionDecisionPhase,
  MissionRole,
  MissionSpec,
  MissionState,
} from "./types";

export type NegotiationStance = "accepted" | "countered" | "walked";

export interface NegotiationReply {
  id: string;
  phase: MissionDecisionPhase;
  from: string;
  headline: string;
  body: string;
  stance: NegotiationStance;
  round: number;
  maxRounds: number;
  currentTerms: string;
  counterTerms: string | null;
  counter: MissionDecision | null;
  threshold: string;
  policy: "role-play" | "workbook";
  sourceIds: string[];
}

const BUYER_INCOTERM_SCORE: Record<Incoterm, number> = {
  "EXW Windhoek": 0,
  "FOB Walvis Bay": 1,
  "CIF Helsinki": 2,
  "DDP Helsinki": 3,
};
const BUYER_PAY_SCORE: Record<PayTerm, number> = {
  "100% Prepay": 0,
  "Letter of Credit (LC)": 1,
  "Net 30": 2,
  "Net 60": 3,
};

interface Terms {
  incoterm: Incoterm;
  payTerm: PayTerm;
}

function buyerScore(terms: Terms): number {
  return BUYER_INCOTERM_SCORE[terms.incoterm] + BUYER_PAY_SCORE[terms.payTerm];
}

function sellerScore(terms: Terms): number {
  return 6 - buyerScore(terms);
}

function termsLabel(terms: Terms): string {
  return `${terms.incoterm} · ${terms.payTerm}`;
}

function buyerTarget(aboveBreakEven: boolean): Terms {
  return aboveBreakEven
    ? { incoterm: "DDP Helsinki", payTerm: "Net 60" }
    : { incoterm: "CIF Helsinki", payTerm: "Net 30" };
}

function sellerTarget(aboveBreakEven: boolean): Terms {
  return aboveBreakEven
    ? { incoterm: "CIF Helsinki", payTerm: "Net 30" }
    : { incoterm: "FOB Walvis Bay", payTerm: "Letter of Credit (LC)" };
}

function currentTerms(decision: MissionDecision): Terms | null {
  if (decision.kind === "intermediary") return null;
  return { incoterm: decision.incoterm, payTerm: decision.payTerm };
}

function findTerms(target: Terms): Terms {
  // The targets are intentionally in the allowed mission list.
  const incoterm =
    MISSION_INCOTERMS.find((item) => item === target.incoterm) ?? MISSION_INCOTERMS[0];
  const payTerm = MISSION_PAY_TERMS.find((item) => item === target.payTerm) ?? MISSION_PAY_TERMS[0];
  return { incoterm, payTerm };
}

export function negotiate(
  spec: MissionSpec,
  seat: MissionRole,
  phase: MissionDecisionPhase,
  decision: MissionDecision,
  state: MissionState,
  round = 1,
): NegotiationReply {
  const above = state.volume >= (state.sim.breakEvenMt ?? 12.1);
  const maxRounds = 2;
  const roundNumber = Math.max(1, Math.min(maxRounds, round));
  const base = {
    id: `${spec.id}-${seat}-${phase}-reply`,
    phase,
    policy: "role-play" as const,
    round: roundNumber,
    maxRounds,
  };

  if (decision.kind === "intermediary") {
    const cap = state.hubMarginCap;
    const chosen = decision.hubMargin;
    const capValue = cap ?? chosen;
    const accepted = cap !== null && chosen <= cap + 1e-9;
    const walked = !accepted && roundNumber >= maxRounds;
    const counterTerms = accepted || walked ? null : `${pct(capValue, 2)} hub margin`;
    const counter: MissionDecision | null = accepted || walked
      ? null
      : {
          kind: "intermediary",
          phase,
          hubMargin: Math.max(0, Math.floor(capValue * 10000) / 10000),
          rationale: `Accepted the buyer's counter at the workbook outside-option cap of ${pct(capValue, 2)}.`,
          at: decision.at,
        };
    return {
      ...base,
      stance: accepted ? "accepted" : walked ? "walked" : "countered",
      from: "Helsinki buyer",
      headline: accepted
        ? "The buyer accepts your margin"
        : walked
          ? "The buyer walks away"
          : "The buyer counters on margin",
      body: accepted
        ? `At ${state.volume} MT your ${pct(chosen, 2)} hub margin sits inside the direct-import cap of ${pct(capValue, 2)}. They will place the order. The workbook's margin cap is the buyer's alternative, not a live quote.`
        : walked
          ? `You held ${pct(chosen, 2)} after a counter. The buyer's direct alternative caps the order at ${pct(capValue, 2)}; they have walked. This order is lost.`
          : `At ${state.volume} MT the buyer can fill containers directly, so the workbook caps your margin at ${pct(capValue, 2)}. At ${pct(chosen, 2)} they counter at the cap and will walk above it.`,
      currentTerms: `${pct(chosen, 2)} hub margin`,
      counterTerms,
      counter,
      threshold: `Workbook hub margin cap ${pct(capValue, 2)} at ${state.volume} MT`,
      sourceIds: ["workbook-01", "fairway-method", "icc-incoterms-2020"],
    };
  }

  const terms = currentTerms(decision);
  if (!terms) {
    throw new Error("A non-intermediary decision needs contract terms.");
  }
  const from =
    seat === "producer"
      ? "Helsinki retailer"
      : state.route === "hub"
        ? "Rotterdam hub desk"
        : "Windhoek exporter";
  const score = seat === "producer" ? buyerScore(terms) : sellerScore(terms);
  const target = seat === "producer" ? buyerTarget(above) : sellerTarget(above);
  const thresholdScore = seat === "producer" ? buyerScore(target) : sellerScore(target);
  const accepted = seat === "producer" ? score >= thresholdScore : score >= thresholdScore;
  const walked = !accepted && roundNumber >= maxRounds;
  const targetTerms = findTerms(target);
  const counterTerms = accepted || walked ? null : termsLabel(targetTerms);
  const counter: MissionDecision | null =
    accepted || walked
      ? null
      : seat === "producer"
        ? {
            kind: "producer",
            phase,
            incoterm: targetTerms.incoterm,
            payTerm: targetTerms.payTerm,
            rationale: `Accepted the retailer's counter: ${termsLabel(targetTerms)}.`,
            at: decision.at,
          }
        : {
            kind: "buyer",
            phase,
            route: decision.kind === "buyer" ? decision.route : "direct",
            incoterm: targetTerms.incoterm,
            payTerm: targetTerms.payTerm,
            rationale: `Accepted the supplier's counter: ${termsLabel(targetTerms)}.`,
            at: decision.at,
          };

  const power = above
    ? "At 44 MT the buyer can fill containers and carry the import overhead."
    : "At 12 MT the buyer cannot fill a container economically; the seller has more room.";
  const currentCash = `${state.books.cashDays.toFixed(0)} cash days`;
  const headline = accepted
    ? seat === "producer"
      ? "The retailer accepts your terms"
      : "The supplier accepts your terms"
    : walked
      ? seat === "producer"
        ? "The retailer walks away"
        : "The supplier walks away"
      : seat === "producer"
        ? "The retailer counters your terms"
        : "The supplier counters your terms";
  return {
    ...base,
    stance: accepted ? "accepted" : walked ? "walked" : "countered",
    from,
    headline,
    body: accepted
      ? `${power} They accept ${termsLabel(terms)}. Your current cash cycle is ${currentCash}. The workbook prices the lane, not this negotiation; this is the role-play counter.`
      : walked
        ? `${power} They counter once. You held ${termsLabel(terms)}. They walk. This order is lost; restart the mission to test another offer.`
        : `${power} They counter to ${termsLabel(targetTerms)}. At your offered ${termsLabel(terms)} the cash cycle is ${currentCash}. Accept the counter, revise your terms, or hold them and risk the order. The negotiation policy is role-play; the ledger stays workbook-locked.`,
    currentTerms: termsLabel(terms),
    counterTerms,
    counter,
    threshold:
      seat === "producer"
        ? `Retailer minimum at this volume: ${accepted ? termsLabel(terms) : termsLabel(targetTerms)}`
        : `Supplier minimum at this volume: ${accepted ? termsLabel(targetTerms) : termsLabel(targetTerms)}`,
    sourceIds: ["workbook-01", "fairway-method", "icc-incoterms-2020"],
  };
}

export function negotiationPolicyNote(): string {
  return "The counterparty terms policy is a teaching role-play overlay. The landed cost, break-even, cash cycle, shelf life and margin cap remain the locked workbook outputs.";
}

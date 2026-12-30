import { eurKg, pct } from "../format";
import { negotiate } from "./negotiation";
import type {
  MissionDecision,
  MissionDecisionPhase,
  MissionRole,
  MissionSpec,
  MissionState,
} from "./types";

export type RoleOutcomeStatus = "held" | "at-risk" | "missed" | "lost";

export interface RoleOutcome {
  role: MissionRole;
  mandate: string;
  status: RoleOutcomeStatus;
  label: string;
  detail: string;
}

function finalDecision(decisions: MissionDecision[]): MissionDecision | undefined {
  return (
    decisions.find((decision) => decision.phase === "scale") ??
    decisions.find((decision) => decision.phase === "pilot")
  );
}

export function evaluateRoleOutcome(
  spec: MissionSpec,
  seat: MissionRole,
  decisions: MissionDecision[],
  state: MissionState,
  options: {
    dealLost?: { phase: MissionDecisionPhase; at: number };
    rounds?: { pilot: number; scale: number };
  } = {},
): RoleOutcome {
  const mandate = spec.seats[seat].mandate;
  if (options.dealLost) {
    return {
      role: seat,
      mandate,
      status: "lost",
      label: "Order lost",
      detail:
        "The counterparty walked after the final offer. The workbook still describes the lane, but this order is not happening. Restart to test a different offer.",
    };
  }

  const decision = finalDecision(decisions);
  if (!decision) {
    return {
      role: seat,
      mandate,
      status: "at-risk",
      label: "No offer",
      detail: "No commercial offer has been made yet.",
    };
  }

  if (seat === "producer") {
    const round = options.rounds?.[decision.phase] ?? 1;
    const reply = negotiate(spec, seat, decision.phase, decision, state, round);
    if (reply.stance === "accepted") {
      return {
        role: seat,
        mandate,
        status: "held",
        label: "Retailer committed",
        detail: `The retailer accepted your terms. Net receipts are ${eurKg(state.books.profitPerKg)}; cash cycle is ${Math.round(state.books.cashDays)} days.`,
      };
    }
    if (reply.stance === "walked") {
      return {
        role: seat,
        mandate,
        status: "lost",
        label: "Retailer walked",
        detail:
          "The retailer has left the table. The order is lost; the production and cash exposure remain yours.",
      };
    }
    return {
      role: seat,
      mandate,
      status: "at-risk",
      label: "Retailer counter open",
      detail:
        "The retailer has countered and the deal is not closed. Accept the counter or revise before the next refusal loses the order.",
    };
  }

  if (seat === "buyer") {
    const cheaper = state.sim.cheaper;
    const lower = state.route === cheaper;
    return {
      role: seat,
      mandate,
      status: lower ? "held" : "missed",
      label: lower ? "Lower landed route" : "More expensive route chosen",
      detail: lower
        ? `You chose ${state.route === "direct" ? "Direct" : "the hub"}, the lower landed route at ${eurKg(state.route === "direct" ? state.sim.direct.landedPerSaleableKg : state.sim.hub.landedPerSaleableKg)} at this volume.`
        : `The lower landed route at this volume is ${cheaper === "direct" ? "Direct" : "the hub"}. The chosen route carries a cost premium.`,
    };
  }

  const cap = state.hubMarginCap;
  const margin = state.inputs.hubMargin;
  if (cap === null) {
    return {
      role: seat,
      mandate,
      status: "at-risk",
      label: "No outside option",
      detail: "The buyer's outside option is not available in this state.",
    };
  }
  const within = margin <= cap + 1e-9;
  return {
    role: seat,
    mandate,
    status: within ? "held" : "missed",
    label: within ? "Account retained" : "Buyer can walk",
    detail: within
      ? `Your ${pct(margin, 2)} margin sits inside the buyer's ${pct(cap, 2)} direct-import cap at this volume.`
      : `Your ${pct(margin, 2)} margin sits above the buyer's ${pct(cap, 2)} direct-import cap. The account is at risk.`,
  };
}

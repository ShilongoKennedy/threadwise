import { buildMissionState, checksForSeat } from "./engine";
import { FIRST_MISSION } from "./first";
import type { MasteryDimension, MissionCheck, MissionDecision, MissionRole } from "./types";
import type { LearningRecord } from "./record";

export interface CohortCheckStat {
  id: string;
  prompt: string;
  dimension: MasteryDimension;
  seat: MissionRole;
  correct: number;
  wrong: number;
  unanswered: number;
}

export interface CohortMiss {
  id: string;
  prompt: string;
  seat: MissionRole;
  wrong: number;
  unanswered: number;
}

export interface CohortRoleResult {
  seat: MissionRole;
  count: number;
  avgProfit: number;
  finalRoutes: { direct: number; hub: number };
}

export interface CohortSummary {
  total: number;
  seats: Record<MissionRole, number>;
  pilotRoutes: { direct: number; hub: number };
  finalRoutes: { direct: number; hub: number };
  incoterms: Record<string, number>;
  payTerms: Record<string, number>;
  hubMargins: { count: number; min: number | null; max: number | null; avg: number | null };
  transfer: { sound: number; partial: number; unsupported: number; missing: number };
  checkRate: { correct: number; possible: number };
  checkStats: CohortCheckStat[];
  commonMisses: CohortMiss[];
  roles: CohortRoleResult[];
}

const ROLE_ORDER: MissionRole[] = ["producer", "buyer", "intermediary"];

function finalDecision(record: LearningRecord): MissionDecision | undefined {
  return (
    record.decisions.find((decision) => decision.phase === "scale") ??
    record.decisions.find((decision) => decision.phase === "pilot")
  );
}

function bump(record: Record<string, number>, key: string | undefined) {
  if (!key) return;
  record[key] = (record[key] ?? 0) + 1;
}

export function analyzeCohort(records: LearningRecord[]): CohortSummary {
  const summary: CohortSummary = {
    total: records.length,
    seats: { producer: 0, buyer: 0, intermediary: 0 },
    pilotRoutes: { direct: 0, hub: 0 },
    finalRoutes: { direct: 0, hub: 0 },
    incoterms: {},
    payTerms: {},
    hubMargins: { count: 0, min: null, max: null, avg: null },
    transfer: { sound: 0, partial: 0, unsupported: 0, missing: 0 },
    checkRate: { correct: 0, possible: 0 },
    checkStats: [],
    commonMisses: [],
    roles: [],
  };
  const checksById = new Map<string, MissionCheck>();
  const stats = new Map<string, CohortCheckStat>();
  const margins: number[] = [];
  const roleProfits: Record<MissionRole, number[]> = { producer: [], buyer: [], intermediary: [] };
  const roleRoutes: Record<MissionRole, { direct: number; hub: number }> = {
    producer: { direct: 0, hub: 0 },
    buyer: { direct: 0, hub: 0 },
    intermediary: { direct: 0, hub: 0 },
  };

  for (const record of records) {
    summary.seats[record.seat] += 1;
    const seatChecks = checksForSeat(FIRST_MISSION, record.seat);
    for (const check of seatChecks) {
      checksById.set(check.id, check);
      if (!stats.has(check.id)) {
        stats.set(check.id, {
          id: check.id,
          prompt: check.prompt,
          dimension: check.dimension,
          seat: record.seat,
          correct: 0,
          wrong: 0,
          unanswered: 0,
        });
      }
    }

    let finalRoute: "direct" | "hub";
    let finalProfit = 0;
    try {
      const pilot = buildMissionState(FIRST_MISSION, record.seat, record.decisions, {
        scope: "pilot",
        volume: FIRST_MISSION.pilotMt,
      });
      const final = buildMissionState(FIRST_MISSION, record.seat, record.decisions, {
        scope: "scale",
      });
      summary.pilotRoutes[pilot.route] += 1;
      summary.finalRoutes[final.route] += 1;
      finalRoute = final.route;
      finalProfit = final.books.profit;
    } catch {
      continue;
    }
    roleRoutes[record.seat][finalRoute] += 1;
    roleProfits[record.seat].push(finalProfit);

    const decision = finalDecision(record);
    if (decision?.kind === "buyer" || decision?.kind === "producer") {
      bump(summary.incoterms, decision.incoterm);
      bump(summary.payTerms, decision.payTerm);
    }
    if (decision?.kind === "intermediary") {
      margins.push(decision.hubMargin);
    }

    if (record.transfer) {
      summary.transfer[record.transfer.verdict] += 1;
    } else {
      summary.transfer.missing += 1;
    }

    for (const check of seatChecks) {
      summary.checkRate.possible += 1;
      const stat = stats.get(check.id);
      if (!stat) continue;
      const answer = record.checks[check.id];
      if (!answer) {
        stat.unanswered += 1;
      } else if (answer === check.correct) {
        stat.correct += 1;
        summary.checkRate.correct += 1;
      } else {
        stat.wrong += 1;
      }
    }
  }

  summary.hubMargins.count = margins.length;
  if (margins.length) {
    summary.hubMargins.min = Math.min(...margins);
    summary.hubMargins.max = Math.max(...margins);
    summary.hubMargins.avg = margins.reduce((sum, value) => sum + value, 0) / margins.length;
  }
  summary.checkStats = [...stats.values()].sort((a, b) => {
    if (b.wrong + b.unanswered !== a.wrong + a.unanswered) {
      return b.wrong + b.unanswered - (a.wrong + a.unanswered);
    }
    return a.prompt.localeCompare(b.prompt);
  });
  summary.commonMisses = summary.checkStats
    .filter((stat) => stat.wrong + stat.unanswered > 0)
    .slice(0, 4)
    .map((stat) => ({
      id: stat.id,
      prompt: stat.prompt,
      seat: stat.seat,
      wrong: stat.wrong,
      unanswered: stat.unanswered,
    }));
  summary.roles = ROLE_ORDER.map((seat) => {
    const profits = roleProfits[seat];
    return {
      seat,
      count: profits.length,
      avgProfit: profits.length
        ? profits.reduce((sum, value) => sum + value, 0) / profits.length
        : 0,
      finalRoutes: roleRoutes[seat],
    };
  });
  return summary;
}

export function cohortRecordLabel(record: LearningRecord): string {
  return `${record.seat} · ${record.decisions.map((decision) => decision.phase).join(" + ") || "no decisions"}`;
}

export function cohortCheckPrompt(checks: MissionCheck[], id: string): string {
  return checks.find((check) => check.id === id)?.prompt ?? id;
}

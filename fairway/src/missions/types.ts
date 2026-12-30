import type { Incoterm, Inputs, PayTerm, RouteId, Seat, SeatBooks, Simulation } from "../model";

export type MissionRole = "producer" | "buyer" | "intermediary";

export type MissionPhaseId =
  "brief" | "read" | "pilot" | "pilot-result" | "scale" | "scale-result" | "debrief";

export type MissionDecisionPhase = "pilot" | "scale";

export type MissionDecision =
  | {
      kind: "buyer";
      phase: MissionDecisionPhase;
      route: RouteId;
      incoterm: Incoterm;
      payTerm: PayTerm;
      rationale: string;
      at: number;
    }
  | {
      kind: "producer";
      phase: MissionDecisionPhase;
      incoterm: Incoterm;
      payTerm: PayTerm;
      rationale: string;
      at: number;
    }
  | {
      kind: "intermediary";
      phase: MissionDecisionPhase;
      hubMargin: number;
      rationale: string;
      at: number;
    };

export type Provenance = "workbook-locked" | "derived" | "assumption" | "sourced" | "not-modelled";

export type MasteryDimension = "cost" | "risk" | "cash" | "cold" | "role" | "regulatory";

export interface MissionSource {
  id: string;
  title: string;
  publisher: string;
  url?: string;
  asOf: string;
  status: "internal" | "verified" | "provisional";
  licence?: string;
  note: string;
}

export interface MissionFact {
  id: string;
  label: string;
  value: string;
  provenance: Provenance;
  sourceIds: string[];
  seats?: MissionRole[];
}

export interface MissionCheckOption {
  id: string;
  label: string;
}

export interface MissionCheck {
  id: string;
  dimension: MasteryDimension;
  role?: MissionRole;
  prompt: string;
  options: MissionCheckOption[];
  correct: string;
  explanation: string;
  keywords: string[];
  sourceIds: string[];
}

export interface MissionInboxMessage {
  phase: MissionDecisionPhase;
  from: string;
  subject: string;
  body: string;
}

export interface MissionSeatSpec {
  role: MissionRole;
  label: string;
  short: string;
  seat: Seat;
  brief: string;
  objective: string;
  pilotPrompt: string;
  scalePrompt: string;
  roleCheckId: string;
  mandate: string;
  inbox: MissionInboxMessage[];
}

export interface MissionSpec {
  id: string;
  version: string;
  title: string;
  minutes: number;
  pilotMt: number;
  scaleMt: number;
  startInputs: Inputs;
  seats: Record<MissionRole, MissionSeatSpec>;
  checks: MissionCheck[];
  sources: MissionSource[];
  regulatory: {
    headline: string;
    status: string;
    sourceIds: string[];
  };
}

export interface MissionState {
  inputs: Inputs;
  route: RouteId;
  volume: number;
  sim: Simulation;
  books: SeatBooks;
  hubMarginCap: number | null;
}

export interface MissionProgress {
  version: 1;
  missionId: string;
  specVersion: string;
  seat: MissionRole;
  phase: MissionPhaseId;
  decisions: MissionDecision[];
  checks: Record<string, string>;
  transfer?: MissionTransferResult;
  negotiation?: { pilot: number; scale: number };
  dealLost?: { phase: MissionDecisionPhase; at: number };
  startedAt: number;
  updatedAt: number;
}

export interface MissionTransferResult {
  caseId: string;
  choice: "direct" | "hub";
  choiceCorrect: boolean;
  expectedRoute: "direct" | "hub";
  verdict: "sound" | "partial" | "unsupported";
  at: number;
}

export interface MissionMasteryEntry {
  dimension: MasteryDimension;
  label: string;
  level: 0 | 1 | 2 | 3;
  evidence: string;
  checkId: string;
  sourceIds: string[];
}

export interface CoachReply {
  answer: string;
  probe: string;
  evidenceIds: string[];
  sourceIds: string[];
}

export interface DebriefReply {
  headline: string;
  summary: string;
  strengths: string[];
  gaps: string[];
  probe: string;
  evidenceIds: string[];
  sourceIds: string[];
}

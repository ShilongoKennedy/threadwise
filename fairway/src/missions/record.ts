import { FIRST_MISSION_ID, FIRST_MISSION_VERSION } from "./first";
import type { MissionDecision, MissionProgress, MissionRole, MissionTransferResult } from "./types";

export const LEARNING_RECORD_PREFIX = "FWR1.";

export interface LearningRecord {
  v: 1;
  missionId: string;
  specVersion: string;
  seat: MissionRole;
  decisions: MissionDecision[];
  checks: Record<string, string>;
  transfer?: MissionTransferResult;
  dealLost?: { phase: "pilot" | "scale"; at: number };
  at: number;
}

const ROLE_SET = new Set<MissionRole>(["producer", "buyer", "intermediary"]);
const VERDICT_SET = new Set(["sound", "partial", "unsupported"]);
const ROUTE_SET = new Set(["direct", "hub"]);

function encodeBase64Url(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(raw: string): string {
  const base64 = raw.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function makeLearningRecord(progress: MissionProgress, at = Date.now()): LearningRecord {
  return {
    v: 1,
    missionId: progress.missionId,
    specVersion: progress.specVersion,
    seat: progress.seat,
    decisions: progress.decisions.map((decision) => ({ ...decision })),
    checks: { ...progress.checks },
    ...(progress.transfer ? { transfer: progress.transfer } : {}),
    ...(progress.dealLost ? { dealLost: progress.dealLost } : {}),
    at,
  };
}

export function encodeLearningRecord(record: LearningRecord): string {
  return `${LEARNING_RECORD_PREFIX}${encodeBase64Url(JSON.stringify(record))}`;
}

function validDecision(decision: MissionDecision, seat: MissionRole): boolean {
  if (!decision || decision.kind !== seat) return false;
  if (decision.phase !== "pilot" && decision.phase !== "scale") return false;
  if (typeof decision.at !== "number" || typeof decision.rationale !== "string") return false;
  if (decision.kind === "intermediary") {
    return (
      Number.isFinite(decision.hubMargin) && decision.hubMargin >= 0 && decision.hubMargin <= 0.5
    );
  }
  return Boolean(decision.incoterm) && Boolean(decision.payTerm);
}

export function decodeLearningRecord(code: string): LearningRecord | null {
  try {
    const trimmed = code.trim();
    if (!trimmed.startsWith(LEARNING_RECORD_PREFIX)) return null;
    const parsed = JSON.parse(
      decodeBase64Url(trimmed.slice(LEARNING_RECORD_PREFIX.length)),
    ) as Partial<LearningRecord>;
    if (
      parsed.v !== 1 ||
      parsed.missionId !== FIRST_MISSION_ID ||
      parsed.specVersion !== FIRST_MISSION_VERSION ||
      !ROLE_SET.has(parsed.seat as MissionRole) ||
      !Array.isArray(parsed.decisions) ||
      parsed.decisions.length > 4 ||
      typeof parsed.checks !== "object" ||
      parsed.checks === null ||
      typeof parsed.at !== "number"
    ) {
      return null;
    }
    const phases = new Set<string>();
    for (const decision of parsed.decisions) {
      if (!validDecision(decision, parsed.seat as MissionRole)) return null;
      if (phases.has(decision.phase)) return null;
      phases.add(decision.phase);
    }
    if (parsed.dealLost) {
      if (
        (parsed.dealLost.phase !== "pilot" && parsed.dealLost.phase !== "scale") ||
        typeof parsed.dealLost.at !== "number"
      ) {
        return null;
      }
    }
    if (parsed.transfer) {
      if (
        typeof parsed.transfer.caseId !== "string" ||
        !ROUTE_SET.has(parsed.transfer.choice) ||
        !ROUTE_SET.has(parsed.transfer.expectedRoute) ||
        typeof parsed.transfer.choiceCorrect !== "boolean" ||
        !VERDICT_SET.has(parsed.transfer.verdict) ||
        typeof parsed.transfer.at !== "number"
      ) {
        return null;
      }
    }
    return parsed as LearningRecord;
  } catch {
    return null;
  }
}

export function parseLearningRecords(text: string): LearningRecord[] {
  const parts = text
    .split(/\s+/)
    .map((part) => part.trim())
    .filter((part) => part.startsWith(LEARNING_RECORD_PREFIX));
  const records: LearningRecord[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const record = decodeLearningRecord(part);
    if (record && !seen.has(part)) {
      seen.add(part);
      records.push(record);
    }
  }
  return records;
}

export function learningRecordNote(): string {
  return "A learning record contains the seat, decision log, diagnostic answers and transfer verdict. It contains no name, email or account id. Anyone with the code can read it, so share it only with your instructor.";
}

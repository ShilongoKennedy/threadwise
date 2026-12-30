import { FIRST_MISSION_ID, FIRST_MISSION_VERSION } from "./first";
import type { MissionDecision, MissionRole } from "./types";

export const MISSION_CHALLENGE_KEY = `fairway:v1:mission:${FIRST_MISSION_ID}:challenge`;

export interface MissionChallenge {
  v: 1;
  missionId: string;
  specVersion: string;
  fromSeat: MissionRole;
  toSeat: MissionRole;
  decisions: MissionDecision[];
  at: number;
}

const ROLE_SET = new Set<MissionRole>(["producer", "buyer", "intermediary"]);

export function counterpartSeat(seat: MissionRole): MissionRole {
  if (seat === "producer") return "buyer";
  if (seat === "buyer") return "producer";
  return "buyer";
}

export function makeChallenge(seat: MissionRole, decisions: MissionDecision[]): MissionChallenge {
  return {
    v: 1,
    missionId: FIRST_MISSION_ID,
    specVersion: FIRST_MISSION_VERSION,
    fromSeat: seat,
    toSeat: counterpartSeat(seat),
    decisions: decisions.map((decision) => ({ ...decision, rationale: "Challenge run." })),
    at: Date.now(),
  };
}

export function encodeChallenge(challenge: MissionChallenge): string {
  const json = JSON.stringify(challenge);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeChallenge(raw: string): MissionChallenge | null {
  try {
    const base64 = raw.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<MissionChallenge>;
    if (
      parsed.v !== 1 ||
      parsed.missionId !== FIRST_MISSION_ID ||
      parsed.specVersion !== FIRST_MISSION_VERSION ||
      !ROLE_SET.has(parsed.fromSeat as MissionRole) ||
      !ROLE_SET.has(parsed.toSeat as MissionRole) ||
      !Array.isArray(parsed.decisions) ||
      parsed.decisions.length > 4 ||
      typeof parsed.at !== "number"
    ) {
      return null;
    }
    if (parsed.decisions.some((decision) => decision.kind !== parsed.fromSeat)) return null;
    return parsed as MissionChallenge;
  } catch {
    return null;
  }
}

export function challengeLink(challenge: MissionChallenge): string {
  const base =
    typeof window === "undefined"
      ? "/fairway/"
      : `${window.location.origin}${import.meta.env.BASE_URL}`;
  return `${base}?challenge=${encodeChallenge(challenge)}`;
}

export function writeChallenge(challenge: MissionChallenge) {
  try {
    window.localStorage.setItem(MISSION_CHALLENGE_KEY, JSON.stringify(challenge));
  } catch {
    // A challenge is optional; the mission still runs without storage.
  }
}

export function readChallenge(): MissionChallenge | null {
  try {
    const raw = window.localStorage.getItem(MISSION_CHALLENGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MissionChallenge;
    if (
      parsed.v !== 1 ||
      parsed.missionId !== FIRST_MISSION_ID ||
      parsed.specVersion !== FIRST_MISSION_VERSION
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearChallenge() {
  try {
    window.localStorage.removeItem(MISSION_CHALLENGE_KEY);
  } catch {
    // ignore
  }
}

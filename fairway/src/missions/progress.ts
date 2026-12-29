import { freshProgress } from "./engine";
import { FIRST_MISSION, FIRST_MISSION_ID, FIRST_MISSION_VERSION } from "./first";
import type { MissionProgress, MissionRole } from "./types";

export const MISSION_LAST_SEAT_KEY = `fairway:v1:mission:${FIRST_MISSION_ID}:last-seat`;
export const MISSION_STORAGE_PREFIX = `fairway:v1:mission:${FIRST_MISSION_ID}:`;

export function missionStorageKey(seat: MissionRole): string {
  return `${MISSION_STORAGE_PREFIX}${seat}`;
}

export function isMissionRole(value: string | null): value is MissionRole {
  return value === "producer" || value === "buyer" || value === "intermediary";
}

export function readMissionProgress(seat: MissionRole): MissionProgress | null {
  try {
    const raw = window.localStorage.getItem(missionStorageKey(seat));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MissionProgress;
    if (
      parsed.version !== 1 ||
      parsed.missionId !== FIRST_MISSION_ID ||
      parsed.specVersion !== FIRST_MISSION_VERSION ||
      parsed.seat !== seat
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeMissionProgress(progress: MissionProgress) {
  try {
    window.localStorage.setItem(missionStorageKey(progress.seat), JSON.stringify(progress));
  } catch {
    // The mission still works when storage is unavailable.
  }
}

export function readLastMissionSeat(): string | null {
  try {
    return window.localStorage.getItem(MISSION_LAST_SEAT_KEY);
  } catch {
    return null;
  }
}

export function writeLastMissionSeat(seat: MissionRole | null) {
  try {
    if (seat) window.localStorage.setItem(MISSION_LAST_SEAT_KEY, seat);
    else window.localStorage.removeItem(MISSION_LAST_SEAT_KEY);
  } catch {
    // Private mode: the run can still continue in memory.
  }
}

export function missionSavedFlags(): Record<MissionRole, boolean> {
  return {
    producer: Boolean(readMissionProgress("producer")),
    buyer: Boolean(readMissionProgress("buyer")),
    intermediary: Boolean(readMissionProgress("intermediary")),
  };
}

export function beginMissionSeat(seat: MissionRole, now = Date.now()): MissionProgress {
  const existing = readMissionProgress(seat);
  const next = existing ?? freshProgress(FIRST_MISSION, seat, now);
  writeLastMissionSeat(seat);
  writeMissionProgress(next);
  return next;
}

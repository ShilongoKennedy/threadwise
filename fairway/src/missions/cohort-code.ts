import { FIRST_MISSION_ID } from "./first";

export const MISSION_COHORT_KEY = `fairway:v1:mission:${FIRST_MISSION_ID}:cohort`;

export function normalizeCohortCode(value: string | null | undefined): string | null {
  if (!value) return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9]{6,12}$/.test(code) ? code : null;
}

export function writeCohortCode(value: string | null) {
  try {
    const code = normalizeCohortCode(value);
    if (code) window.localStorage.setItem(MISSION_COHORT_KEY, code);
    else window.localStorage.removeItem(MISSION_COHORT_KEY);
  } catch {
    // The manual submit field still works when storage is unavailable.
  }
}

export function readCohortCode(): string | null {
  try {
    return normalizeCohortCode(window.localStorage.getItem(MISSION_COHORT_KEY));
  } catch {
    return null;
  }
}

export function cohortStudentLink(code: string): string {
  const origin =
    typeof window === "undefined" ? "https://threadwise-beta.vercel.app" : window.location.origin;
  return `${origin}/fairway/?cohort=${encodeURIComponent(code)}`;
}

export function clearCohortCode() {
  writeCohortCode(null);
}

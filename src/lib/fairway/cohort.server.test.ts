import { createClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FIRST_MISSION,
  encodeLearningRecord,
  makeLearningRecord,
  type MissionProgress,
} from "../../../fairway/src/missions";

vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn() }));

vi.mock("@/lib/threadwise/env.server", () => ({
  supabaseServerConfig: () => ({ url: "http://test.supabase.local", key: "test-service" }),
}));

import { handleFairwayCohort } from "./cohort.server";

const cohortRow = {
  id: "11111111-1111-1111-1111-111111111111",
  code: "K7M2QP",
  title: "LUT class",
  created_at: "2026-12-30T00:00:00.000Z",
  updated_at: "2026-12-30T00:00:00.000Z",
};

const progress: MissionProgress = {
  version: 1,
  missionId: FIRST_MISSION.id,
  specVersion: FIRST_MISSION.version,
  seat: "buyer",
  phase: "debrief",
  decisions: [
    {
      kind: "buyer",
      phase: "pilot",
      route: "hub",
      incoterm: "FOB Walvis Bay",
      payTerm: "Letter of Credit (LC)",
      rationale: "The hub consolidates the half-full direct box.",
      at: 1,
    },
  ],
  checks: { "cost-44": "b" },
  transfer: {
    caseId: "shock-13",
    choice: "hub",
    choiceCorrect: true,
    expectedRoute: "hub",
    verdict: "sound",
    at: 3,
  },
  startedAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
};

const record = makeLearningRecord(progress, progress.startedAt);
const recordCode = encodeLearningRecord(record);

function fakeClient() {
  let existingRecord: { record_code: string } | null = null;
  let recordRows: Array<{ record_code: string; payload: unknown; created_at: string }> = [
    {
      record_code: recordCode,
      payload: record,
      created_at: "2026-12-30T00:00:00.000Z",
    },
  ];
  const from = vi.fn((table: string) => {
    const filters: Record<string, string> = {};
    const builder = {
      select: () => builder,
      eq: (column: string, value: string) => {
        filters[column] = value;
        return builder;
      },
      order: async () => ({ data: recordRows, error: null }),
      maybeSingle: async () => {
        if (table === "fairway_cohorts") return { data: cohortRow, error: null };
        if (table === "fairway_cohort_records" && (filters.run_key || filters.record_code)) {
          return { data: existingRecord, error: null };
        }
        return { data: null, error: null };
      },
      single: async () => ({ data: cohortRow, error: null }),
      insert: () => builder,
      update: () => builder,
      upsert: async () => {
        existingRecord = { record_code: recordCode };
        recordRows = [
          ...recordRows.filter((row) => row.record_code !== recordCode),
          { record_code: recordCode, payload: record, created_at: "2026-12-30T00:00:00.000Z" },
        ];
        return { data: null, error: null };
      },
    };
    return builder;
  });
  return { from };
}

function post(body: unknown) {
  return new Request("http://localhost/api/fairway/cohort", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Fairway live cohort endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createClient).mockReturnValue(fakeClient() as never);
  });

  it("creates a live cohort with a six-to-twelve character code", async () => {
    const response = await handleFairwayCohort(post({ action: "create", title: "LUT class" }));
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      action: string;
      cohort: { code: string; title: string };
    };
    expect(body.action).toBe("created");
    expect(body.cohort.code).toMatch(/^[A-Z0-9]{6,12}$/);
    expect(body.cohort.title).toBe("LUT class");
  });

  it("loads a live cohort and returns its record payloads", async () => {
    const response = await handleFairwayCohort(post({ action: "load", code: "K7M2QP" }));
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      action: string;
      records: Array<{ code: string; record: { seat: string } }>;
      count: number;
    };
    expect(body.action).toBe("loaded");
    expect(body.count).toBe(1);
    expect(body.records[0]?.code).toBe(recordCode);
    expect(body.records[0]?.record.seat).toBe("buyer");
  });

  it("submits a valid FWR1 record and deduplicates by the stable run key", async () => {
    const response = await handleFairwayCohort(
      post({ action: "submit", code: "K7M2QP", record: recordCode }),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { action: string; duplicate: boolean };
    expect(body.action).toBe("submitted");
    expect(body.duplicate).toBe(false);

    const second = await handleFairwayCohort(
      post({ action: "submit", code: "K7M2QP", record: recordCode }),
    );
    const secondBody = (await second.json()) as { duplicate: boolean };
    expect(secondBody.duplicate).toBe(true);
  });

  it("rejects a malformed record code", async () => {
    const response = await handleFairwayCohort(
      post({ action: "submit", code: "K7M2QP", record: "not-a-record-code" }),
    );
    expect(response.status).toBe(400);
  });

  it("rejects a malformed cohort code before touching the database", async () => {
    const response = await handleFairwayCohort(post({ action: "load", code: "abc" }));
    expect(response.status).toBe(400);
    expect(createClient).not.toHaveBeenCalled();
  });
});

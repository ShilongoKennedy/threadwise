import { createClient } from "@supabase/supabase-js";
import { decodeLearningRecord, type LearningRecord } from "../../../fairway/src/missions";
import { supabaseServerConfig } from "@/lib/threadwise/env.server";
import { clientKey, pruneBuckets, rateLimit } from "@/lib/threadwise/rate-limit";
import { cohortInputSchema } from "./cohort-schema";
import { fairwayJson } from "./http.server";

interface CohortRow {
  id: string;
  code: string;
  title: string;
  created_at: string;
  updated_at: string;
}

interface CohortRecordRow {
  record_code: string;
  payload: LearningRecord;
  created_at: string;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newCohortCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
}

function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /Could not find the table|relation .* does not exist/i.test(error.message ?? "")
  );
}

function serviceClient() {
  const { url, key } = supabaseServerConfig();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function tableMissingResponse() {
  return fairwayJson(
    {
      error:
        "Live cohort tables are not migrated yet. Apply the Fairway cohort migration, then try again. The local instructor room still works.",
      code: "FAIRWAY_COHORT_MIGRATION_REQUIRED",
    },
    503,
  );
}

function configurationResponse() {
  return fairwayJson(
    {
      error:
        "Live cohort persistence is not configured on this deployment. The local instructor room still works.",
      code: "FAIRWAY_COHORT_NOT_CONFIGURED",
    },
    503,
  );
}

async function createCohort(
  client: ReturnType<typeof createClient>,
  title: string,
): Promise<Response> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const code = newCohortCode();
    const { data, error } = await client
      .from("fairway_cohorts")
      .insert({ code, title: title || "Fairway cohort" })
      .select("id,code,title,created_at,updated_at")
      .single();
    if (!error && data) {
      const row = data as CohortRow;
      return fairwayJson(
        {
          action: "created",
          cohort: {
            code: row.code,
            title: row.title,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          },
        },
        200,
      );
    }
    if (isMissingTable(error)) return tableMissingResponse();
    if (error?.code !== "23505") {
      console.error("[fairway/cohort] create failed:", error);
      return fairwayJson({ error: "The cohort could not be created." }, 502);
    }
  }
  return fairwayJson({ error: "The cohort code could not be generated." }, 502);
}

async function loadCohort(
  client: ReturnType<typeof createClient>,
  code: string,
): Promise<Response> {
  const { data, error } = await client
    .from("fairway_cohorts")
    .select("id,code,title,created_at,updated_at")
    .eq("code", code)
    .maybeSingle();
  if (isMissingTable(error)) return tableMissingResponse();
  if (error) {
    console.error("[fairway/cohort] load cohort failed:", error);
    return fairwayJson({ error: "The cohort could not be loaded." }, 502);
  }
  const cohort = data as CohortRow | null;
  if (!cohort) return fairwayJson({ error: "No cohort exists with that code." }, 404);

  const { data: rows, error: recordsError } = await client
    .from("fairway_cohort_records")
    .select("record_code,payload,created_at")
    .eq("cohort_id", cohort.id)
    .order("created_at", { ascending: true });
  if (isMissingTable(recordsError)) return tableMissingResponse();
  if (recordsError) {
    console.error("[fairway/cohort] load records failed:", recordsError);
    return fairwayJson({ error: "The cohort records could not be loaded." }, 502);
  }
  const records = ((rows ?? []) as CohortRecordRow[]).map((row) => ({
    code: row.record_code,
    record: row.payload,
    createdAt: row.created_at,
  }));
  return fairwayJson(
    {
      action: "loaded",
      cohort: {
        code: cohort.code,
        title: cohort.title,
        createdAt: cohort.created_at,
        updatedAt: cohort.updated_at,
      },
      records,
      count: records.length,
    },
    200,
  );
}

async function submitCohort(
  client: ReturnType<typeof createClient>,
  code: string,
  recordCode: string,
): Promise<Response> {
  const record = decodeLearningRecord(recordCode);
  if (!record) {
    return fairwayJson({ error: "That learning record is not a valid FWR1 mission record." }, 400);
  }
  const { data: cohortData, error: cohortError } = await client
    .from("fairway_cohorts")
    .select("id")
    .eq("code", code)
    .maybeSingle();
  if (isMissingTable(cohortError)) return tableMissingResponse();
  if (cohortError) {
    console.error("[fairway/cohort] submit cohort lookup failed:", cohortError);
    return fairwayJson({ error: "The cohort could not be checked." }, 502);
  }
  const cohort = cohortData as { id: string } | null;
  if (!cohort) return fairwayJson({ error: "No cohort exists with that code." }, 404);

  const runKey = `${record.seat}:${record.at}`;
  const { data: existingData, error: existingError } = await client
    .from("fairway_cohort_records")
    .select("record_code")
    .eq("cohort_id", cohort.id)
    .eq("run_key", runKey)
    .maybeSingle();
  if (isMissingTable(existingError)) return tableMissingResponse();
  if (existingError) {
    console.error("[fairway/cohort] submit existing lookup failed:", existingError);
    return fairwayJson({ error: "The learning record could not be checked." }, 502);
  }
  const existing = existingData as { record_code: string } | null;
  const duplicate = existing?.record_code === recordCode;
  if (!duplicate) {
    const { error: insertError } = await client.from("fairway_cohort_records").upsert(
      {
        cohort_id: cohort.id,
        record_code: recordCode,
        run_key: runKey,
        seat: record.seat,
        payload: record,
      },
      { onConflict: "cohort_id,run_key" },
    );
    if (isMissingTable(insertError)) return tableMissingResponse();
    if (insertError) {
      console.error("[fairway/cohort] submit upsert failed:", insertError);
      return fairwayJson({ error: "The learning record could not be added." }, 502);
    }
    await client
      .from("fairway_cohorts")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", cohort.id);
  }
  const { count } = await client
    .from("fairway_cohort_records")
    .select("id", { count: "exact", head: true })
    .eq("cohort_id", cohort.id);
  return fairwayJson(
    {
      action: "submitted",
      duplicate,
      code,
      count: count ?? null,
      seat: record.seat,
    },
    200,
  );
}

export async function handleFairwayCohort(request: Request): Promise<Response> {
  try {
    const raw = await request.text();
    if (raw.length > 50_000) {
      return fairwayJson({ error: "That cohort request is too large." }, 413);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return fairwayJson({ error: "Send JSON." }, 400);
    }
    const result = cohortInputSchema.safeParse(parsed);
    if (!result.success) {
      return fairwayJson({ error: "The cohort request was in the wrong format." }, 400);
    }
    const input = result.data;

    pruneBuckets();
    const gate = rateLimit(
      clientKey(request, `fairway-cohort-${input.action}`),
      input.action === "create" ? 20 : 120,
      60 * 60 * 1000,
    );
    if (!gate.ok) {
      return fairwayJson(
        {
          error: `The cohort room needs a short break. Try again in ${Math.ceil(gate.retryAfter / 60)} minutes.`,
        },
        429,
      );
    }

    const client = serviceClient();
    if (!client) return configurationResponse();

    if (input.action === "create") {
      return createCohort(client, input.title ?? "Fairway cohort");
    }
    if (input.action === "load") {
      return loadCohort(client, input.code);
    }
    return submitCohort(client, input.code, input.record);
  } catch (error) {
    console.error("[fairway/cohort] failed:", error);
    return fairwayJson(
      { error: "The cohort room could not complete that request. The local room is unaffected." },
      502,
    );
  }
}

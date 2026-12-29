import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { serverEnv } from "@/lib/threadwise/env.server";

export type FairwayAuthResult =
  | { userId?: undefined; response?: undefined }
  | { userId: string; response?: undefined }
  | { userId?: undefined; response: Response };

/**
 * Fairway's first mission is guest-first. If a signed-in Threadwise user sends
 * a bearer token, validate it and honour an existing AI access pause. Invalid
 * tokens are rejected rather than silently downgraded.
 */
export async function optionalFairwayUser(request: Request): Promise<FairwayAuthResult> {
  const header = request.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return {};

  const token = header.slice("Bearer ".length).trim();
  if (!token || token.split(".").length !== 3) {
    return {
      response: Response.json(
        { error: "Sign in again to use the coach with your account." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  const url = serverEnv("SUPABASE_URL");
  const key = serverEnv("SUPABASE_PUBLISHABLE_KEY") ?? serverEnv("SUPABASE_ANON_KEY");
  if (!url || !key) return {};

  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });

  const { data: claims, error } = await client.auth.getClaims(token);
  const userId = claims?.claims.sub;
  if (error || !userId) {
    return {
      response: Response.json(
        { error: "Sign in again to use the coach with your account." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  const { data: paused, error: pauseError } = await client
    .from("ai_access_state")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (pauseError) {
    console.error("[fairway] could not check AI access pause:", pauseError);
    return {
      response: Response.json(
        { error: "Could not check access to the coach. Try again." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }
  if (paused) {
    return {
      response: Response.json(
        { error: paused.reason },
        { status: paused.status, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  return { userId };
}

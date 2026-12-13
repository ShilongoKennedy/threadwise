import { createFileRoute } from "@tanstack/react-router";
import { clientKey, rateLimit } from "@/lib/threadwise/rate-limit";

const json = (body: unknown, status: number) =>
  Response.json({ ...(body as object) }, { status, headers: { "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/meridian/feedback")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const gate = rateLimit(clientKey(request, "meridian-feedback"), 20, 60 * 60 * 1000);
        if (!gate.ok) return json({ error: "That is enough for now. Come back in a little while." }, 429);
        let body: { question?: string; concept?: string; terms?: string[]; answer?: string };
        try { body = (await request.json()) as typeof body; }
        catch { return json({ error: "Send your explanation." }, 400); }
        const answer = (body.answer ?? "").trim();
        if (answer.length < 40) return json({ error: "Write a little more — one sentence is not enough to diagnose." }, 400);
        if (answer.length > 4000) return json({ error: "Keep the explanation under 4,000 characters." }, 400);
        if (!body.question || !body.concept) return json({ error: "Missing the question." }, 400);
        try {
          const { assessExplanation } = await import("@/lib/meridian/feedback");
          const feedback = await assessExplanation({
            question: body.question,
            concept: body.concept,
            terms: Array.isArray(body.terms) ? body.terms : [],
            answer,
          });
          return json({ ok: true, feedback }, 200);
        } catch (error) {
          console.error("[meridian/feedback] failed:", error);
          return json({ error: "The tutor could not respond just now. Try again." }, 502);
        }
      },
    },
  },
});

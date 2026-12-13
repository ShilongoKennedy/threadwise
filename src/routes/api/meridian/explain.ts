import { createFileRoute } from "@tanstack/react-router";
import { clientKey, rateLimit } from "@/lib/threadwise/rate-limit";

const json = (body: unknown, status: number) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/meridian/explain")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const gate = rateLimit(clientKey(request, "meridian-explain"), 5, 10 * 60 * 1000);
        if (!gate.ok) return json({ error: "Give the reading desk a few minutes, then try again." }, 429);
        let body: { text?: string };
        try { body = (await request.json()) as { text?: string }; }
        catch { return json({ error: "Send the text you want to read." }, 400); }
        const text = (body.text ?? "").trim();
        if (text.length < 80) return json({ error: "Paste at least a paragraph so there is something to read." }, 400);
        if (text.length > 14_000) return json({ error: "Keep the text under 14,000 characters for this first pass." }, 400);
        try {
          const { explainDocument } = await import("@/lib/meridian/explain");
          try {
            const map = await explainDocument(text);
            return json({ ok: true, map }, 200);
          } catch (firstError) {
            // Long PDFs can produce a response that is still too large for the
            // structured-output pass. Retry with progressively less text.
            console.warn("[meridian/explain] first pass failed, retrying shorter:", firstError);
            try {
              const map = await explainDocument(text.slice(0, 8_000));
              return json({ ok: true, map }, 200);
            } catch (secondError) {
              console.warn("[meridian/explain] second pass failed, retrying core:", secondError);
              const map = await explainDocument(text.slice(0, 5_000));
              return json({ ok: true, map }, 200);
            }
          }
        } catch (error) {
          console.error("[meridian/explain] failed:", error);
          return json({ error: "The reading map could not be built. Try a shorter excerpt." }, 502);
        }
      },
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";
import { clientKey, rateLimit } from "@/lib/threadwise/rate-limit";

const json = (body: unknown, status: number) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/exchange/guide")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const gate = rateLimit(clientKey(request, "exchange-guide"), 6, 10 * 60 * 1000);
        if (!gate.ok) return json({ error: "Give the desk a few minutes, then try again." }, 429);
        let body: { text?: string };
        try { body = (await request.json()) as { text?: string }; }
        catch { return json({ error: "Send a text to read." }, 400); }
        const text = (body.text ?? "").trim();
        if (text.length < 80) return json({ error: "Paste at least a paragraph." }, 400);
        if (text.length > 14_000) return json({ error: "Keep the text under 14,000 characters." }, 400);
        try {
          const { guideDocument } = await import("@/lib/exchange/guide");
          try {
            return json({ ok: true, guide: await guideDocument(text) }, 200);
          } catch (firstError) {
            console.warn("[exchange/guide] first pass failed, retrying shorter:", firstError);
            return json({ ok: true, guide: await guideDocument(text.slice(0, 8_000)) }, 200);
          }
        } catch (error) {
          console.error("[exchange/guide] failed:", error);
          return json({ error: "The guided reading could not be built. Try a shorter excerpt." }, 502);
        }
      },
    },
  },
});

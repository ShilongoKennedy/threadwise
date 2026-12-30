import { createFileRoute } from "@tanstack/react-router";
import { fairwayMethodNotAllowed } from "@/lib/fairway/http.server";

export const Route = createFileRoute("/api/fairway/transfer")({
  server: {
    handlers: {
      GET: () => fairwayMethodNotAllowed(),
      PUT: () => fairwayMethodNotAllowed(),
      PATCH: () => fairwayMethodNotAllowed(),
      DELETE: () => fairwayMethodNotAllowed(),
      POST: async ({ request }) => {
        const { handleFairwayTransfer } = await import("@/lib/fairway/ai.server");
        return handleFairwayTransfer(request);
      },
    },
  },
});

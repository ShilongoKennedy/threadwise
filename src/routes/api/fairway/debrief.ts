import { createFileRoute } from "@tanstack/react-router";
import { fairwayMethodNotAllowed } from "@/lib/fairway/http.server";

export const Route = createFileRoute("/api/fairway/debrief")({
  server: {
    handlers: {
      GET: () => fairwayMethodNotAllowed(),
      PUT: () => fairwayMethodNotAllowed(),
      PATCH: () => fairwayMethodNotAllowed(),
      DELETE: () => fairwayMethodNotAllowed(),
      POST: async ({ request }) => {
        const { handleFairwayDebrief } = await import("@/lib/fairway/ai.server");
        return handleFairwayDebrief(request);
      },
    },
  },
});

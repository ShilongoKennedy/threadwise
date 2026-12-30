import { createFileRoute } from "@tanstack/react-router";
import { fairwayMethodNotAllowed } from "@/lib/fairway/http.server";

export const Route = createFileRoute("/api/fairway/world")({
  server: {
    handlers: {
      GET: () => fairwayMethodNotAllowed(),
      PUT: () => fairwayMethodNotAllowed(),
      PATCH: () => fairwayMethodNotAllowed(),
      DELETE: () => fairwayMethodNotAllowed(),
      POST: async ({ request }) => {
        const { handleFairwayWorld } = await import("@/lib/fairway/world.server");
        return handleFairwayWorld(request);
      },
    },
  },
});

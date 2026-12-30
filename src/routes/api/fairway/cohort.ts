import { createFileRoute } from "@tanstack/react-router";
import { fairwayMethodNotAllowed } from "@/lib/fairway/http.server";

export const Route = createFileRoute("/api/fairway/cohort")({
  server: {
    handlers: {
      GET: () => fairwayMethodNotAllowed(),
      PUT: () => fairwayMethodNotAllowed(),
      PATCH: () => fairwayMethodNotAllowed(),
      DELETE: () => fairwayMethodNotAllowed(),
      POST: async ({ request }) => {
        const { handleFairwayCohort } = await import("@/lib/fairway/cohort.server");
        return handleFairwayCohort(request);
      },
    },
  },
});

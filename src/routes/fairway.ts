import { createFileRoute } from "@tanstack/react-router";
import fairwayIndexHtml from "../../public/fairway/index.html?raw";

/**
 * Serve Fairway's separate static document at /fairway.
 *
 * This is deliberately not a React page and it does not import Fairway's app
 * tree. It returns the same HTML that the static build emits, so the browser
 * opens Fairway's own CSS, scripts and hash router. The route exists because
 * Vite/Vercel normalize /fairway/ to /fairway, which otherwise falls through to
 * TanStack's 404.
 */
export const Route = createFileRoute("/fairway")({
  server: {
    handlers: {
      GET: () =>
        new Response(fairwayIndexHtml, {
          status: 200,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
          },
        }),
    },
  },
});

export function fairwayJson(body: unknown, status: number): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function fairwayMethodNotAllowed(): Response {
  return fairwayJson({ error: "Method not allowed. Use POST." }, 405);
}

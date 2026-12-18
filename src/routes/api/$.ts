import { createFileRoute } from "@tanstack/react-router";

// Assessment API used by the portal script in public/legacy/app.js. Candidate endpoints are
// open by design; every admin/* endpoint checks the signed hiring-manager token in the handler.
async function handle({ request, params }: { request: Request; params: { _splat?: string } }) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  };
  try {
    const text = request.method === "GET" ? "" : await request.text();
    let body: Record<string, unknown> = {};
    if (text) {
      try {
        const parsed: unknown = JSON.parse(text);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
          body = parsed as Record<string, unknown>;
      } catch {
        return new Response(JSON.stringify({ error: "Request body is not valid JSON." }), { status: 400, headers });
      }
    }
    const { handleQuizApi } = await import("@/lib/quiz-api.server");
    const result = await handleQuizApi(
      request.method,
      params._splat ?? "",
      body,
      request.headers.get("x-admin-token") ?? "",
    );
    return new Response(JSON.stringify(result.body), { status: result.status, headers });
  } catch (error) {
    console.error(error);
    return new Response(JSON.stringify({ error: "Internal server error." }), { status: 500, headers });
  }
}

export const Route = createFileRoute("/api/$")({
  server: { handlers: { GET: handle, POST: handle, PUT: handle, DELETE: handle } },
});

// GET /api/public/jobs/:id — fetch the status + persisted result of a
// previously submitted API run. Every POST to /generate, /carousel,
// /replicate, and /recompose writes a job row and returns `jobId` in the
// response — use this endpoint to fetch the result again later (e.g. from
// a chat bot, share link, or retry queue) without re-running the model.
import { createFileRoute } from "@tanstack/react-router";
import { getJob } from "@/lib/jobs.server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};
const json = (s: number, b: unknown) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });

function checkAuth(request: Request): Response | null {
  const expected = process.env.MAVEY_API_KEY;
  if (!expected) return json(401, { error: "Server missing MAVEY_API_KEY" });
  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token || token !== expected) return json(401, { error: "Invalid or missing bearer token" });
  return null;
}

export const Route = createFileRoute("/api/public/jobs/$id")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ request, params }) => {
        const auth = checkAuth(request);
        if (auth) return auth;
        const id = params.id;
        if (!/^[0-9a-f-]{36}$/i.test(id)) return json(400, { error: "Invalid job id" });
        try {
          const row = await getJob(id);
          if (!row) return json(404, { error: "Job not found" });
          return json(200, { ok: true, job: row });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Lookup failed";
          return json(500, { ok: false, error: message });
        }
      },
    },
  },
});

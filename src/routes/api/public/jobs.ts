// GET /api/public/jobs — list recent API runs (generate / carousel /
// replicate / recompose) with their persisted input + result. Use to browse
// history and pipe a previous `id` (jobId) into POST /api/public/recompose
// with a `copyPatch` to easily edit the text of a previous slide without
// regenerating the background image.
//
// Query params (all optional):
//   ?limit=25            1..100, default 25
//   ?kind=generate       generate | carousel | replicate | recompose
//   ?status=succeeded    queued | running | succeeded | failed
//   ?source=mavey-api    filter by source tag
//   ?before=<ISO date>   paginate older than this created_at
//   ?slim=1              omit `result` / `input` payloads (id + meta only)
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};
const json = (s: number, b: unknown) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { "Content-Type": "application/json", ...CORS },
  });

function checkAuth(request: Request): Response | null {
  const expected = process.env.MAVEY_API_KEY;
  if (!expected) return json(401, { error: "Server missing MAVEY_API_KEY" });
  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token || token !== expected) return json(401, { error: "Invalid or missing bearer token" });
  return null;
}

const Query = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  kind: z.enum(["generate", "carousel", "replicate", "recompose"]).optional(),
  status: z.enum(["queued", "running", "succeeded", "failed"]).optional(),
  source: z.string().min(1).max(64).optional(),
  before: z.string().datetime().optional(),
  slim: z.coerce.boolean().optional(),
});

export const Route = createFileRoute("/api/public/jobs")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ request }) => {
        const auth = checkAuth(request);
        if (auth) return auth;

        const url = new URL(request.url);
        const parsed = Query.safeParse(Object.fromEntries(url.searchParams));
        if (!parsed.success) {
          return json(400, { error: "Invalid query", details: parsed.error.flatten() });
        }
        const q = parsed.data;

        const cols = q.slim
          ? "id, kind, status, source, total_ms, created_at, finished_at, error"
          : "id, kind, status, progress, source, input, result, error, total_ms, created_at, started_at, finished_at";

        let builder = supabaseAdmin
          .from("generation_jobs")
          .select(cols)
          .order("created_at", { ascending: false })
          .limit(q.limit);
        if (q.kind) builder = builder.eq("kind", q.kind);
        if (q.status) builder = builder.eq("status", q.status);
        if (q.source) builder = builder.eq("source", q.source);
        if (q.before) builder = builder.lt("created_at", q.before);

        const { data, error } = await builder;
        if (error) return json(500, { ok: false, error: error.message });

        const rows = data ?? [];
        return json(200, {
          ok: true,
          count: rows.length,
          jobs: rows,
          nextBefore:
            rows.length === q.limit
              ? (rows[rows.length - 1] as unknown as { created_at: string }).created_at
              : null,
          hint: "Pipe any `id` into POST /api/public/recompose with `{ jobId, copyPatch }` to edit text without regenerating the image.",
        });
      },
    },
  },
});

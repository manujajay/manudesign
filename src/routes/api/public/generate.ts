import { createFileRoute } from "@tanstack/react-router";
import { SlideInputSchema, runSlideGeneration } from "@/lib/generate.core";
import { logGeneration, extractRequestMeta, artifactFromResult } from "@/lib/generation-log.server";
import { createJob, completeJob, failJob } from "@/lib/jobs.server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function unauthorized(msg: string) {
  return new Response(JSON.stringify({ error: msg }), {
    status: 401,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

function checkAuth(request: Request): Response | null {
  const expected = process.env.MAVEY_API_KEY;
  if (!expected) return unauthorized("Server missing MAVEY_API_KEY");
  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token || token !== expected) return unauthorized("Invalid or missing bearer token");
  return null;
}

export const Route = createFileRoute("/api/public/generate")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const meta = extractRequestMeta(request);
        const auth = checkAuth(request);
        if (auth) return auth;
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          await logGeneration({
            source: "mavey-api", endpoint: "/api/public/generate",
            input: {}, status: "error", statusCode: 400, error: "Invalid JSON body",
            requestPayload: null, ...meta,
          });
          return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
            status: 400,
            headers: { "Content-Type": "application/json", ...CORS },
          });
        }
        const parsed = SlideInputSchema.safeParse(body);
        if (!parsed.success) {
          await logGeneration({
            source: "mavey-api", endpoint: "/api/public/generate",
            input: {}, status: "error", statusCode: 422,
            error: `Validation failed: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
            requestPayload: body, ...meta,
          });
          return new Response(
            JSON.stringify({ error: "Validation failed", issues: parsed.error.issues }),
            { status: 422, headers: { "Content-Type": "application/json", ...CORS } },
          );
        }
        // Create a job row up-front so the caller always gets a stable id,
        // even if generation fails. The id is also returned in the response.
        let jobId: string | null = null;
        try { jobId = await createJob({ kind: "generate", source: "mavey-api", input: parsed.data }); } catch { /* non-fatal */ }
        const startedAt = Date.now();
        try {
          const result = await runSlideGeneration(parsed.data);
          if (jobId) { try { await completeJob(jobId, result, Date.now() - startedAt); } catch { /* non-fatal */ } }
          await logGeneration({
            source: "mavey-api", endpoint: "/api/public/generate",
            input: parsed.data,
            status: "ok", statusCode: 200,
            totalMs: result.timing.totalMs,
            mediaUrl: result.media,
            provider: result.settings.provider,
            model: result.settings.model,
            requestPayload: body,
            artifact: artifactFromResult(result),
            ...meta,
          });
          return new Response(JSON.stringify({ ok: true, jobId, ...result }), {
            status: 200,
            headers: { "Content-Type": "application/json", ...CORS },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Generation failed";
          if (jobId) { try { await failJob(jobId, message, Date.now() - startedAt); } catch { /* non-fatal */ } }
          await logGeneration({
            source: "mavey-api", endpoint: "/api/public/generate",
            input: parsed.data,
            status: "error", statusCode: 500,
            error: message,
            requestPayload: body,
            ...meta,
          });
          return new Response(JSON.stringify({ ok: false, jobId, error: message }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...CORS },
          });
        }
      },
    },
  },
});

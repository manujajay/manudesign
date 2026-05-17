// POST /api/public/recompose — dedicated text-only edit endpoint.
// Equivalent to POST /generate with bgImageUrl set, but with a slimmer
// schema (no provider/model/marketingStyle) so agents can re-text an
// existing asset in one obvious call. Always free — no model spend.
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ComposeSchema, ComposeCopySchema, composeFromImageUrl, ASPECT_DIM, type ComposeInput } from "@/lib/composers";
import { logGeneration, extractRequestMeta } from "@/lib/generation-log.server";
import { getJob } from "@/lib/jobs.server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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

// Two ways to call this endpoint:
//
// 1) "Update text only" — easiest. Pass `jobId` from a previous /generate
//    (or /replicate, /carousel, /recompose) response, plus a partial
//    `copyPatch`. The server reuses the previous background image,
//    template, aspect, and full copy, and only overrides the fields you
//    specify. Zero AI spend, ~300 ms.
//
// 2) "Full control" — pass `bgImageUrl`, `aspect`, and a complete
//    `compose` block. Works without any prior job.
const Body = z.object({
  jobId: z.string().uuid().optional(),
  bgImageUrl: z.string().url().max(2000).optional(),
  aspect: z.enum(["4:5", "1:1", "16:9", "9:16", "3:4"]).optional(),
  compose: ComposeSchema.optional(),
  // Partial copy override when chaining off a jobId. Merged onto the
  // previous job's compose.copy. Same shape as compose.copy but every
  // field is optional, so you can change only the headline.
  copyPatch: ComposeCopySchema.partial().optional(),
  renderPng: z.boolean().default(true),
}).refine((d) => d.jobId || (d.bgImageUrl && d.compose), {
  message: "Provide either `jobId` (with optional copyPatch/compose overrides) OR both `bgImageUrl` and `compose`.",
  path: ["jobId"],
});

export const Route = createFileRoute("/api/public/recompose")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const meta = extractRequestMeta(request);
        const auth = checkAuth(request);
        if (auth) return auth;
        let body: unknown;
        try { body = await request.json(); } catch {
          await logGeneration({
            source: "mavey-api-recompose", endpoint: "/api/public/recompose",
            input: {}, status: "error", statusCode: 400, error: "Invalid JSON body", ...meta,
          });
          return json(400, { error: "Invalid JSON body" });
        }
        const parsed = Body.safeParse(body);
        if (!parsed.success) {
          await logGeneration({
            source: "mavey-api-recompose", endpoint: "/api/public/recompose",
            input: {}, status: "error", statusCode: 422,
            error: `Validation failed: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
            requestPayload: body, ...meta,
          });
          return json(422, { error: "Validation failed", issues: parsed.error.issues });
        }

        const started = Date.now();
        try {
          // Resolve effective inputs. When jobId is provided, hydrate
          // bgImageUrl + compose + aspect from the prior job result and
          // apply any user-supplied overrides (compose / copyPatch / aspect).
          let effectiveBg = parsed.data.bgImageUrl;
          let effectiveAspect: "4:5" | "1:1" | "16:9" | "9:16" | "3:4" =
            parsed.data.aspect ?? "4:5";
          let effectiveCompose: ComposeInput | undefined = parsed.data.compose;
          let sourceJobId: string | null = null;

          if (parsed.data.jobId) {
            const job = await getJob(parsed.data.jobId);
            if (!job) return json(404, { error: `Job ${parsed.data.jobId} not found` });
            if (job.status !== "succeeded") {
              return json(409, { error: `Job ${parsed.data.jobId} is ${job.status}, not 'succeeded'` });
            }
            const r = (job.result ?? {}) as {
              media?: string;
              aspect?: string;
              composed?: { template?: string; copy?: Record<string, unknown> } | null;
              archive?: { url?: string } | null;
            };
            const priorBg = r.media;
            const priorAspect = r.aspect as typeof effectiveAspect | undefined;
            const priorCompose = r.composed && r.composed.template && r.composed.copy
              ? { template: r.composed.template, copy: r.composed.copy }
              : null;
            if (!priorBg) return json(409, { error: `Job ${parsed.data.jobId} has no media to recompose` });
            if (!priorCompose && !parsed.data.compose) {
              return json(409, {
                error: `Job ${parsed.data.jobId} has no compose block — pass an explicit \`compose\` to recompose it`,
              });
            }
            effectiveBg = effectiveBg ?? priorBg;
            effectiveAspect = parsed.data.aspect ?? priorAspect ?? effectiveAspect;
            const baseCompose = parsed.data.compose ?? (priorCompose as ComposeInput);
            const patchedCopy = parsed.data.copyPatch
              ? { ...(baseCompose.copy as Record<string, unknown>), ...parsed.data.copyPatch }
              : baseCompose.copy;
            effectiveCompose = { template: baseCompose.template, copy: patchedCopy } as ComposeInput;
            sourceJobId = parsed.data.jobId;
          }

          if (!effectiveBg || !effectiveCompose) {
            return json(422, { error: "Could not resolve bgImageUrl + compose from inputs" });
          }

          const out = await composeFromImageUrl(effectiveBg, effectiveCompose, effectiveAspect);
          let pngDataUrl: string | null = null;
          if (parsed.data.renderPng) {
            const { rasterizeSvgToPng } = await import("@/lib/rasterize.server");
            const w = ASPECT_DIM[effectiveAspect].w;
            const png = await rasterizeSvgToPng(out.svg, w);
            let bin = ""; const chunk = 0x8000;
            for (let i = 0; i < png.length; i += chunk)
              bin += String.fromCharCode.apply(null, Array.from(png.subarray(i, i + chunk)));
            const b64 = typeof btoa === "function" ? btoa(bin) : Buffer.from(png).toString("base64");
            pngDataUrl = `data:image/png;base64,${b64}`;
          }
          const totalMs = Date.now() - started;
          await logGeneration({
            source: "mavey-api-recompose", endpoint: "/api/public/recompose",
            input: { compose: effectiveCompose, bgImageUrl: effectiveBg, aspect: effectiveAspect, sourceJobId },
            status: "ok", statusCode: 200,
            totalMs,
            mediaUrl: effectiveBg,
            provider: "bg-passthrough", model: "n/a",
            requestPayload: body,
            artifact: {
              media: effectiveBg,
              aspect: effectiveAspect,
              composed: {
                template: effectiveCompose.template,
                svgBytes: out.svg.length,
                pngBytes: pngDataUrl?.length ?? 0,
                hasSvg: true,
                hasPng: !!pngDataUrl,
              },
              timing: { totalMs },
            },
            ...meta,
          });
          return json(200, {
            ok: true,
            media: effectiveBg,
            sourceJobId,
            aspect: effectiveAspect,
            composed: {
              template: effectiveCompose.template,
              copy: effectiveCompose.copy,
              svg: out.svg,
              dataUrl: out.dataUrl,
              pngDataUrl,
            },
            timing: { totalMs },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Recompose failed";
          await logGeneration({
            source: "mavey-api-recompose", endpoint: "/api/public/recompose",
            input: parsed.data,
            status: "error", statusCode: 500,
            error: message, totalMs: Date.now() - started,
            requestPayload: body, ...meta,
          });
          return json(500, { ok: false, error: message });
        }
      },
    },
  },
});

// GET/POST /api/public/preview — payload preview / dry-run resolver.
//
// Returns the exact ready-to-POST body for /generate (single asset) or
// /carousel (whole batch) without spending any AI credit. Use this to:
//   1. Inspect what /replicate or /workflows/carousel-from-archive WILL send
//   2. Copy-paste the body into Postman / curl / your own backend
//   3. Compare overrides before running them
//
// Examples:
//   GET  /api/public/preview?archiveId=02_problem
//   GET  /api/public/preview?batchId=warm_analog
//   POST /api/public/preview { archiveId: "02_problem", overrides: { copy: { headline: "New" } } }
//   POST /api/public/preview { batchId: "editorial_chromatic", only: ["01_hero","02_problem"] }
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  findAsset,
  findBatch,
  toGenerateBody,
  toCarouselBody,
} from "@/lib/archive-resolve";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};
const json = (s: number, b: unknown) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });

const Aspect = z.enum(["4:5", "1:1", "9:16", "16:9", "3:4"]);

const Body = z
  .object({
    archiveId: z.string().min(1).max(80).optional(),
    batchId: z.string().min(1).max(80).optional(),
    only: z.array(z.string().min(1).max(80)).max(20).optional(),
    overrides: z
      .object({
        aspect: Aspect.optional(),
        renderPng: z.boolean().optional(),
        bundleZip: z.boolean().optional(),
        bestOf: z.number().int().min(1).max(4).optional(),
        compose: z
          .object({
            template: z.string().optional(),
            copy: z.record(z.string(), z.any()).optional(),
          })
          .optional(),
      })
      .default({}),
  })
  .refine((v) => v.archiveId || v.batchId, {
    message: "Provide archiveId OR batchId",
    path: ["archiveId"],
  });

function resolve(input: z.infer<typeof Body>) {
  const o = input.overrides;
  if (input.archiveId) {
    const found = findAsset(input.archiveId);
    if (!found) return { status: 404 as const, body: { error: `Unknown archiveId: ${input.archiveId}` } };
    const base = toGenerateBody(found.batch, found.asset);
    if (o.aspect) base.aspect = o.aspect;
    if (o.renderPng !== undefined) base.renderPng = o.renderPng;
    if (o.compose?.template) base.compose.template = o.compose.template;
    if (o.compose?.copy) base.compose.copy = { ...base.compose.copy, ...o.compose.copy };
    return {
      status: 200 as const,
      body: {
        ok: true,
        kind: "generate" as const,
        target: "/api/public/generate",
        method: "POST",
        archiveId: input.archiveId,
        batch: found.batch.id,
        composer: found.asset.composer,
        body: base,
      },
    };
  }
  const batch = findBatch(input.batchId!);
  if (!batch) return { status: 404 as const, body: { error: `Unknown batchId: ${input.batchId}` } };
  const body = toCarouselBody(batch, {
    aspect: o.aspect,
    renderPng: o.renderPng,
    bundleZip: o.bundleZip,
    bestOf: o.bestOf,
    only: input.only,
  });
  return {
    status: 200 as const,
    body: {
      ok: true,
      kind: "carousel" as const,
      target: "/api/public/carousel",
      method: "POST",
      batchId: batch.id,
      slideCount: body.slides.length,
      body,
    },
  };
}

export const Route = createFileRoute("/api/public/preview")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const archiveId = url.searchParams.get("archiveId") ?? undefined;
        const batchId = url.searchParams.get("batchId") ?? undefined;
        const aspect = (url.searchParams.get("aspect") ?? undefined) as any;
        const onlyParam = url.searchParams.get("only");
        const only = onlyParam ? onlyParam.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
        const parsed = Body.safeParse({ archiveId, batchId, only, overrides: aspect ? { aspect } : {} });
        if (!parsed.success) return json(422, { error: "Validation failed", issues: parsed.error.issues });
        const r = resolve(parsed.data);
        return json(r.status, r.body);
      },
      POST: async ({ request }) => {
        let raw: unknown;
        try { raw = await request.json(); } catch { return json(400, { error: "Invalid JSON body" }); }
        const parsed = Body.safeParse(raw);
        if (!parsed.success) return json(422, { error: "Validation failed", issues: parsed.error.issues });
        const r = resolve(parsed.data);
        return json(r.status, r.body);
      },
    },
  },
});

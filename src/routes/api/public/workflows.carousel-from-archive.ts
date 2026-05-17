// POST /api/public/workflows/carousel-from-archive
//
// Single-call workflow: give it ONE archiveId (or batchId) and it generates
// a fully-rendered carousel from that batch. Every slide goes through the
// same composer pipeline (runSlideGeneration) with shared role / style /
// provider / model, so typography, spacing, brand mark, eyebrow rule,
// italic-serif accent, footer URL and overlay rules stay consistent across
// every slide in the set.
//
// Why this exists vs. POST /api/public/carousel directly:
//   - /carousel makes you author every slide spec yourself.
//   - This endpoint resolves the spec for you from the archive batch,
//     then optionally lets you override copy per-slide or globally.
//
// Body:
//   { archiveId | batchId, only?: string[], copyOverrides?: Record<id, partialCopy>,
//     aspect?, renderPng?, bundleZip?, bestOf? }
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  ASPECTS,
  SlideInputSchema,
  runSlideGeneration,
} from "@/lib/generate.core";
import { findAsset, findBatch, toCarouselBody } from "@/lib/archive-resolve";
import { bundleAndUpload } from "@/lib/asset-bundle.server";
import { logGeneration, extractRequestMeta, artifactFromResult } from "@/lib/generation-log.server";
import { createJob, completeJob, failJob } from "@/lib/jobs.server";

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

const Body = z
  .object({
    archiveId: z.string().min(1).max(80).optional(),
    batchId: z.string().min(1).max(80).optional(),
    only: z.array(z.string().min(1).max(80)).max(20).optional(),
    copyOverrides: z.record(z.string(), z.record(z.string(), z.any())).optional(),
    aspect: z.enum(ASPECTS).optional(),
    renderPng: z.boolean().default(true),
    bundleZip: z.boolean().default(true),
    bestOf: z.number().int().min(1).max(4).default(1),
    debug: z.boolean().default(false),
    dryRun: z.boolean().default(false), // when true, return resolved carousel body without generating
  })
  .refine((v) => v.archiveId || v.batchId, {
    message: "Provide archiveId or batchId",
    path: ["archiveId"],
  });

export const Route = createFileRoute("/api/public/workflows/carousel-from-archive")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const meta = extractRequestMeta(request);
        const auth = checkAuth(request);
        if (auth) return auth;
        let raw: unknown;
        try { raw = await request.json(); } catch { return json(400, { error: "Invalid JSON body" }); }
        const parsed = Body.safeParse(raw);
        if (!parsed.success) return json(422, { error: "Validation failed", issues: parsed.error.issues });

        const { archiveId, batchId, only, copyOverrides, aspect, renderPng, bundleZip, bestOf, debug, dryRun } = parsed.data;

        // Resolve the batch — either explicitly, or via the archiveId's owning batch.
        let batch = batchId ? findBatch(batchId) : null;
        if (!batch && archiveId) {
          const f = findAsset(archiveId);
          if (!f) return json(404, { error: `Unknown archiveId: ${archiveId}` });
          batch = f.batch;
        }
        if (!batch) return json(404, { error: `Unknown batchId: ${batchId}` });

        // Build the carousel body (shared top-level settings + per-slide compose).
        const carouselBody = toCarouselBody(batch, { aspect, renderPng, bundleZip, bestOf, only });

        // Apply per-slide copy overrides (keyed by asset id from the batch).
        if (copyOverrides) {
          const wantedIds = only ?? batch.assets.map((a: any) => a.id);
          carouselBody.slides = carouselBody.slides.map((s: any, idx: number) => {
            const assetId = wantedIds[idx];
            const patch = assetId ? copyOverrides[assetId] : undefined;
            if (!patch) return s;
            return { ...s, compose: { ...s.compose, copy: { ...s.compose.copy, ...patch } } };
          });
        }

        if (dryRun) {
          return json(200, {
            ok: true,
            dryRun: true,
            batch: batch.id,
            slideCount: carouselBody.slides.length,
            generate: carouselBody,
          });
        }

        const started = Date.now();
        let jobId: string | null = null;
        try { jobId = await createJob({ kind: "carousel", source: "mavey-api-workflow-carousel", input: { archiveId, batchId: batch.id, only, copyOverrides, carouselBody } }); } catch { /* non-fatal */ }

        const results: Array<any> = [];
        const errors: Array<{ index: number; error: string }> = [];
        const slideArtifacts: Array<any> = [];

        for (let i = 0; i < carouselBody.slides.length; i++) {
          const s = carouselBody.slides[i];
          const slideInput = SlideInputSchema.parse({
            prompt: s.prompt ?? carouselBody.role,
            role: carouselBody.role,
            roleDescription: carouselBody.roleDescription,
            stylePreset: carouselBody.stylePreset,
            marketingStyle: carouselBody.marketingStyle,
            aspect: s.aspect ?? carouselBody.aspect,
            provider: carouselBody.provider,
            model: carouselBody.model,
            renderPng: carouselBody.renderPng,
            bestOf: carouselBody.bestOf,
            debug,
            bundleZip: false,
            compose: s.compose,
          });
          try {
            const out = await runSlideGeneration(slideInput);
            results.push({ index: i, ok: true, ...out });
            slideArtifacts.push({ index: i, ok: true, ...artifactFromResult(out) });
          } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            errors.push({ index: i, error: message });
            results.push({ index: i, ok: false, error: message });
            slideArtifacts.push({ index: i, ok: false, error: message });
          }
        }

        // Bundle successful slides into a single ZIP (one cohesive archive).
        let archive: { url: string; path: string; bucket: string; size: number; fileCount: number } | null = null;
        if (bundleZip) {
          try {
            const slideAssets = results
              .map((r, idx) => {
                if (!r.ok) return null;
                const pad = String(idx + 1).padStart(2, "0");
                return {
                  slug: `slide-${pad}`,
                  pngDataUrl: r.composed?.pngDataUrl ?? null,
                  sourceMediaUrl: r.media ?? null,
                  svg: r.composed?.svg ?? null,
                  manifest: { index: idx, template: r.composed?.template ?? null, copy: r.composed?.copy ?? null },
                };
              })
              .filter((x): x is NonNullable<typeof x> => !!x);
            if (slideAssets.length > 0) {
              archive = await bundleAndUpload(
                slideAssets,
                {
                  generatedAt: new Date().toISOString(),
                  workflow: "carousel-from-archive",
                  batch: batch.id,
                  archiveId: archiveId ?? null,
                  slideCount: carouselBody.slides.length,
                },
                { prefix: "bundles/workflow-carousel", filename: `carousel-${batch.id}.zip` },
              );
            }
          } catch (err) {
            console.error("[workflow-carousel] bundle failed", err);
          }
        }

        const totalMs = Date.now() - started;
        const responsePayload = {
          ok: errors.length === 0,
          jobId,
          workflow: "carousel-from-archive",
          batch: batch.id,
          archiveId: archiveId ?? null,
          slideCount: carouselBody.slides.length,
          successCount: carouselBody.slides.length - errors.length,
          slides: results,
          archive,
          errors: errors.length ? errors : undefined,
          generate: carouselBody,
          timing: { totalMs },
        };

        if (jobId) {
          try {
            if (errors.length === 0) await completeJob(jobId, responsePayload, totalMs);
            else await failJob(jobId, `${errors.length} slide(s) failed`, totalMs);
          } catch { /* non-fatal */ }
        }

        await logGeneration({
          source: "mavey-api-workflow-carousel",
          endpoint: "/api/public/workflows/carousel-from-archive",
          input: { archiveId, batchId: batch.id, only, slideCount: carouselBody.slides.length },
          status: errors.length === 0 ? "ok" : "error",
          statusCode: 200,
          totalMs,
          provider: carouselBody.provider,
          model: carouselBody.model,
          error: errors.length ? `${errors.length} slide(s) failed` : undefined,
          requestPayload: raw,
          artifact: { slideCount: carouselBody.slides.length, successCount: carouselBody.slides.length - errors.length, slides: slideArtifacts, totalMs },
          ...meta,
        });

        return json(200, responsePayload);
      },
    },
  },
});

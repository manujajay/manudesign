// POST /api/public/carousel — generate a multi-slide carousel in one call.
// Shared defaults (prompt/style/marketing/etc.) apply to every slide; each
// slide can override `prompt`, `aspect`, `bestOf`, plus its own template+copy.
// Returns an array of slide results, each shaped like POST /generate.
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  ASPECTS,
  MARKETING_STYLE_IDS,
  STYLE_PRESETS,
  SlideInputSchema,
  runSlideGeneration,
} from "@/lib/generate.core";
import { ComposeSchema } from "@/lib/composers";
import { logGeneration, extractRequestMeta, artifactFromResult } from "@/lib/generation-log.server";
import { bundleAndUpload } from "@/lib/asset-bundle.server";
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

const SlideSpec = z.object({
  // Per-slide overrides. Falls back to the carousel-level shared field.
  prompt: z.string().min(1).max(4000).optional(),
  bgImageUrl: z.string().url().max(2000).optional(),
  referenceImages: z.array(z.string().url().max(2000)).max(6).optional(),
  aspect: z.enum(ASPECTS).optional(),
  bestOf: z.number().int().min(1).max(4).optional(),
  compose: ComposeSchema,
});

const Body = z.object({
  prompt: z.string().min(1).max(4000).optional(),
  referenceImages: z.array(z.string().url().max(2000)).max(6).optional(),
  role: z.string().min(1).max(80).default("Carousel"),
  roleDescription: z.string().min(1).max(240).default("Editorial carousel slide"),
  stylePreset: z.enum(STYLE_PRESETS).default("editorial"),
  marketingStyle: z.enum(MARKETING_STYLE_IDS).default("warm-analog-film"),
  aspect: z.enum(ASPECTS).default("4:5"),
  provider: z.enum(["fal-seedream", "lovable-gemini"]).optional(),
  model: z.string().min(1).max(160).optional(),
  renderPng: z.boolean().default(true),
  bestOf: z.number().int().min(1).max(4).default(1),
  bundleZip: z.boolean().default(true),
  debug: z.boolean().default(false),
  slides: z.array(SlideSpec).min(1).max(10),
});

export const Route = createFileRoute("/api/public/carousel")({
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
            source: "mavey-api-carousel", endpoint: "/api/public/carousel",
            input: {}, status: "error", statusCode: 400, error: "Invalid JSON body", ...meta,
          });
          return json(400, { error: "Invalid JSON body" });
        }
        const parsed = Body.safeParse(body);
        if (!parsed.success) {
          await logGeneration({
            source: "mavey-api-carousel", endpoint: "/api/public/carousel",
            input: {}, status: "error", statusCode: 422,
            error: `Validation failed: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
            requestPayload: body, ...meta,
          });
          return json(422, { error: "Validation failed", issues: parsed.error.issues });
        }

        const cfg = parsed.data;
        const started = Date.now();
        let jobId: string | null = null;
        try { jobId = await createJob({ kind: "carousel", source: "mavey-api-carousel", input: cfg }); } catch { /* non-fatal */ }
        const results: Array<unknown> = [];
        const errors: Array<{ index: number; error: string }> = [];
        const slideArtifacts: Array<unknown> = [];

        for (let i = 0; i < cfg.slides.length; i++) {
          const s = cfg.slides[i];
          const slideInput = SlideInputSchema.parse({
            prompt: s.prompt ?? cfg.prompt,
            bgImageUrl: s.bgImageUrl,
            referenceImages: s.referenceImages ?? cfg.referenceImages,
            role: cfg.role,
            roleDescription: cfg.roleDescription,
            stylePreset: cfg.stylePreset,
            marketingStyle: cfg.marketingStyle,
            aspect: s.aspect ?? cfg.aspect,
            provider: cfg.provider,
            model: cfg.model,
            renderPng: cfg.renderPng,
            bestOf: s.bestOf ?? cfg.bestOf,
            debug: cfg.debug,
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

        // Build one combined ZIP across all successful slides.
        let archive: { url: string; path: string; bucket: string; size: number; fileCount: number } | null = null;
        if (cfg.bundleZip) {
          try {
            const slideAssets = results
              .map((r, idx) => {
                const rec = r as { ok: boolean; composed?: { pngDataUrl?: string | null; svg?: string | null; template?: string; copy?: unknown }; media?: string };
                if (!rec.ok) return null;
                const pad = String(idx + 1).padStart(2, "0");
                return {
                  slug: `slide-${pad}`,
                  pngDataUrl: rec.composed?.pngDataUrl ?? null,
                  sourceMediaUrl: rec.media ?? null,
                  svg: rec.composed?.svg ?? null,
                  manifest: {
                    index: idx,
                    template: rec.composed?.template ?? null,
                    copy: rec.composed?.copy ?? null,
                  },
                };
              })
              .filter((x): x is NonNullable<typeof x> => !!x);
            if (slideAssets.length > 0) {
              archive = await bundleAndUpload(
                slideAssets,
                {
                  generatedAt: new Date().toISOString(),
                  slideCount: cfg.slides.length,
                  marketingStyle: cfg.marketingStyle,
                  stylePreset: cfg.stylePreset,
                  aspect: cfg.aspect,
                  role: cfg.role,
                },
                { prefix: "bundles/carousel", filename: `carousel-${cfg.marketingStyle}.zip` },
              );
            }
          } catch (err) {
            // Non-fatal — slides are still returned individually.
            console.error("[carousel] bundle failed", err);
          }
        }

        const totalMs = Date.now() - started;
        const statusCode = 200;
        await logGeneration({
          source: "mavey-api-carousel", endpoint: "/api/public/carousel",
          input: { slideCount: cfg.slides.length, marketingStyle: cfg.marketingStyle, aspect: cfg.aspect, bestOf: cfg.bestOf },
          status: errors.length === 0 ? "ok" : "error",
          statusCode,
          totalMs,
          provider: cfg.provider ?? "auto",
          model: cfg.model ?? "auto",
          error: errors.length ? `${errors.length} slide(s) failed` : undefined,
          requestPayload: body,
          artifact: {
            slideCount: cfg.slides.length,
            successCount: cfg.slides.length - errors.length,
            slides: slideArtifacts,
            totalMs,
          },
          ...meta,
        });

        const responsePayload = {
          ok: errors.length === 0,
          jobId,
          slideCount: cfg.slides.length,
          successCount: cfg.slides.length - errors.length,
          slides: results,
          archive,
          errors: errors.length ? errors : undefined,
          timing: { totalMs },
        };
        if (jobId) {
          try {
            if (errors.length === 0) await completeJob(jobId, responsePayload, totalMs);
            else await failJob(jobId, `${errors.length} slide(s) failed`, totalMs);
          } catch { /* non-fatal */ }
        }
        return json(statusCode, responsePayload);
      },
    },
  },
});

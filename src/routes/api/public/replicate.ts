// POST /api/public/replicate — pull an archive item's exact settings,
// optionally merge overrides (copy edits, swap composer, swap bgImageUrl,
// change aspect/style), and either return the resolved generate-body
// (`run:false`) or execute the generation and return the full result.
//
// Agents can use this as a one-call "give me this archive asset, but with
// my headline" — no need to GET /archive then POST /generate separately.
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import assets from "@/data/assets.json";
import { SlideInputSchema, runSlideGeneration } from "@/lib/generate.core";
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

// Accent = the word(s) inside the headline that should render in italic serif.
// Matches the archive aesthetic — short, single concept (often 1–2 words), not
// a whole clause. Used as a default; callers can override via compose.copy.accent.
const ACCENTS: Record<string, string> = {
  "01_hero": "AI",
  "02_problem": "talking",
  "03_stat": "10K+",
  "04_modules": "your stack",
  "05_cta": "discovery",
  "06_trusted": "ambitious",
  "07_quote": "shipping",
  "08_story_hero": "weeks",
  "09_story_course": "Build",
  "10_linkedin": "weeks",
};

function aspectOf(a: any): "4:5" | "1:1" | "9:16" | "16:9" | "3:4" {
  if (a.width === 1080 && a.height === 1350) return "4:5";
  if (a.width === a.height) return "1:1";
  if (a.width === 1080 && a.height === 1920) return "9:16";
  if (a.width > a.height) return "16:9";
  return "4:5";
}

function baseBodyFor(id: string): any | null {
  for (const b of (assets as any).batches) {
    const a = b.assets.find((x: any) => x.id === id);
    if (!a) continue;
    return {
      prompt: a.prompt ?? a.copy?.headline,
      role: a.title?.split("—")[0]?.trim() ?? "Asset",
      roleDescription: a.title ?? "Marketing asset",
      stylePreset: "editorial",
      marketingStyle:
        b.id === "editorial_chromatic" ? "editorial-chromatic"
        : b.id === "brutalist_mono" ? "apple-minimal"
        : b.id === "vapor_chrome" ? "editorial-chromatic"
        : "warm-analog-film",
      aspect: aspectOf(a),
      provider: "fal-seedream",
      // Only honor batch.model when it looks like a real FAL slug (contains "/"
      // and no whitespace). Some batches store a human-readable label
      // (e.g. "google/imagen + bytedance seedream …") which caused FAL 404s.
      model:
        typeof b.model === "string" && b.model.includes("/") && !/\s/.test(b.model)
          ? b.model
          : "fal-ai/bytedance/seedream/v4/text-to-image",
      mediaType: "image",
      renderPng: true,
      compose: {
        template: a.composer,
        copy: {
          brandLead: "the/",
          brandLabel: "AI INTERNSHIP",
          eyebrow: a.copy?.eyebrow,
          headline: a.copy?.headline,
          // Archive ids may be prefixed by batch (e.g. "warm_analog_01_hero_light").
          // Match by canonical suffix to pick the right italic-serif accent word.
          accent: ACCENTS[id] ?? ACCENTS[Object.keys(ACCENTS).find((k) => id.includes(k)) ?? ""],
          sub: a.copy?.sub,
          footerUrl: "theaiinternship.com",
          ctaLabel: a.composer === "cta_light" ? "Book a call" : undefined,
        },
      },
    };
  }
  return null;
}

// Overrides accept partial copy + top-level fields you might want to tweak.
const Body = z.object({
  id: z.string().min(1).max(40),
  run: z.boolean().default(true),
  overrides: z.object({
    prompt: z.string().min(1).max(500).optional(),
    bgImageUrl: z.string().url().max(2000).optional(),
    stylePreset: z.string().optional(),
    marketingStyle: z.string().optional(),
    aspect: z.enum(["4:5", "1:1", "9:16", "16:9", "3:4"]).optional(),
    provider: z.enum(["fal-seedream", "lovable-gemini"]).optional(),
    model: z.string().optional(),
    renderPng: z.boolean().optional(),
    // Set true to skip the compose/text-overlay layer entirely and return the
    // raw generated image. Useful when the brand accents (e.g. periwinkle in
    // the editorial set) clash with the requested aesthetic.
    noCompose: z.boolean().optional(),
    compose: z.object({
      template: z.string().optional(),
      copy: z.record(z.string(), z.any()).optional(),
    }).optional(),
  }).default({}),
});

export const Route = createFileRoute("/api/public/replicate")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const auth = checkAuth(request);
        if (auth) return auth;
        let raw: unknown;
        try { raw = await request.json(); } catch { return json(400, { error: "Invalid JSON body" }); }
        const parsed = Body.safeParse(raw);
        if (!parsed.success) return json(422, { error: "Validation failed", issues: parsed.error.issues });

        const base = baseBodyFor(parsed.data.id);
        if (!base) return json(404, { error: `Unknown archive id: ${parsed.data.id}` });

        // Merge: deep-merge compose.copy, shallow-merge everything else.
        const o = parsed.data.overrides;
        const { noCompose, ...rest } = o;
        const merged: any = { ...base, ...rest };
        if (noCompose) {
          delete merged.compose;
        } else if (o.compose) {
          merged.compose = {
            template: o.compose.template ?? base.compose.template,
            copy: { ...base.compose.copy, ...(o.compose.copy ?? {}) },
          };
        } else {
          merged.compose = base.compose;
        }
        // If bgImageUrl provided, prompt becomes optional (recompose mode).
        if (o.bgImageUrl) delete merged.prompt;

        if (!parsed.data.run) {
          return json(200, { ok: true, id: parsed.data.id, generate: merged });
        }

        const valid = SlideInputSchema.safeParse(merged);
        if (!valid.success)
          return json(422, { error: "Merged body invalid", issues: valid.error.issues, merged });
        const meta = extractRequestMeta(request);
        let jobId: string | null = null;
        try { jobId = await createJob({ kind: "replicate", source: "mavey-api-replicate", input: { id: parsed.data.id, overrides: parsed.data.overrides, merged } }); } catch { /* non-fatal */ }
        const repStart = Date.now();
        try {
          const result = await runSlideGeneration(valid.data);
          if (jobId) { try { await completeJob(jobId, { id: parsed.data.id, generate: merged, ...result }, Date.now() - repStart); } catch { /* non-fatal */ } }
          await logGeneration({
            source: "mavey-api-replicate", endpoint: "/api/public/replicate",
            input: valid.data,
            status: "ok", statusCode: 200,
            totalMs: result.timing.totalMs,
            mediaUrl: result.media,
            provider: result.settings.provider,
            model: result.settings.model,
            requestPayload: { id: parsed.data.id, overrides: parsed.data.overrides, merged },
            artifact: artifactFromResult(result),
            ...meta,
          });
          return json(200, { ok: true, jobId, id: parsed.data.id, generate: merged, ...result });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Replicate failed";
          if (jobId) { try { await failJob(jobId, message, Date.now() - repStart); } catch { /* non-fatal */ } }
          await logGeneration({
            source: "mavey-api-replicate", endpoint: "/api/public/replicate",
            input: valid.data,
            status: "error", statusCode: 500,
            error: message,
            requestPayload: { id: parsed.data.id, overrides: parsed.data.overrides, merged },
            ...meta,
          });
          return json(500, { ok: false, jobId, error: message });
        }
      },
    },
  },
});

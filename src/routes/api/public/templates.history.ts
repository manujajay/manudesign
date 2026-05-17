// GET /api/public/templates/history
//
// Versioning / provenance view for compose templates. For every template in
// COMPOSE_TEMPLATES, lists every archive asset that historically rendered with
// it — the exact prompt, copy, model, provider, canvas size, and a ready-to-
// POST `generate` body. Lets you see which archive settings mapped to each
// template and reproduce them later without guessing.
//
// Query params:
//   ?template=hero_light   → only that template's history
//   ?id=warm_analog_02_problem_dark → a single archive item with its template
import { createFileRoute } from "@tanstack/react-router";
import assets from "@/data/assets.json";
import {
  COMPOSE_TEMPLATES,
  COMPOSE_TEMPLATE_DESCRIPTIONS,
} from "@/lib/composers";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function pickAccent(id: string): string | undefined {
  const map: Record<string, string> = {
    "01_hero": "with AI",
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
  return map[id];
}

function aspectFor(w: number, h: number): string {
  if (w === 1080 && h === 1350) return "4:5";
  if (w === h) return "1:1";
  if (w === 1080 && h === 1920) return "9:16";
  if (w > h) return "16:9";
  return "4:5";
}

function toGenerateBody(batch: any, a: any) {
  return {
    prompt: a.prompt ?? a.copy?.headline,
    role: a.title?.split("—")[0]?.trim() ?? "Asset",
    roleDescription: a.title ?? "Marketing asset",
    stylePreset: "editorial",
    marketingStyle:
      batch.id === "editorial_chromatic" ? "editorial-chromatic" : "warm-analog-film",
    aspect: aspectFor(a.width, a.height),
    provider: "fal-seedream",
    model: batch.model ?? "fal-ai/bytedance/seedream/v4/text-to-image",
    mediaType: "image",
    renderPng: true,
    bundleZip: true,
    compose: {
      template: a.composer,
      copy: {
        brandLead: "the/",
        brandLabel: "AI INTERNSHIP",
        eyebrow: a.copy?.eyebrow,
        headline: a.copy?.headline,
        accent: pickAccent(a.id),
        sub: a.copy?.sub,
        footerUrl: "theaiinternship.com",
        ctaLabel: a.composer === "cta_light" ? "Book a discovery call" : undefined,
      },
    },
  };
}

type Version = {
  archiveId: string;
  title: string;
  batch: string;
  batchName: string;
  recordedAt: string;
  format: string;
  width: number;
  height: number;
  aspect: string;
  composer: string;
  provider: string;
  model: string;
  prompt: string | null;
  copy: any;
  image: string;
  replicate: {
    method: "POST";
    url: string;
    body: ReturnType<typeof toGenerateBody>;
  };
};

// Hand-stamped "first shipped" date for the archive batches. Acts as the v1
// timestamp for everything we have on disk. New API generations should be
// timestamped from generation_jobs when persisted.
const ARCHIVE_RECORDED_AT = "2026-05-15T00:00:00Z";

function buildHistory(): Version[] {
  const out: Version[] = [];
  for (const batch of (assets as any).batches) {
    for (const a of batch.assets) {
      out.push({
        archiveId: a.id,
        title: a.title,
        batch: batch.id,
        batchName: batch.name,
        recordedAt: ARCHIVE_RECORDED_AT,
        format: a.format,
        width: a.width,
        height: a.height,
        aspect: aspectFor(a.width, a.height),
        composer: a.composer,
        provider: batch.provider,
        model: batch.model,
        prompt: a.prompt,
        copy: a.copy,
        image: a.image,
        replicate: {
          method: "POST",
          url: "/api/public/generate",
          body: toGenerateBody(batch, a),
        },
      });
    }
  }
  return out;
}

export const Route = createFileRoute("/api/public/templates/history")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const filterTemplate = url.searchParams.get("template");
        const filterId = url.searchParams.get("id");

        const all = buildHistory();

        if (filterId) {
          const v = all.find((x) => x.archiveId === filterId);
          if (!v) {
            return new Response(JSON.stringify({ ok: false, error: `Unknown id: ${filterId}` }), {
              status: 404,
              headers: { "Content-Type": "application/json", ...CORS },
            });
          }
          return new Response(
            JSON.stringify({
              ok: true,
              version: v,
              tip: `POST ${v.replicate.url} with the body below to reproduce this version exactly.`,
            }),
            { status: 200, headers: { "Content-Type": "application/json", ...CORS } },
          );
        }

        const templates = COMPOSE_TEMPLATES.map((t) => {
          const versions = all.filter((x) => x.composer === t);
          return {
            template: t,
            description: COMPOSE_TEMPLATE_DESCRIPTIONS[t],
            versionCount: versions.length,
            versions: filterTemplate && filterTemplate !== t ? [] : versions,
          };
        }).filter((g) => !filterTemplate || g.template === filterTemplate);

        return new Response(
          JSON.stringify({
            ok: true,
            generatedAt: new Date().toISOString(),
            templateCount: templates.length,
            totalVersions: templates.reduce((n, g) => n + g.versionCount, 0),
            tips: [
              "Each version's `replicate.body` is a ready-to-POST payload for /api/public/generate.",
              "Use ?template=<id> to focus a single template's history.",
              "Use ?id=<archiveId> to fetch one specific version.",
              "Pair with GET /api/public/templates for the live schema of each composer.",
            ],
            templates,
          }),
          { status: 200, headers: { "Content-Type": "application/json", ...CORS } },
        );
      },
    },
  },
});

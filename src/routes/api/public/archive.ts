// Public endpoint: returns the canonical archive — every reference asset
// with the exact prompt + compose copy used in the original archive. Lets
// API consumers replicate the archive 1:1, or fetch one item to seed a
// generate call (POST /api/public/generate with the same body).
import { createFileRoute } from "@tanstack/react-router";
import assets from "@/data/assets.json";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function pickAccent(id: string): string | undefined {
  // Hand-curated italic-serif accent words for each archive item.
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

function toGenerateBody(batch: any, a: any) {
  const aspect =
    a.width === 1080 && a.height === 1350 ? "4:5" :
    a.width === a.height ? "1:1" :
    a.width === 1080 && a.height === 1920 ? "9:16" :
    a.width > a.height ? "16:9" : "4:5";
  return {
    prompt: a.prompt ?? a.copy?.headline,
    role: a.title?.split("—")[0]?.trim() ?? "Asset",
    roleDescription: a.title ?? "Marketing asset",
    stylePreset: "editorial",
    marketingStyle: batch.id === "editorial_chromatic" ? "editorial-chromatic" : "warm-analog-film",
    aspect,
    provider: "fal-seedream",
    model: batch.model ?? "fal-ai/bytedance/seedream/v4/text-to-image",
    mediaType: "image",
    renderPng: true,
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
        ctaLabel: a.composer === "cta_light" ? "Book a call" : undefined,
      },
    },
  };
}

export const Route = createFileRoute("/api/public/archive")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const id = url.searchParams.get("id");
        const items = assets.batches.flatMap((b: any) =>
          b.assets.map((a: any) => ({
            id: a.id,
            title: a.title,
            batch: b.id,
            composer: a.composer,
            width: a.width,
            height: a.height,
            prompt: a.prompt,
            copy: a.copy,
            generate: toGenerateBody(b, a),
          })),
        );
        if (id) {
          const item = items.find((i: any) => i.id === id);
          if (!item) {
            return new Response(JSON.stringify({ error: `Unknown id: ${id}` }), {
              status: 404,
              headers: { "Content-Type": "application/json", ...CORS },
            });
          }
          return new Response(JSON.stringify({ ok: true, item }), {
            status: 200,
            headers: { "Content-Type": "application/json", ...CORS },
          });
        }
        return new Response(JSON.stringify({ ok: true, count: items.length, items }), {
          status: 200,
          headers: { "Content-Type": "application/json", ...CORS },
        });
      },
    },
  },
});

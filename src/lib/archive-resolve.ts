// Shared archive resolver: maps an archive asset id (or batch id) to a
// ready-to-POST generate body, and a batch id to a full carousel body.
// Used by /api/public/archive, /replicate, /preview, and the
// workflows/carousel-from-archive endpoint so the resolution rules
// (composer ↔ accent ↔ aspect ↔ provider) stay in one place.
import assetsJson from "@/data/assets.json";

const assets = assetsJson as any;

const ACCENTS: Record<string, string> = {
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

function pickAccent(id: string): string | undefined {
  if (ACCENTS[id]) return ACCENTS[id];
  const key = Object.keys(ACCENTS).find((k) => id.includes(k));
  return key ? ACCENTS[key] : undefined;
}

export function aspectOf(a: { width: number; height: number }): "4:5" | "1:1" | "9:16" | "16:9" | "3:4" {
  if (a.width === 1080 && a.height === 1350) return "4:5";
  if (a.width === a.height) return "1:1";
  if (a.width === 1080 && a.height === 1920) return "9:16";
  if (a.width > a.height) return "16:9";
  return "4:5";
}

function marketingStyleFor(batchId: string): string {
  if (batchId === "editorial_chromatic") return "editorial-chromatic";
  if (batchId === "brutalist_mono") return "apple-minimal";
  if (batchId === "vapor_chrome") return "editorial-chromatic";
  return "warm-analog-film";
}

function safeModel(batchModel: unknown): string {
  return typeof batchModel === "string" && batchModel.includes("/") && !/\s/.test(batchModel)
    ? batchModel
    : "fal-ai/bytedance/seedream/v4/text-to-image";
}

export type ResolvedAsset = {
  id: string;
  title: string;
  batch: string;
  composer: string;
  width: number;
  height: number;
  prompt: string | undefined;
  copy: any;
};

export function findAsset(id: string): { batch: any; asset: any } | null {
  for (const b of assets.batches) {
    const a = b.assets.find((x: any) => x.id === id);
    if (a) return { batch: b, asset: a };
  }
  return null;
}

export function findBatch(batchId: string): any | null {
  return assets.batches.find((b: any) => b.id === batchId) ?? null;
}

export function toGenerateBody(batch: any, a: any): any {
  return {
    prompt: a.prompt ?? a.copy?.headline,
    role: a.title?.split("—")[0]?.trim() ?? "Asset",
    roleDescription: a.title ?? "Marketing asset",
    stylePreset: "editorial",
    marketingStyle: marketingStyleFor(batch.id),
    aspect: aspectOf(a),
    provider: "fal-seedream",
    model: safeModel(batch.model),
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

// Build a /api/public/carousel body that renders the entire batch as one
// cohesive carousel. Shared fields (marketingStyle, stylePreset, provider,
// model, role) live at the top level so typography/spacing/overlay rules
// are identical across every slide. Per-slide diffs (composer, copy,
// aspect, subject prompt) live in `slides[]`.
export function toCarouselBody(
  batch: any,
  opts: {
    aspect?: "4:5" | "1:1" | "9:16" | "16:9" | "3:4";
    renderPng?: boolean;
    bundleZip?: boolean;
    bestOf?: number;
    only?: string[]; // optional subset of asset ids to include, in order
  } = {},
): any {
  const wanted: any[] = opts.only?.length
    ? (opts.only
        .map((id) => batch.assets.find((x: any) => x.id === id))
        .filter(Boolean) as any[])
    : batch.assets;

  const slides = wanted.map((a: any) => {
    const full = toGenerateBody(batch, a);
    return {
      prompt: full.prompt,
      aspect: aspectOf(a),
      compose: full.compose,
    };
  });

  return {
    role: batch.id,
    roleDescription: `${batch.id} archive carousel`,
    stylePreset: "editorial",
    marketingStyle: marketingStyleFor(batch.id),
    provider: "fal-seedream",
    model: safeModel(batch.model),
    aspect: opts.aspect ?? "4:5",
    renderPng: opts.renderPng ?? true,
    bundleZip: opts.bundleZip ?? true,
    bestOf: opts.bestOf ?? 1,
    slides,
  };
}

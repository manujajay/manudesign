import { z } from "zod";
import { STYLE_MAP, type MarketingStyleId } from "./marketing-styles";
import { ASPECT_DIM, ComposeSchema, composeFromImageUrl, type ComposeInput } from "./composers";
export { COMPOSE_TEMPLATES, COMPOSE_TEMPLATE_DESCRIPTIONS } from "./composers";

export const ASPECTS = ["4:5", "1:1", "16:9", "9:16", "3:4"] as const;
export const STYLE_PRESETS = ["editorial", "brutalist", "vapor", "analog", "neon", "studio"] as const;
export const MARKETING_STYLE_IDS = [
  "none",
  "editorial-chromatic",
  "warm-analog-film",
  "mobile-editing-club",
  "jordi-colin-samir",
  "tiktok-native",
  "hormozi-yellow",
  "gary-vee-hustle",
  "bartlett-editorial",
  "apple-minimal",
  "nike-bold",
  "liquid-death",
  "mrbeast-thumbnail",
  "linear-vercel-saas",
  "aesop-jacquemus",
] as const;

export const OVERLAY_POSITIONS = [
  "top-left", "top-center", "top-right",
  "middle-left", "middle-center", "middle-right",
  "bottom-left", "bottom-center", "bottom-right",
] as const;

export const OverlaySchema = z.object({
  enabled: z.boolean().default(false),
  text: z.string().max(400).default(""),
  fontFamily: z.string().max(80).default("Inter"),
  weight: z.union([z.literal(400), z.literal(600), z.literal(800), z.literal(900)]).default(800),
  italic: z.boolean().default(false),
  sizePct: z.number().min(1).max(40).default(7),
  color: z.string().max(32).default("#ffffff"),
  bgColor: z.string().max(32).default("transparent"),
  position: z.enum(OVERLAY_POSITIONS).default("bottom-left"),
  paddingPct: z.number().min(0).max(20).default(4),
  letterSpacing: z.number().min(-0.2).max(0.5).default(-0.02),
  uppercase: z.boolean().default(false),
  align: z.enum(["left", "center", "right"]).default("left"),
  maxWidthPct: z.number().min(10).max(100).default(70),
});

export const SlideInputSchema = z.object({
  // When `bgImageUrl` is provided, the AI image step is skipped entirely and
  // the composer renders text/branding directly over that existing image.
  // Use this to re-text a previously generated asset without re-spending on
  // the model — pass the same compose.copy with edited text.
  bgImageUrl: z.string().url().max(2000).optional(),
  prompt: z.string().min(1).max(4000).optional(),
  // Reference images attached to the prompt (multimodal). Up to 6 URLs.
  // - Gemini: sent as additional `image_url` parts in the user message.
  // - fal Seedream: when present, switches to seedream/v4/edit (image-to-image)
  //   and passes `image_urls`. Useful when the agent (Hermes/WhatsApp) forwards
  //   a user-supplied photo together with the prompt.
  referenceImages: z.array(z.string().url().max(2000)).max(6).optional(),
  role: z.string().min(1).max(80).default("Hero"),
  roleDescription: z.string().min(1).max(240).default("Primary marketing asset"),
  stylePreset: z.enum(STYLE_PRESETS).default("editorial"),
  marketingStyle: z.enum(MARKETING_STYLE_IDS).default("none"),
  aspect: z.enum(ASPECTS).default("4:5"),
  // When omitted, archive-grade defaults are auto-selected per marketingStyle
  // (e.g. editorial-chromatic / warm-analog-film → fal Seedream v4).
  provider: z.enum(["fal-seedream", "lovable-gemini", "replicate"]).optional(),
  model: z.string().min(1).max(160).optional(),
  // Optional override of the text-to-video model (fal). Defaults to Kling v2.5 Turbo Pro.
  videoModel: z.string().min(1).max(200).optional(),
  mediaType: z.enum(["image", "video"]).default("image"),
  overlay: OverlaySchema.optional(),
  compose: ComposeSchema.optional(),
  // When true (default), and `compose` is omitted, the server auto-builds a
  // sensible default compose block from the role/roleDescription/prompt and
  // the resolved aspect so the response ALWAYS includes a text-rendered
  // slide (matching the archive look). Set to false to get a bare image.
  autoCompose: z.boolean().default(true),
  // Forces a theme on the auto-composed slide. "auto" picks dark for
  // warm-analog-film / "dark"/"problem"/"night" roles, light otherwise.
  autoComposeTheme: z.enum(["auto", "light", "dark"]).default("auto"),
  // Render the composed slide to PNG server-side and return it as a base64
  // data URL on `composed.pngDataUrl`. SVG is always included regardless.
  // Defaults to true so Hermes / WhatsApp callers get a ready-to-send PNG.
  renderPng: z.boolean().default(true),
  // When true, the response includes a `debug` object with the resolved
  // provider/model, the composed prompt, the per-template typography hint,
  // and (when compose is present) the full QA analysis for the request.
  debug: z.boolean().default(false),
  // Generate N image variants in parallel and auto-pick the best one based on
  // composition QA (fewest errors → fewest warnings → headline fit). All
  // variants are returned on `variants` so the caller can override.
  bestOf: z.number().int().min(1).max(4).default(1),
}).refine((d) => d.bgImageUrl || d.prompt, {
  message: "Either prompt or bgImageUrl is required",
  path: ["prompt"],
});

export type SlideInput = z.infer<typeof SlideInputSchema>;

const STYLE_CLAUSES: Record<(typeof STYLE_PRESETS)[number], string> = {
  editorial:
    "Editorial magazine art-direction, cinematic light, shallow depth of field, rich filmic color, generous negative space.",
  brutalist:
    "High-contrast brutalist black and white, hard shadows, oversized geometric blocking, raw textures.",
  vapor:
    "Iridescent vapor chrome aesthetic, y2k holographic gradients, glassmorphism, pastel cyan and lavender.",
  analog:
    "Warm analog film aesthetic, Kodak Portra 400 color science, soft grain, dusk light.",
  neon: "Neon noir, deep cobalt night, hot magenta and acid green rim lighting, wet reflections.",
  studio:
    "Clean studio photography, soft seamless paper backdrop, controlled key light, premium clarity.",
};

// Mirrors the archive build (src/data/assets.json). Appended to every prompt
// when the caller selects an archive-grade marketing style so we reproduce
// the same "no text, no logos, museum-quality" guardrails Seedream was tuned
// against during the archive shoot.
const ARCHIVE_BASE_PROMPT =
  "Editorial fine-art photograph for a premium AI education brand. Award-winning, cinematic, museum-quality, magazine cover energy. Crisp medium-format detail, subtle natural grain. Absolutely no text, no letters, no numbers, no signs, no logos, no posters, no watermarks, no captions, no UI, no overlay panels, no white card, no rectangular text box, no light scrim, no frame, no border, no banner, no plaque anywhere in the image. The negative space must be organic — coming from light, wall, sky or background — never a graphic overlay.";

// Per-composer typography-space hint. This is what makes the archive shots
// actually leave room for the headline — without it, models fill the canvas
// and the overlaid text sits on top of the subject's face.
export const TEMPLATE_COMPOSITION_HINT: Record<string, string> = {
  hero_light:
    "Compose so the upper-left third of the frame is naturally quiet — soft wall, sky, or out-of-focus backdrop — with the subject offset to the lower-right. The quiet area must be part of the scene itself, never a painted card, panel, or rectangle.",
  problem_dark:
    "Compose so the upper third of the frame fades into deep natural shadow, with the subject low and recessed. The dark area must come from real lighting falloff, never from a drawn black box or overlay.",
  modules_grid:
    "Compose so the top half of the frame is naturally calm — sky, wall, or soft gradient from the scene — with the compositional weight resting at the bottom. No drawn panels or scrims.",
  cta_light:
    "Compose so the left side of the frame is a soft natural backdrop (wall, paper, gradient light) with the subject framed on the right. The left side must be organic scene, not a card or rectangle.",
  story_dark:
    "Vertical 9:16. Compose so the top and bottom of the frame fade into natural deep shadow for typography. No drawn cards or letterbox bars.",
  story_light:
    "Vertical 9:16. Compose so there is generous clean wall, sky or paper above the figure, all part of the real scene. No drawn cards.",
};

// When these marketing styles are selected, replicate the archive build:
// default provider → fal Seedream v4, append the archive base prompt,
// add the per-template typography-space hint.
const ARCHIVE_REPLICATION_STYLES = new Set([
  "editorial-chromatic",
  "warm-analog-film",
]);

const ARCHIVE_DEFAULT_MODEL = "fal-ai/bytedance/seedream/v4/text-to-image";
const GEMINI_DEFAULT_MODEL = "google/gemini-2.5-flash-image";

function resolveProviderAndModel(data: SlideInput): { provider: "fal-seedream" | "lovable-gemini" | "replicate"; model: string } {
  const wantsArchive = ARCHIVE_REPLICATION_STYLES.has(data.marketingStyle);
  const provider = data.provider ?? (wantsArchive ? "fal-seedream" : "lovable-gemini");
  const model =
    data.model ??
    (provider === "fal-seedream" ? ARCHIVE_DEFAULT_MODEL : GEMINI_DEFAULT_MODEL);
  return { provider, model };
}

// Auto-compose: when the caller doesn't pass a `compose` block, build one
// from role/roleDescription/prompt + aspect so every response includes a
// text-rendered slide by default. Hermes/WhatsApp callers no longer need to
// know about composers to get the archive look.
//
// AutoComposeTrace is the structured "why" behind every decision — surfaced
// on `composed.autoComposeTrace` and rendered in the Compose Editor's Debug
// panel so it's instantly visible why a template / theme / headline was
// chosen vs. the archive defaults.
export type AutoComposeTrace = {
  template: {
    value: import("./composers").ComposeTemplate;
    rule: string; // human-readable rule that fired
    inputs: { aspect: string; marketingStyle: string; role: string; themeMode: string };
  };
  theme: {
    value: "light" | "dark";
    rule: string;
    mode: "auto" | "light" | "dark";
    darkSignals: string[]; // which signals voted "dark"
  };
  headline: { value: string; source: "roleDescription" | "prompt" | "role" | "fallback"; truncated: boolean };
  eyebrow: { value: string | undefined; source: "role-uppercased" | "omitted-hero" | "omitted-empty" };
  brand: { brandLead: string; brandLabel: string; source: "default" };
  footerUrl: { value: string; source: "default" };
};

function inferDefaultTemplate(
  aspect: (typeof ASPECTS)[number],
  marketingStyle: string,
  role: string,
  theme: "auto" | "light" | "dark",
): { template: import("./composers").ComposeTemplate; rule: string; darkSignals: string[]; isDark: boolean } {
  const darkSignals: string[] = [];
  if (theme === "dark") darkSignals.push("autoComposeTheme=dark (forced)");
  if (theme === "auto" && marketingStyle === "warm-analog-film")
    darkSignals.push("marketingStyle=warm-analog-film");
  if (theme === "auto" && /dark|problem|night|noir/i.test(role))
    darkSignals.push(`role matches /dark|problem|night|noir/i ("${role}")`);
  const dark = darkSignals.length > 0 && theme !== "light";

  if (aspect === "9:16") {
    const template = dark ? "story_dark" : "story_light";
    return { template, rule: `aspect=9:16 → ${template} (theme=${dark ? "dark" : "light"})`, darkSignals, isDark: dark };
  }
  if (aspect === "16:9")
    return { template: "linkedin_wide", rule: "aspect=16:9 → linkedin_wide (theme-agnostic)", darkSignals, isDark: dark };
  if (aspect === "1:1") {
    if (/quote|testim/i.test(role))
      return { template: "quote_card", rule: `aspect=1:1 + role matches /quote|testim/i ("${role}") → quote_card`, darkSignals, isDark: dark };
    return { template: "hero_light", rule: "aspect=1:1 (non-quote role) → hero_light", darkSignals, isDark: dark };
  }
  const template = dark ? "problem_dark" : "hero_light";
  return {
    template,
    rule: `aspect=${aspect} (default branch) → ${template} (theme=${dark ? "dark" : "light"})`,
    darkSignals,
    isDark: dark,
  };
}

function buildDefaultCompose(
  data: SlideInput,
  resolvedAspect: (typeof ASPECTS)[number],
): { compose: import("./composers").ComposeInput; trace: AutoComposeTrace } {
  const t = inferDefaultTemplate(
    resolvedAspect,
    data.marketingStyle,
    data.role,
    data.autoComposeTheme,
  );

  const headSrc: AutoComposeTrace["headline"]["source"] = data.roleDescription
    ? "roleDescription"
    : data.prompt
      ? "prompt"
      : data.role
        ? "role"
        : "fallback";
  const rawHead = (data.roleDescription || data.prompt || data.role || "Built with AI").trim();
  const headline = rawHead.slice(0, 200);

  const eyeSrc: AutoComposeTrace["eyebrow"]["source"] = !data.role
    ? "omitted-empty"
    : data.role.toLowerCase() === "hero"
      ? "omitted-hero"
      : "role-uppercased";
  const eyebrow = eyeSrc === "role-uppercased" ? data.role.toUpperCase().slice(0, 60) : undefined;

  const compose: import("./composers").ComposeInput = {
    template: t.template,
    copy: {
      brandLead: "the/",
      brandLabel: "AI INTERNSHIP",
      headline,
      eyebrow,
      footerUrl: "theaiinternship.com",
    },
  };

  const trace: AutoComposeTrace = {
    template: {
      value: t.template,
      rule: t.rule,
      inputs: {
        aspect: resolvedAspect,
        marketingStyle: data.marketingStyle,
        role: data.role,
        themeMode: data.autoComposeTheme,
      },
    },
    theme: {
      value: t.isDark ? "dark" : "light",
      mode: data.autoComposeTheme,
      darkSignals: t.darkSignals,
      rule:
        data.autoComposeTheme === "auto"
          ? t.darkSignals.length
            ? `auto → dark (signals: ${t.darkSignals.join("; ")})`
            : "auto → light (no dark signals matched)"
          : `forced via autoComposeTheme=${data.autoComposeTheme}`,
    },
    headline: { value: headline, source: headSrc, truncated: rawHead.length > 200 },
    eyebrow: { value: eyebrow, source: eyeSrc },
    brand: { brandLead: "the/", brandLabel: "AI INTERNSHIP", source: "default" },
    footerUrl: { value: "theaiinternship.com", source: "default" },
  };

  return { compose, trace };
}

const FAL_IMAGE_SIZE: Record<(typeof ASPECTS)[number], string> = {
  "1:1": "square_hd",
  "4:5": "portrait_4_3",
  "3:4": "portrait_4_3",
  "16:9": "landscape_16_9",
  "9:16": "portrait_16_9",
};

async function generateFalImage(
  prompt: string,
  aspect: (typeof ASPECTS)[number],
  model: string,
  negativePrompt?: string,
  referenceImages?: string[],
) {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error("Missing FAL_KEY");
  // When reference images are present and caller didn't explicitly pick an
  // edit model, switch to seedream v4 edit (image-to-image).
  const hasRefs = !!(referenceImages && referenceImages.length);
  const effectiveModel =
    hasRefs && model === "fal-ai/bytedance/seedream/v4/text-to-image"
      ? "fal-ai/bytedance/seedream/v4/edit"
      : model;
  const body: Record<string, unknown> = {
    prompt,
    image_size: FAL_IMAGE_SIZE[aspect],
    num_images: 1,
    enable_safety_checker: true,
    ...(negativePrompt ? { negative_prompt: negativePrompt } : {}),
    ...(hasRefs ? { image_urls: referenceImages } : {}),
  };
  const res = await fetch(`https://fal.run/${effectiveModel}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Key ${key}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`fal image (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as { images?: Array<{ url?: string }> };
  const url = json.images?.[0]?.url;
  if (!url) throw new Error("fal returned no image");
  return url;
}

// Replicate provider — single-call REST endpoint. Most modern Replicate models
// use the prefer=wait header so the request blocks until a final image URL
// is returned (no separate polling loop). Aspect ratio + dimensions are
// passed through the model's `input` payload.
async function generateReplicateImage(
  prompt: string,
  aspect: (typeof ASPECTS)[number],
  model: string,
) {
  const key = process.env.REPLICATE_API_TOKEN;
  if (!key) throw new Error("Missing REPLICATE_API_TOKEN");
  // Replicate accepts model slugs like "black-forest-labs/flux-1.1-pro".
  // The URL form is /v1/models/<owner>/<name>/predictions for hosted models.
  // For versioned predictions, callers can pass "<owner>/<name>:<version>".
  const [slug, version] = model.includes(":") ? model.split(":", 2) : [model, undefined];
  const url = version
    ? "https://api.replicate.com/v1/predictions"
    : `https://api.replicate.com/v1/models/${slug}/predictions`;
  const body = {
    ...(version ? { version } : {}),
    input: {
      prompt,
      aspect_ratio: aspect,
      output_format: "png",
      safety_tolerance: 2,
    },
  };
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
      Prefer: "wait",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`replicate (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as {
    output?: string | string[];
    status?: string;
    error?: string;
  };
  if (json.error) throw new Error(`replicate: ${json.error}`);
  const out = Array.isArray(json.output) ? json.output[0] : json.output;
  if (!out) throw new Error("replicate returned no image");
  return out;
}

async function generateFalVideo(
  prompt: string,
  aspect: (typeof ASPECTS)[number],
  model: string = "fal-ai/kling-video/v2.5-turbo/pro/text-to-video",
) {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error("Missing FAL_KEY");
  const ar = aspect === "9:16" || aspect === "3:4" || aspect === "4:5" ? "9:16" : "16:9";
  // Different fal video models accept slightly different body shapes; build a
  // permissive payload that works across Kling, Seedance, and Veo families.
  const body: Record<string, unknown> = {
    prompt,
    aspect_ratio: ar,
    duration: "5",
  };
  const res = await fetch(`https://fal.run/${model}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Key ${key}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`fal video (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as { video?: { url?: string }; videos?: Array<{ url?: string }> };
  const url = json.video?.url ?? json.videos?.[0]?.url;
  if (!url) throw new Error("fal returned no video");
  return url;
}

async function generateGeminiImage(prompt: string, model: string, referenceImages?: string[]) {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("Missing LOVABLE_API_KEY");
  // Build multimodal content: text + any reference image URLs (Hermes
  // forwards WhatsApp photos this way — { prompt, referenceImages: [url] }).
  const userContent: unknown =
    referenceImages && referenceImages.length
      ? [
          { type: "text", text: prompt },
          ...referenceImages.map((url) => ({ type: "image_url", image_url: { url } })),
        ]
      : prompt;
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: userContent }],
      modalities: ["image", "text"],
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    if (res.status === 429) throw new Error("Rate limited — try again shortly.");
    if (res.status === 402)
      throw new Error("AI credits exhausted. Add credits in Settings → Workspace → Usage.");
    throw new Error(`gemini image (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { images?: Array<{ image_url?: { url?: string } }> } }>;
  };
  const url = json.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (!url) throw new Error("gemini returned no image");
  return url;
}

export async function runSlideGeneration(data: SlideInput) {
  const startedAt = Date.now();
  const logs: Array<{ t: number; level: "info" | "warn" | "error"; msg: string }> = [];
  const log = (level: "info" | "warn" | "error", msg: string) =>
    logs.push({ t: Date.now() - startedAt, level, msg });

  const styleClause = STYLE_CLAUSES[data.stylePreset];
  const marketing = STYLE_MAP[data.marketingStyle as MarketingStyleId];
  const marketingClause = marketing && marketing.id !== "none" ? marketing.stylePrompt : "";
  const negativePrompt = marketing?.negativePrompt;
  const resolvedAspect = marketing?.suggestedAspect ?? data.aspect;
  const aspectOverridden = !!marketing?.suggestedAspect && marketing.suggestedAspect !== data.aspect;
  const motionHint = marketing?.motionHint;

  log("info", `Input parsed. mediaType=${data.mediaType} provider=${data.provider} model=${data.model}`);
  log(
    "info",
    `Style: preset=${data.stylePreset} marketing=${data.marketingStyle}${marketing && marketing.id !== "none" ? ` (${marketing.label})` : ""}`,
  );
  if (aspectOverridden) {
    log("warn", `Aspect overridden by marketing style: ${data.aspect} → ${resolvedAspect}`);
  }

  const wantsArchive = ARCHIVE_REPLICATION_STYLES.has(data.marketingStyle);
  const { provider: resolvedProvider, model: resolvedModel } = resolveProviderAndModel(data);
  // Resolve effective compose: caller-provided wins; otherwise auto-build
  // from role/prompt + aspect so text-on-image is the DEFAULT, not opt-in.
  const resolvedAspectForCompose =
    (marketing?.suggestedAspect ?? data.aspect) as (typeof ASPECTS)[number];
  const autoBuilt = !data.compose && data.autoCompose
    ? buildDefaultCompose(data, resolvedAspectForCompose)
    : null;
  const effectiveCompose: ComposeInput | undefined = data.compose ?? autoBuilt?.compose;
  const autoComposeTrace: AutoComposeTrace | null = autoBuilt?.trace ?? null;
  const composeAutoFilled = !data.compose && !!effectiveCompose;
  const tmpl = effectiveCompose?.template;
  const compositionHint = tmpl ? TEMPLATE_COMPOSITION_HINT[tmpl] : undefined;
  if (composeAutoFilled) log("info", `auto-compose: template=${tmpl} headline="${effectiveCompose!.copy.headline.slice(0,60)}"`);

  // Archive-grade prompts put the marketing style clause FIRST, then the
  // subject, then a typography-space hint, then the base brand prompt. This
  // matches the exact ordering used to shoot src/data/assets.json.
  const composedPrompt = wantsArchive
    ? [
        marketingClause,
        data.prompt ? `${data.prompt}.` : `${data.role}: ${data.roleDescription}.`,
        compositionHint ?? "",
        ARCHIVE_BASE_PROMPT,
      ].filter(Boolean).join(" ")
    : [
        marketingClause,
        `${data.role}: ${data.roleDescription}.`,
        data.prompt ? `Subject: ${data.prompt}.` : "",
        compositionHint ?? "",
        styleClause,
        `Aspect ratio ${resolvedAspect}. No text, no letters, no logos, no watermarks, no overlay cards, no white panels, no rectangles, no scrims, no frames anywhere in the image. Premium art direction.`,
      ].filter(Boolean).join(" ");

  log("info", `Composed prompt (${composedPrompt.length} chars)`);
  log("info", `Provider resolved: ${resolvedProvider} model=${resolvedModel}${wantsArchive ? " (archive replication)" : ""}`);

  let media: string;
  let kind: "image" | "video" = "image";
  let providerUsed: string;
  let modelUsed: string;
  let finalPrompt = composedPrompt;
  const callStart = Date.now();

  // Per-variant compose result so we can auto-pick the best one. Each entry
  // includes the media URL, composed SVG/PNG, QA analysis, and a numeric
  // score (lower = better).
  type Variant = {
    index: number;
    media: string;
    composedSvg: string | null;
    composedDataUrl: string | null;
    composedPngDataUrl: string | null;
    composeError: string | null;
    qa: ReturnType<typeof import("./qa").analyzeComposition> | null;
    score: number;
  };
  const variants: Variant[] = [];

  async function rasterize(svg: string): Promise<string | null> {
    try {
      const { rasterizeSvgToPng } = await import("./rasterize.server");
      const w = ASPECT_DIM[resolvedAspect].w;
      const png = await rasterizeSvgToPng(svg, w);
      let bin = ""; const chunk = 0x8000;
      for (let i = 0; i < png.length; i += chunk) {
        bin += String.fromCharCode.apply(null, Array.from(png.subarray(i, i + chunk)));
      }
      const b64 = typeof btoa === "function" ? btoa(bin) : Buffer.from(png).toString("base64");
      return `data:image/png;base64,${b64}`;
    } catch (err) {
      log("warn", `PNG rasterize failed: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
  }

  async function generateOne(): Promise<string> {
    if (data.bgImageUrl) return data.bgImageUrl;
    if (data.mediaType === "video") {
      const motion = motionHint ?? "Subtle cinematic motion, slow push-in.";
      finalPrompt = `${composedPrompt} ${motion}`;
      kind = "video";
      return generateFalVideo(finalPrompt, resolvedAspect, data.videoModel);
    }
    if (resolvedProvider === "fal-seedream") {
      return generateFalImage(composedPrompt, resolvedAspect, resolvedModel, negativePrompt, data.referenceImages);
    }
    if (resolvedProvider === "replicate") {
      return generateReplicateImage(composedPrompt, resolvedAspect, resolvedModel);
    }
    return generateGeminiImage(composedPrompt, resolvedModel, data.referenceImages);
  }

  // Resolve provider/model labels for the response.
  const resolvedVideoModel = data.videoModel ?? "fal-ai/kling-video/v2.5-turbo/pro/text-to-video";
  if (data.bgImageUrl) {
    providerUsed = "bg-passthrough"; modelUsed = "n/a";
  } else if (data.mediaType === "video") {
    providerUsed = "fal"; modelUsed = resolvedVideoModel;
  } else if (resolvedProvider === "fal-seedream") {
    providerUsed = "fal"; modelUsed = resolvedModel;
  } else if (resolvedProvider === "replicate") {
    providerUsed = "replicate"; modelUsed = resolvedModel;
  } else {
    providerUsed = "lovable-gateway"; modelUsed = resolvedModel;
  }

  // bestOf only applies to AI image generation. Video and bg-passthrough
  // always run once.
  const variantCount = (data.bgImageUrl || data.mediaType === "video") ? 1 : data.bestOf;
  log("info", `Generating ${variantCount} variant${variantCount > 1 ? "s" : ""} via ${providerUsed} ${modelUsed}`);

  let mediaUrls: string[];
  try {
    mediaUrls = await Promise.all(Array.from({ length: variantCount }, () => generateOne()));
    log("info", `Generation succeeded in ${Date.now() - callStart}ms`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log("error", `Provider call failed after ${Date.now() - callStart}ms: ${message}`);
    throw err;
  }

  // Compose + QA each variant.
  const { analyzeComposition } = await import("./qa");
  for (let i = 0; i < mediaUrls.length; i++) {
    const v: Variant = {
      index: i, media: mediaUrls[i],
      composedSvg: null, composedDataUrl: null, composedPngDataUrl: null,
      composeError: null, qa: null, score: 0,
    };
    if (effectiveCompose && kind === "image") {
      try {
        const out = await composeFromImageUrl(v.media, effectiveCompose, resolvedAspect);
        v.composedSvg = out.svg;
        v.composedDataUrl = out.dataUrl;
        if (data.renderPng) v.composedPngDataUrl = await rasterize(out.svg);
        try {
          v.qa = analyzeComposition({
            template: effectiveCompose.template,
            copy: effectiveCompose.copy,
            aspect: resolvedAspect,
            maxWidthRatio: 0.96,
          });
        } catch { /* QA failure is non-fatal */ }
      } catch (err) {
        v.composeError = err instanceof Error ? err.message : String(err);
        log("warn", `Variant ${i} composition failed: ${v.composeError}`);
      }
    }
    // Score: errors >> warnings >> headline overflow. Lower is better.
    let s = 0;
    if (v.composeError) s += 10_000;
    if (v.qa) {
      s += (v.qa.errors?.length ?? 0) * 1000;
      s += (v.qa.warnings?.length ?? 0) * 10;
      if (v.qa.headline && !v.qa.headline.comfortable) s += 5;
    }
    v.score = s;
    variants.push(v);
  }

  // Pick the lowest-scoring variant (stable: ties → earlier index).
  const best = variants.reduce((a, b) => (b.score < a.score ? b : a), variants[0]);
  media = best.media;
  log("info", `Picked variant ${best.index} (score=${best.score})`);

  const finishedAt = Date.now();

  // Asset bundling/upload was tied to Supabase Storage and has been removed
  // from the open-source build. The composed PNG/SVG are returned inline.
  const archive: null = null;

  const debugBlock = data.debug
    ? {
        resolvedProvider,
        resolvedModel,
        composedPrompt,
        typographyHint: compositionHint ?? null,
        archiveReplication: wantsArchive,
        marketingClause: marketingClause || null,
        negativePrompt: negativePrompt ?? null,
        styleClause,
        qa: best.qa,
        variantCount,
        chosenVariantIndex: best.index,
      }
    : undefined;

  return {
    media,
    kind,
    composedPrompt,
    finalPrompt,
    aspect: resolvedAspect,
    composed: effectiveCompose
      ? {
          template: effectiveCompose.template,
          copy: effectiveCompose.copy,
          autoFilled: composeAutoFilled,
          autoComposeTrace,
          svg: best.composedSvg,
          dataUrl: best.composedDataUrl,
          pngDataUrl: best.composedPngDataUrl,
          error: best.composeError,
        }
      : null,
    variants: variants.map((v) => ({
      index: v.index,
      media: v.media,
      score: v.score,
      composeError: v.composeError,
      qa: v.qa,
      pngDataUrl: v.composedPngDataUrl,
      dataUrl: v.composedDataUrl,
    })),
    chosenVariantIndex: best.index,
    archive,
    settings: {
      input: data,
      resolved: {
        stylePreset: data.stylePreset,
        styleClause,
        marketingStyle: data.marketingStyle,
        marketingLabel: marketing?.label ?? null,
        marketingClause: marketingClause || null,
        negativePrompt: negativePrompt ?? null,
        motionHint: motionHint ?? null,
        aspect: resolvedAspect,
        aspectOverridden,
        overlay: data.overlay ?? null,
        compose: effectiveCompose ?? null,
        composeAutoFilled,
        autoComposeTrace,
        typographyHint: compositionHint ?? null,
      },
      provider: providerUsed,
      model: modelUsed,
    },
    timing: {
      startedAt,
      finishedAt,
      totalMs: finishedAt - startedAt,
      providerMs: finishedAt - callStart,
    },
    logs,
    debug: debugBlock,
    generatedAt: finishedAt,
  };
}


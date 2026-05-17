import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { STYLE_MAP, type MarketingStyleId } from "./marketing-styles";

const ASPECTS = ["4:5", "1:1", "16:9", "9:16", "3:4"] as const;
const STYLE_PRESETS = ["editorial", "brutalist", "vapor", "analog", "neon", "studio"] as const;
const MARKETING_STYLE_IDS = [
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

const SlideInputSchema = z.object({
  prompt: z.string().min(1).max(500),
  role: z.string().min(1).max(80),
  roleDescription: z.string().min(1).max(240),
  stylePreset: z.enum(STYLE_PRESETS),
  marketingStyle: z.enum(MARKETING_STYLE_IDS).default("none"),
  aspect: z.enum(ASPECTS),
  provider: z.enum(["fal-seedream", "lovable-gemini"]),
  model: z.string().min(1).max(160),
  mediaType: z.enum(["image", "video"]),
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
) {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error("Missing FAL_KEY");
  const res = await fetch(`https://fal.run/${model}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Key ${key}` },
    body: JSON.stringify({
      prompt,
      image_size: FAL_IMAGE_SIZE[aspect],
      num_images: 1,
      enable_safety_checker: true,
      ...(negativePrompt ? { negative_prompt: negativePrompt } : {}),
    }),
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

async function generateFalVideo(prompt: string, aspect: (typeof ASPECTS)[number]) {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error("Missing FAL_KEY");
  const ar = aspect === "9:16" || aspect === "3:4" || aspect === "4:5" ? "9:16" : "16:9";
  const res = await fetch("https://fal.run/fal-ai/kling-video/v2.5-turbo/pro/text-to-video", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Key ${key}` },
    body: JSON.stringify({ prompt, duration: "5", aspect_ratio: ar }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`fal video (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as { video?: { url?: string } };
  const url = json.video?.url;
  if (!url) throw new Error("fal returned no video");
  return url;
}

async function generateGeminiImage(prompt: string, model: string) {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("Missing LOVABLE_API_KEY");
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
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

export const generateSlide = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => SlideInputSchema.parse(input))
  .handler(async ({ data }) => {
    const styleClause = STYLE_CLAUSES[data.stylePreset];
    const marketing = STYLE_MAP[data.marketingStyle as MarketingStyleId];
    const marketingClause =
      marketing && marketing.id !== "none" ? marketing.stylePrompt : "";
    const negativePrompt = marketing?.negativePrompt;
    const aspect = marketing?.suggestedAspect ?? data.aspect;
    const motionHint = marketing?.motionHint;

    const composedPrompt = [
      marketingClause,
      `${data.role}: ${data.roleDescription}.`,
      `Subject: ${data.prompt}.`,
      styleClause,
      `Aspect ratio ${aspect}. No text, no logos, no watermarks. Premium art direction.`,
    ]
      .filter(Boolean)
      .join(" ");

    let media: string;
    let kind: "image" | "video" = "image";
    if (data.mediaType === "video") {
      const motion = motionHint ?? "Subtle cinematic motion, slow push-in.";
      media = await generateFalVideo(`${composedPrompt} ${motion}`, aspect);
      kind = "video";
    } else if (data.provider === "fal-seedream") {
      media = await generateFalImage(composedPrompt, aspect, data.model, negativePrompt);
    } else {
      media = await generateGeminiImage(composedPrompt, data.model);
    }

    return {
      media,
      kind,
      composedPrompt,
      aspect,
      generatedAt: Date.now(),
    };
  });

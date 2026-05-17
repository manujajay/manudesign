import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { STYLE_MAP, type MarketingStyleId } from "./marketing-styles";

const InputSchema = z.object({
  workflow: z.string().min(2).max(160),
  stylePreset: z.enum(["editorial", "brutalist", "vapor", "analog", "neon", "studio"]),
  aspectRatio: z.enum(["4:5", "1:1", "16:9", "9:16", "3:4"]),
  provider: z.enum(["fal-seedream", "lovable-gemini"]),
  model: z.string(),
  slotCount: z.number().int().min(1).max(4),
  mediaType: z.enum(["image", "video"]),
  marketingStyle: z
    .enum([
      "none",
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
    ])
    .default("none"),
});

export type GenerateInput = z.infer<typeof InputSchema>;

type Slide = {
  label: string;
  role: string;
  prompt: string;
  media: string; // url or data url
  kind: "image" | "video";
};

const STYLE_CLAUSES: Record<GenerateInput["stylePreset"], string> = {
  editorial:
    "Editorial magazine art-direction, cinematic light, shallow depth of field, rich filmic color, generous negative space, awwwards-level composition.",
  brutalist:
    "High-contrast brutalist black and white, hard shadows, oversized geometric blocking, raw concrete and ink textures, neo-brutalist swiss-grid composition.",
  vapor:
    "Iridescent vapor chrome aesthetic, y2k holographic gradients, glassmorphism, soft chrome reflections, pastel cyan and lavender palette.",
  analog:
    "Warm analog film aesthetic, Kodak Portra 400 color science, soft grain, dusk light, painterly haze, sun-faded palette.",
  neon: "Neon noir, deep cobalt night, hot magenta and acid green rim lighting, wet reflections, cinematic anamorphic flare.",
  studio:
    "Clean studio photography, soft seamless paper backdrop, controlled key light, premium product-photography clarity, minimal palette.",
};

const SLOT_ROLES: { label: string; role: string }[] = [
  { label: "Hero", role: "wide hero banner with generous empty space on the right for a headline" },
  { label: "Stat card", role: "abstract textured backdrop for a large stat number, balanced empty center" },
  { label: "Call to action", role: "atmospheric closing scene with low-contrast bottom third for headline overlay" },
  { label: "Social square", role: "balanced square composition with subject slightly off-center for caption space" },
];

const FAL_IMAGE_SIZE: Record<GenerateInput["aspectRatio"], string> = {
  "1:1": "square_hd",
  "4:5": "portrait_4_3",
  "3:4": "portrait_4_3",
  "16:9": "landscape_16_9",
  "9:16": "portrait_16_9",
};

async function generateFalImage(
  prompt: string,
  aspect: GenerateInput["aspectRatio"],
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

async function generateFalVideo(prompt: string, aspect: GenerateInput["aspectRatio"]) {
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
    if (res.status === 402) throw new Error("AI credits exhausted. Add credits in Settings → Workspace → Usage.");
    throw new Error(`gemini image (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { images?: Array<{ image_url?: { url?: string } }> } }>;
  };
  const url = json.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (!url) throw new Error("gemini returned no image");
  return url;
}

export const generateWorkflowAssets = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    const styleClause = STYLE_CLAUSES[data.stylePreset];
    const marketing = STYLE_MAP[data.marketingStyle as MarketingStyleId];
    const marketingClause = marketing && marketing.id !== "none" ? marketing.stylePrompt : "";
    const negativePrompt = marketing?.negativePrompt;
    const aspect = marketing?.suggestedAspect ?? data.aspectRatio;
    const motionHint = marketing?.motionHint;

    const slots =
      data.mediaType === "video"
        ? SLOT_ROLES.slice(0, 1) // videos: one at a time
        : SLOT_ROLES.slice(0, data.slotCount);

    const slides: Slide[] = await Promise.all(
      slots.map(async (slot) => {
        const prompt = [
          marketingClause,
          `${slot.role.charAt(0).toUpperCase() + slot.role.slice(1)} for "${data.workflow}".`,
          styleClause,
          `Aspect ratio ${aspect}. No text, no logos, no watermarks. Premium art direction.`,
        ]
          .filter(Boolean)
          .join(" ");

        let media: string;
        let kind: "image" | "video" = "image";
        if (data.mediaType === "video") {
          const motion = motionHint ?? "Subtle cinematic motion, slow push-in.";
          media = await generateFalVideo(`${prompt} ${motion}`, aspect);
          kind = "video";
        } else if (data.provider === "fal-seedream") {
          media = await generateFalImage(prompt, aspect, data.model, negativePrompt);
        } else {
          media = await generateGeminiImage(prompt, data.model);
        }
        return { label: slot.label, role: slot.role, prompt, media, kind };
      }),
    );

    return {
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      workflow: data.workflow,
      stylePreset: data.stylePreset,
      styleClause,
      marketingStyle: data.marketingStyle,
      marketingStyleLabel: marketing?.label ?? "None",
      aspectRatio: aspect,
      provider: data.provider,
      model: data.mediaType === "video" ? "fal-ai/kling-video/v2.5-turbo/pro" : data.model,
      mediaType: data.mediaType,
      slides,
    };
  });

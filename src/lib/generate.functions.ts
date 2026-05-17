import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const InputSchema = z.object({
  workflow: z.string().min(2).max(160),
  stylePreset: z.enum(["editorial", "brutalist", "vapor", "analog", "neon", "studio"]),
  aspectRatio: z.enum(["4:5", "1:1", "16:9", "9:16", "3:4"]),
  model: z.enum([
    "google/gemini-3.1-flash-image-preview",
    "google/gemini-3-pro-image-preview",
    "google/gemini-2.5-flash-image",
  ]),
  slotCount: z.number().int().min(1).max(4),
});

export type GenerateInput = z.infer<typeof InputSchema>;

type Slide = {
  label: string;
  role: string;
  prompt: string;
  image: string;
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
  {
    label: "Hero",
    role: "wide hero banner with generous empty space on the right for a headline",
  },
  {
    label: "Stat card",
    role: "abstract textured backdrop for a large stat number, balanced empty center",
  },
  {
    label: "Call to action",
    role: "atmospheric closing scene with low-contrast bottom third for headline overlay",
  },
  {
    label: "Social square",
    role: "balanced square composition with subject slightly off-center for caption space",
  },
];

export const generateWorkflowAssets = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    const styleClause = STYLE_CLAUSES[data.stylePreset];
    const slots = SLOT_ROLES.slice(0, data.slotCount);

    const slides: Slide[] = await Promise.all(
      slots.map(async (slot) => {
        const prompt = `${slot.role.charAt(0).toUpperCase() + slot.role.slice(1)} for "${data.workflow}". ${styleClause} Aspect ratio ${data.aspectRatio}. No text, no logos, no watermarks. Photoreal, premium art direction.`;

        const res = await fetch(
          "https://ai.gateway.lovable.dev/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Lovable-API-Key": apiKey,
            },
            body: JSON.stringify({
              model: data.model,
              messages: [{ role: "user", content: prompt }],
              modalities: ["image", "text"],
            }),
          },
        );

        if (!res.ok) {
          const text = await res.text();
          if (res.status === 429) throw new Error("Rate limited — try again in a moment.");
          if (res.status === 402)
            throw new Error("AI credits exhausted. Add credits in Settings → Workspace → Usage.");
          throw new Error(`Image generation failed (${res.status}): ${text.slice(0, 200)}`);
        }

        const json = (await res.json()) as {
          choices?: Array<{
            message?: { images?: Array<{ image_url?: { url?: string } }> };
          }>;
        };
        const url = json.choices?.[0]?.message?.images?.[0]?.image_url?.url;
        if (!url) throw new Error("No image returned from gateway.");
        return { label: slot.label, role: slot.role, prompt, image: url };
      }),
    );

    return {
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      workflow: data.workflow,
      stylePreset: data.stylePreset,
      styleClause,
      aspectRatio: data.aspectRatio,
      model: data.model,
      slides,
    };
  });

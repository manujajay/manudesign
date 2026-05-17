import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const InputSchema = z.object({
  workflow: z.string().min(2).max(120),
});

type Slide = {
  label: string;
  prompt: string;
  image: string; // data: URL
};

const SLIDE_RECIPES = (workflow: string) => [
  {
    label: "Hero",
    prompt: `Editorial marketing hero image for "${workflow}". Cinematic, dramatic light, shallow depth of field, rich color palette, modern minimal composition with generous negative space on the right for a headline. No text, no logos, no watermarks. Photoreal, awwwards-level art direction.`,
  },
  {
    label: "Stat card",
    prompt: `Abstract bold graphic background for a stat card about "${workflow}". Layered gradients, soft grain, single saturated accent color, balanced composition with empty center for a large number. No text, no UI, no people. Magazine art-direction quality.`,
  },
  {
    label: "Call to action",
    prompt: `Atmospheric wide landscape for a call-to-action slide about "${workflow}". Warm dusk light, painterly mood, low contrast on the bottom third for headline overlay. Photoreal, no text, no watermark, no logo.`,
  },
];

export const generateWorkflowAssets = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    const recipes = SLIDE_RECIPES(data.workflow);

    const slides: Slide[] = await Promise.all(
      recipes.map(async (r) => {
        const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Lovable-API-Key": apiKey,
          },
          body: JSON.stringify({
            model: "google/gemini-3.1-flash-image-preview",
            messages: [{ role: "user", content: r.prompt }],
            modalities: ["image", "text"],
          }),
        });

        if (!res.ok) {
          const text = await res.text();
          if (res.status === 429) throw new Error("Rate limited — try again in a moment.");
          if (res.status === 402) throw new Error("AI credits exhausted. Add credits in Settings → Workspace → Usage.");
          throw new Error(`Image generation failed (${res.status}): ${text.slice(0, 200)}`);
        }

        const json = (await res.json()) as {
          choices?: Array<{
            message?: {
              images?: Array<{ image_url?: { url?: string } }>;
            };
          }>;
        };
        const url = json.choices?.[0]?.message?.images?.[0]?.image_url?.url;
        if (!url) throw new Error("No image returned from gateway.");
        return { label: r.label, prompt: r.prompt, image: url };
      }),
    );

    return {
      workflow: data.workflow,
      model: "google/gemini-3.1-flash-image-preview",
      slides,
    };
  });

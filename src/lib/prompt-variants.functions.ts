import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  prompt: z.string().min(2).max(500),
  count: z.number().int().min(1).max(6).default(4),
});

export const generatePromptVariants = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const system = `You are a senior creative director writing image-generation prompts for a premium AI-education brand.
Take the user's seed and return ${data.count} distinct, vivid variants — each 2–4 sentences, cinematic, sensory, scroll-stopping.
Vary the angle, lighting, subject framing, mood, and color story across the variants — do not just rephrase.
Always include camera/lighting direction (e.g. "shot on Portra 400", "golden-hour rim light") and leave deliberate negative space for typography.
Never mention text, words, or logos in the image.

Return ONLY raw JSON in this exact shape, no prose, no markdown:
{"variants": ["variant 1 ...", "variant 2 ...", ...]}`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: system },
          { role: "user", content: `Seed: ${data.prompt}` },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("Rate limited — try again shortly.");
      if (res.status === 402)
        throw new Error("AI credits exhausted. Add credits in Settings → Workspace → Usage.");
      throw new Error(`Variants failed (${res.status}): ${text.slice(0, 200)}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content ?? "{}";
    let parsed: { variants?: unknown };
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error("AI returned malformed JSON");
    }
    const variants = Array.isArray(parsed.variants)
      ? parsed.variants.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      : [];
    if (variants.length === 0) throw new Error("AI returned no variants");
    return { variants };
  });

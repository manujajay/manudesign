// Image-edit helper. Takes an existing image URL + edit prompt and returns
// a new image URL with the edit applied. Used by /api/public/edit, the
// `edit_image` chat tool, and the in-studio "Edit" action.
//
// Two providers supported:
//  - "lovable-gemini" (default) → Nano Banana 2 (google/gemini-3.1-flash-image-preview)
//    Best for text fixes ("change 'wekks' to 'weeks'"), small inpaint edits,
//    object removal, style transfer, and most "make this image better" asks.
//  - "fal-seedream" → fal-ai/bytedance/seedream/v4/edit (Seedream v4 edit)
//    Better for photoreal compositing and multi-image blending.
//
// Up to 4 reference images may be supplied (first is the image being edited;
// extras act as style/identity references).

export type EditProvider = "lovable-gemini" | "fal-seedream";

export type EditImageInput = {
  imageUrl: string;
  prompt: string;
  provider?: EditProvider;
  model?: string;
  // Optional extra reference images (style / identity / inpaint masks).
  extraImages?: string[];
};

export type EditImageResult = {
  imageUrl: string;
  provider: EditProvider;
  model: string;
  ms: number;
};

const GEMINI_EDIT_DEFAULT = "google/gemini-3.1-flash-image-preview";
const SEEDREAM_EDIT_DEFAULT = "fal-ai/bytedance/seedream/v4/edit";

export async function editImageWithAI(input: EditImageInput): Promise<EditImageResult> {
  const provider = input.provider ?? "lovable-gemini";
  const model =
    input.model ?? (provider === "fal-seedream" ? SEEDREAM_EDIT_DEFAULT : GEMINI_EDIT_DEFAULT);
  const refs = [input.imageUrl, ...(input.extraImages ?? [])].slice(0, 4);
  const t0 = Date.now();

  if (provider === "fal-seedream") {
    const key = process.env.FAL_KEY;
    if (!key) throw new Error("Missing FAL_KEY");
    const res = await fetch(`https://fal.run/${model}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Key ${key}` },
      body: JSON.stringify({
        prompt: input.prompt,
        image_urls: refs,
        num_images: 1,
        enable_safety_checker: true,
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`fal edit (${res.status}): ${text.slice(0, 200)}`);
    }
    const json = (await res.json()) as { images?: Array<{ url?: string }> };
    const url = json.images?.[0]?.url;
    if (!url) throw new Error("fal returned no edited image");
    return { imageUrl: url, provider, model, ms: Date.now() - t0 };
  }

  // Gemini Nano Banana — multimodal edit. Send prompt + image parts.
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("Missing LOVABLE_API_KEY");
  const content = [
    {
      type: "text",
      text:
        // Tight system-style preamble so the model edits in-place instead of
        // generating from scratch.
        `Edit this image in place. Preserve composition, subject, lighting and aspect ratio unless the instruction says otherwise. Apply only the requested change. Instruction: ${input.prompt}`,
    },
    ...refs.map((url) => ({ type: "image_url", image_url: { url } })),
  ];
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content }],
      modalities: ["image", "text"],
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    if (res.status === 429) throw new Error("Rate limited — try again shortly.");
    if (res.status === 402)
      throw new Error("AI credits exhausted. Add credits in Settings → Workspace → Usage.");
    throw new Error(`gemini edit (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { images?: Array<{ image_url?: { url?: string } }> } }>;
  };
  const url = json.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (!url) throw new Error("gemini returned no edited image");
  return { imageUrl: url, provider, model, ms: Date.now() - t0 };
}

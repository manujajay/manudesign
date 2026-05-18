// Server function powering the Compose Editor UI. Re-renders SVG/PNG from
// an existing background image + user-edited copy. Zero AI spend.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  ASPECT_DIM,
  ComposeSchema,
  composeFromImageUrl,
  type ComposeInput,
} from "./composers";

const InputSchema = z.object({
  bgImageUrl: z.string().url().max(2000),
  aspect: z.enum(["4:5", "1:1", "16:9", "9:16", "3:4"]).default("4:5"),
  compose: ComposeSchema,
  renderPng: z.boolean().default(true),
});

export type ComposePreviewInput = z.infer<typeof InputSchema>;

export const previewCompose = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    const bg = data.bgImageUrl;
    const aspect = data.aspect;
    const compose: ComposeInput = data.compose;

    const started = Date.now();
    const out = await composeFromImageUrl(bg, compose, aspect);
    let pngDataUrl: string | null = null;
    if (data.renderPng) {
      const { rasterizeSvgToPng } = await import("@/lib/rasterize.server");
      const w = ASPECT_DIM[aspect].w;
      const png = await rasterizeSvgToPng(out.svg, w);
      let bin = "";
      const chunk = 0x8000;
      for (let i = 0; i < png.length; i += chunk)
        bin += String.fromCharCode.apply(null, Array.from(png.subarray(i, i + chunk)));
      const b64 =
        typeof btoa === "function" ? btoa(bin) : Buffer.from(png).toString("base64");
      pngDataUrl = `data:image/png;base64,${b64}`;
    }
    return {
      ok: true as const,
      media: bg,
      aspect,
      composed: {
        template: compose.template,
        copy: compose.copy,
        svg: out.svg,
        dataUrl: out.dataUrl,
        pngDataUrl,
      },
      timing: { totalMs: Date.now() - started },
    };
  });

// Server function powering the Compose Editor UI. Re-renders SVG/PNG from
// existing background image + user-edited copy. Zero AI spend.
//
// Two modes mirror /api/public/recompose:
//   1) Hydrate from a prior jobId (auto-fills bg/aspect/template/copy)
//   2) Provide bgImageUrl + aspect + compose directly
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  ASPECT_DIM,
  ComposeCopySchema,
  ComposeSchema,
  composeFromImageUrl,
  type ComposeInput,
} from "./composers";
import type { AutoComposeTrace } from "./generate.core";
import { getJob } from "./jobs.server";

const InputSchema = z.object({
  jobId: z.string().uuid().optional(),
  bgImageUrl: z.string().url().max(2000).optional(),
  aspect: z.enum(["4:5", "1:1", "16:9", "9:16", "3:4"]).optional(),
  compose: ComposeSchema.optional(),
  copyPatch: ComposeCopySchema.partial().optional(),
  renderPng: z.boolean().default(true),
});

export type ComposePreviewInput = z.infer<typeof InputSchema>;

export const previewCompose = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    let bg = data.bgImageUrl;
    let aspect: "4:5" | "1:1" | "16:9" | "9:16" | "3:4" = data.aspect ?? "4:5";
    let compose: ComposeInput | undefined = data.compose;
    let sourceJobId: string | null = null;
    let hydrated: {
      bgImageUrl: string;
      aspect: string;
      compose: ComposeInput;
    } | null = null;
    // Auto-compose decision trace, persisted in the original /generate result.
    // Surfaced here so the Compose Editor's Debug panel can explain why each
    // template/theme/headline source was picked.
    let autoComposeTrace: AutoComposeTrace | null = null;
    let autoFilled = false;

    if (data.jobId) {
      const job = await getJob(data.jobId);
      if (!job) throw new Error(`Job ${data.jobId} not found`);
      if (job.status !== "succeeded")
        throw new Error(`Job ${data.jobId} is ${job.status}, not succeeded`);
      const r = (job.result ?? {}) as {
        media?: string;
        aspect?: string;
        composed?: {
          template?: string;
          copy?: Record<string, unknown>;
          autoFilled?: boolean;
          autoComposeTrace?: unknown;
        } | null;
      };
      if (!r.media) throw new Error(`Job ${data.jobId} has no media`);
      const priorCompose =
        r.composed && r.composed.template && r.composed.copy
          ? ({ template: r.composed.template, copy: r.composed.copy } as ComposeInput)
          : null;
      autoComposeTrace = (r.composed?.autoComposeTrace ?? null) as AutoComposeTrace | null;
      autoFilled = !!r.composed?.autoFilled;
      bg = bg ?? r.media;
      aspect = (data.aspect ?? (r.aspect as typeof aspect | undefined) ?? aspect);
      const baseCompose = data.compose ?? priorCompose;
      if (!baseCompose)
        throw new Error(`Job ${data.jobId} has no compose block — pass compose explicitly`);
      const patchedCopy = data.copyPatch
        ? { ...(baseCompose.copy as Record<string, unknown>), ...data.copyPatch }
        : baseCompose.copy;
      compose = { template: baseCompose.template, copy: patchedCopy } as ComposeInput;
      sourceJobId = data.jobId;
      if (priorCompose) {
        hydrated = {
          bgImageUrl: r.media,
          aspect: (r.aspect as string) ?? aspect,
          compose: priorCompose,
        };
      }
    }

    if (!bg || !compose) throw new Error("Could not resolve bgImageUrl + compose from inputs");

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
      sourceJobId,
      hydrated, // original compose from job, for the "reset" button in the UI
      media: bg,
      aspect,
      composed: {
        template: compose.template,
        copy: compose.copy,
        svg: out.svg,
        dataUrl: out.dataUrl,
        pngDataUrl,
        autoFilled,
        autoComposeTrace,
      },
      timing: { totalMs: Date.now() - started },
    };
  });

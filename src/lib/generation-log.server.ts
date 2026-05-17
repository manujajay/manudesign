// Server-only helper to insert generation log rows via the admin client.
// Never import this from client code.
//
// Captures full diagnostic data for every run so failures can be reproduced:
//   - source / endpoint     where the call came from
//   - status + status_code  outcome + HTTP code
//   - request_payload       full JSON body received (sanitised)
//   - artifact              metadata of returned assets (sizes, qa, variants)
//   - client_ip / user_agent
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { SlideInput } from "./generate.core";

export type LogRecord = {
  source: "studio" | "mavey-api" | "mavey-api-recompose" | "mavey-api-replicate" | "mavey-api-carousel" | "mavey-api-workflow-carousel";
  endpoint?: string | null;
  userEmail?: string | null;
  input: Partial<SlideInput> & Record<string, unknown>;
  status: "ok" | "error";
  statusCode?: number | null;
  error?: string | null;
  totalMs?: number | null;
  mediaUrl?: string | null;
  provider?: string | null;
  model?: string | null;
  // Full request payload as received (will be deep-copied + sanitised).
  requestPayload?: unknown;
  // Returned artifact metadata: sizes, template, QA summary, variants count.
  artifact?: Record<string, unknown> | null;
  clientIp?: string | null;
  userAgent?: string | null;
};

// Strip oversize base64 fields (data URLs, raw base64) before persisting so
// we don't blow up the row size or the dashboard. Keep the length so callers
// can confirm the artifact was produced.
function sanitise(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[truncated:depth]";
  if (typeof value === "string") {
    if (value.length > 2000) {
      const isDataUrl = value.startsWith("data:");
      return isDataUrl
        ? `[data-url:${value.slice(5, 30)}…:${value.length}b]`
        : `${value.slice(0, 200)}…[${value.length}b]`;
    }
    return value;
  }
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => sanitise(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      // Drop obvious raw-bytes fields entirely (svg / pngDataUrl / base64).
      if (/^(svg|dataUrl|pngDataUrl|base64|b64|file|image)$/i.test(k) && typeof v === "string" && v.length > 500) {
        out[k] = `[stripped:${v.length}b]`;
        continue;
      }
      out[k] = sanitise(v, depth + 1);
    }
    return out;
  }
  return value;
}

export function extractRequestMeta(request: Request): { clientIp: string | null; userAgent: string | null } {
  const h = request.headers;
  const clientIp =
    h.get("cf-connecting-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    null;
  const userAgent = h.get("user-agent") ?? null;
  return { clientIp, userAgent };
}

// Helper to derive the artifact metadata block from a runSlideGeneration
// result without ever embedding raw SVG/PNG bytes.
export function artifactFromResult(result: {
  media?: string;
  kind?: string;
  aspect?: string;
  composed?: {
    template?: string;
    svg?: string | null;
    pngDataUrl?: string | null;
    dataUrl?: string | null;
    error?: string | null;
  } | null;
  variants?: Array<{ index: number; score: number; composeError: string | null; qa: unknown }>;
  chosenVariantIndex?: number;
  timing?: { totalMs?: number; providerMs?: number };
  settings?: { provider?: string; model?: string };
}): Record<string, unknown> {
  const composed = result.composed ?? null;
  return {
    media: result.media ?? null,
    kind: result.kind ?? null,
    aspect: result.aspect ?? null,
    composed: composed
      ? {
          template: composed.template ?? null,
          svgBytes: composed.svg ? composed.svg.length : 0,
          pngBytes: composed.pngDataUrl ? composed.pngDataUrl.length : 0,
          hasSvg: !!composed.svg,
          hasPng: !!composed.pngDataUrl,
          error: composed.error ?? null,
        }
      : null,
    variants: result.variants
      ? {
          count: result.variants.length,
          chosenIndex: result.chosenVariantIndex ?? null,
          scores: result.variants.map((v) => ({ i: v.index, score: v.score, err: v.composeError })),
        }
      : null,
    timing: result.timing ?? null,
    provider: result.settings?.provider ?? null,
    model: result.settings?.model ?? null,
  };
}

export async function logGeneration(r: LogRecord): Promise<void> {
  try {
    const sanitisedPayload =
      r.requestPayload !== undefined ? sanitise(r.requestPayload) : sanitise(r.input);
    const sanitisedArtifact = r.artifact ? (sanitise(r.artifact) as Record<string, unknown>) : null;

    await supabaseAdmin.from("generation_logs").insert({
      source: r.source,
      endpoint: r.endpoint ?? null,
      user_email: r.userEmail ?? null,
      prompt: (r.input.prompt as string | undefined) ?? "[recompose:no-prompt]",
      role: (r.input.role as string | undefined) ?? null,
      style_preset: (r.input.stylePreset as string | undefined) ?? null,
      marketing_style: (r.input.marketingStyle as string | undefined) ?? null,
      aspect: (r.input.aspect as string | undefined) ?? null,
      provider: r.provider ?? (r.input.provider as string | undefined) ?? null,
      model: r.model ?? (r.input.model as string | undefined) ?? null,
      media_type: (r.input.mediaType as string | undefined) ?? null,
      status: r.status,
      status_code: r.statusCode ?? null,
      error: r.error ?? null,
      total_ms: r.totalMs ?? null,
      media_url: r.mediaUrl ?? null,
      request_payload: sanitisedPayload as never,
      artifact: sanitisedArtifact as never,
      client_ip: r.clientIp ?? null,
      user_agent: r.userAgent ?? null,
    });
  } catch (e) {
    // Logging must never break generation.
    console.error("[generation-log] insert failed", e);
  }
}

// Server-only helper to insert generation log rows via the admin client.
// Never import this from client code.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { SlideInput } from "./generate.core";

export type LogRecord = {
  source: "studio" | "mavey-api" | "mavey-api-recompose" | "mavey-api-replicate";
  userEmail?: string | null;
  input: Partial<SlideInput> & Record<string, unknown>;
  status: "ok" | "error";
  error?: string | null;
  totalMs?: number | null;
  mediaUrl?: string | null;
  provider?: string | null;
  model?: string | null;
};

export async function logGeneration(r: LogRecord): Promise<void> {
  try {
    await supabaseAdmin.from("generation_logs").insert({
      source: r.source,
      user_email: r.userEmail ?? null,
      prompt: r.input.prompt ?? "[recompose:no-prompt]",
      role: r.input.role,
      style_preset: r.input.stylePreset,
      marketing_style: r.input.marketingStyle,
      aspect: r.input.aspect,
      provider: r.provider ?? r.input.provider,
      model: r.model ?? r.input.model,
      media_type: r.input.mediaType,
      status: r.status,
      error: r.error ?? null,
      total_ms: r.totalMs ?? null,
      media_url: r.mediaUrl ?? null,
    });
  } catch (e) {
    // Logging must never break generation.
    console.error("[generation-log] insert failed", e);
  }
}

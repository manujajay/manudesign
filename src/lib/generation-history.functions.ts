import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isAdmin } from "./auth-allowlist";

export type GenerationLogRow = {
  id: string;
  created_at: string;
  source: "studio" | "mavey-api";
  user_email: string | null;
  prompt: string;
  role: string | null;
  style_preset: string | null;
  marketing_style: string | null;
  aspect: string | null;
  provider: string | null;
  model: string | null;
  media_type: string | null;
  status: "ok" | "error";
  error: string | null;
  total_ms: number | null;
  media_url: string | null;
};

const SELECT_COLS =
  "id,created_at,source,user_email,prompt,role,style_preset,marketing_style,aspect,provider,model,media_type,status,error,total_ms,media_url";

export const listGenerationLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ limit: z.number().int().min(1).max(100).default(25) }).parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const email = (context.claims.email as string | undefined) ?? null;
    if (!isAdmin(email)) {
      throw new Error("Forbidden: admin only");
    }
    const { data: rows, error } = await supabaseAdmin
      .from("generation_logs")
      .select(SELECT_COLS)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return { rows: (rows ?? []) as GenerationLogRow[] };
  });

export const listMyGenerationLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ limit: z.number().int().min(1).max(100).default(25) }).parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const email = (context.claims.email as string | undefined) ?? null;
    if (!email) return { rows: [] as GenerationLogRow[] };
    const { data: rows, error } = await supabaseAdmin
      .from("generation_logs")
      .select(SELECT_COLS)
      .eq("user_email", email)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return { rows: (rows ?? []) as GenerationLogRow[] };
  });

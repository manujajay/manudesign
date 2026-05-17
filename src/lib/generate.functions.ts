import { createServerFn } from "@tanstack/react-start";
import { SlideInputSchema, runSlideGeneration, type SlideInput } from "./generate.core";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { logGeneration } from "./generation-log.server";

export type { SlideInput };

export const generateSlide = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SlideInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const userEmail = (context.claims.email as string | undefined) ?? null;
    try {
      const result = await runSlideGeneration(data);
      await logGeneration({
        source: "studio",
        userEmail,
        input: data,
        status: "ok",
        totalMs: result.timing.totalMs,
        mediaUrl: result.media,
        provider: result.settings.provider,
        model: result.settings.model,
      });
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await logGeneration({
        source: "studio",
        userEmail,
        input: data,
        status: "error",
        error: msg,
      });
      throw err;
    }
  });

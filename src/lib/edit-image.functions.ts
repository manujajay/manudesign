import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { editImageWithAI } from "./edit-image.server";

export const EditImageSchema = z.object({
  imageUrl: z.string().url().max(2000),
  prompt: z.string().min(2).max(2000),
  provider: z.enum(["lovable-gemini", "fal-seedream"]).optional(),
  model: z.string().min(1).max(200).optional(),
  extraImages: z.array(z.string().url().max(2000)).max(3).optional(),
});

export const editImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => EditImageSchema.parse(input))
  .handler(async ({ data }) => {
    return editImageWithAI(data);
  });

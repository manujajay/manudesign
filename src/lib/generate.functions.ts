import { createServerFn } from "@tanstack/react-start";
import { SlideInputSchema, runSlideGeneration, type SlideInput } from "./generate.core";

export type { SlideInput };

export const generateSlide = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => SlideInputSchema.parse(input))
  .handler(async ({ data }) => runSlideGeneration(data));

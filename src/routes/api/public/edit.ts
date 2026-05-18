// POST /api/public/edit — AI image editing endpoint.
// Takes an existing image URL + plain-language edit prompt and returns a
// new image URL with the edit applied. Use for typo fixes ("change 'wekks'
// to 'weeks'"), object removal, lighting/style tweaks, retouching, or
// "make this image better" requests. Different from /recompose which only
// re-renders the overlay text (no AI spend) — /edit re-runs the image
// model with the original as a reference.
//
// Providers:
//   lovable-gemini (default) → Nano Banana 2 — best for text fixes + small
//     in-place edits while preserving subject/composition.
//   fal-seedream → Seedream v4 edit — better for photoreal compositing
//     and multi-image blending.
//
// Auth: bearer MAVEY_API_KEY.
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { editImageWithAI } from "@/lib/edit-image.server";
import { logGeneration, extractRequestMeta } from "@/lib/generation-log.server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};
const json = (s: number, b: unknown) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json", ...CORS } });

function checkAuth(request: Request): Response | null {
  const expected = process.env.MAVEY_API_KEY;
  if (!expected) return json(401, { error: "Server missing MAVEY_API_KEY" });
  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token || token !== expected) return json(401, { error: "Invalid or missing bearer token" });
  return null;
}

const Body = z.object({
  imageUrl: z.string().url().max(2000),
  prompt: z.string().min(2).max(2000),
  provider: z.enum(["lovable-gemini", "fal-seedream"]).optional(),
  model: z.string().min(1).max(200).optional(),
  extraImages: z.array(z.string().url().max(2000)).max(3).optional(),
});

export const Route = createFileRoute("/api/public/edit")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const denied = checkAuth(request);
        if (denied) return denied;

        let parsed: z.infer<typeof Body>;
        try {
          parsed = Body.parse(await request.json());
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return json(400, { error: `Invalid body: ${msg}` });
        }

        const meta = extractRequestMeta(request);
        const t0 = Date.now();
        try {
          const out = await editImageWithAI(parsed);
          await logGeneration({
            source: "public-api",
            endpoint: "/api/public/edit",
            input: parsed,
            status: "ok",
            statusCode: 200,
            totalMs: Date.now() - t0,
            mediaUrl: out.imageUrl,
            provider: out.provider,
            model: out.model,
            requestPayload: parsed,
            ...meta,
          });
          return json(200, {
            imageUrl: out.imageUrl,
            provider: out.provider,
            model: out.model,
            ms: out.ms,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          await logGeneration({
            source: "public-api",
            endpoint: "/api/public/edit",
            input: parsed,
            status: "error",
            statusCode: 500,
            error: msg,
            requestPayload: parsed,
            ...meta,
          });
          return json(500, { error: msg });
        }
      },
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Input = z.object({
  prompt: z.string().min(2).max(500),
  count: z.number().int().min(1).max(6).default(4),
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

function checkAuth(request: Request): Response | null {
  const expected = process.env.MAVEY_API_KEY;
  if (!expected) return json(401, { error: "Server missing MAVEY_API_KEY" });
  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token || token !== expected) return json(401, { error: "Invalid or missing bearer token" });
  return null;
}

export const Route = createFileRoute("/api/public/variants")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const auth = checkAuth(request);
        if (auth) return auth;
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return json(400, { error: "Invalid JSON body" });
        }
        const parsed = Input.safeParse(body);
        if (!parsed.success) return json(422, { error: "Validation failed", issues: parsed.error.issues });

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return json(500, { error: "Missing LOVABLE_API_KEY" });

        const system = `You are a senior creative director writing image-generation prompts.
Return ${parsed.data.count} distinct, vivid variants — each 2–4 sentences, cinematic, sensory.
Vary angle, lighting, mood, color. Include camera/lighting direction. Leave space for typography.
Never mention text/words/logos.
Return ONLY raw JSON: {"variants": ["...", "..."]}`;

        try {
          const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
            body: JSON.stringify({
              model: "google/gemini-3-flash-preview",
              messages: [
                { role: "system", content: system },
                { role: "user", content: `Seed: ${parsed.data.prompt}` },
              ],
              response_format: { type: "json_object" },
            }),
          });
          if (!res.ok) {
            const text = await res.text();
            return json(res.status, { error: `AI gateway: ${text.slice(0, 200)}` });
          }
          const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
          const content = data.choices?.[0]?.message?.content ?? "{}";
          const out = JSON.parse(content) as { variants?: unknown };
          const variants = Array.isArray(out.variants)
            ? out.variants.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
            : [];
          return json(200, { ok: true, variants });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Variants failed";
          return json(500, { ok: false, error: message });
        }
      },
    },
  },
});

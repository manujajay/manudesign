// GET /api/public/health — no auth. Reports provider configuration and
// whether font assets are embedded. Agents can call this on boot to fail
// fast when a key is missing.
import { createFileRoute } from "@tanstack/react-router";
import { EMBEDDED_FONT_CSS } from "@/lib/fonts";
import { COMPOSE_TEMPLATES } from "@/lib/composers";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async () => {
        const body = {
          ok: true,
          time: new Date().toISOString(),
          providers: {
            falConfigured: !!process.env.FAL_KEY,
            lovableConfigured: !!process.env.LOVABLE_API_KEY,
            authConfigured: !!process.env.MAVEY_API_KEY,
          },
          fonts: {
            embedded: EMBEDDED_FONT_CSS.includes("data:font/woff2;base64,"),
            faces: (EMBEDDED_FONT_CSS.match(/@font-face/g) ?? []).length,
          },
          composer: { templates: COMPOSE_TEMPLATES },
          discover: "GET /api/public/discover — full agent tour (styles, templates, archive, examples).",
          docs: {
            openapi: "GET /api/public/openapi.json",
            swaggerUI: "GET /api/public/docs",
          },
          endpoints: [
            "GET  /api/public/discover",
            "GET  /api/public/health",
            "GET  /api/public/openapi.json",
            "GET  /api/public/docs",
            "GET  /api/public/templates",
            "GET  /api/public/templates/history",
            "GET  /api/public/templates/history?template=hero_light",
            "GET  /api/public/templates/history?id=warm_analog_02_problem_dark",
            "GET  /api/public/archive",
            "GET  /api/public/archive?id=warm_analog_01_hero_light",
            "GET  /api/public/jobs",
            "GET  /api/public/jobs?kind=generate&status=succeeded&limit=25",
            "GET  /api/public/jobs/{id}",
            "POST /api/public/variants",
            "POST /api/public/generate",
            "POST /api/public/carousel",
            "POST /api/public/recompose",
            "POST /api/public/replicate",
            "POST /api/public/qa",
            "POST /api/public/upload",
          ],
        };
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { "Content-Type": "application/json", ...CORS },
        });
      },
    },
  },
});

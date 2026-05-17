// GET /api/public/presets — enumerates layout presets per template
// (with recommended typography) and named carousel sequences. Each carousel
// preset also ships an expanded `body` you can POST directly to
// /api/public/carousel for a consistent multi-slide post.
import { createFileRoute } from "@tanstack/react-router";
import { LAYOUT_PRESETS, CAROUSEL_PRESETS, buildCarouselBody } from "@/lib/template-presets";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export const Route = createFileRoute("/api/public/presets")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async () => {
        const payload = {
          ok: true,
          layoutPresets: LAYOUT_PRESETS,
          carouselPresets: CAROUSEL_PRESETS.map((c) => ({
            ...c,
            body: buildCarouselBody(c),
            endpoint: "/api/public/carousel",
          })),
        };
        return new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "Content-Type": "application/json", ...CORS },
        });
      },
    },
  },
});

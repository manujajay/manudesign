// POST /api/public/qa — structural QA of a composition before (or after)
// generating the background. Returns font-embed status, accent match,
// headline fit metrics, and any warnings. Pass renderSvg/renderPng to also
// get the visual output (uses a neutral placeholder background).
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { QaInputSchema, analyzeComposition, renderQaSvg } from "@/lib/qa";
import { ASPECT_DIM } from "@/lib/composers";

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

const Body = QaInputSchema.extend({
  renderSvg: z.boolean().default(false),
  renderPng: z.boolean().default(false),
  bgImageUrl: z.string().url().optional(),
});

export const Route = createFileRoute("/api/public/qa")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const auth = checkAuth(request);
        if (auth) return auth;
        let body: unknown;
        try { body = await request.json(); } catch { return json(400, { error: "Invalid JSON body" }); }
        const parsed = Body.safeParse(body);
        if (!parsed.success) return json(422, { error: "Validation failed", issues: parsed.error.issues });

        const { renderSvg, renderPng, bgImageUrl, ...qaInput } = parsed.data;
        const report = analyzeComposition(qaInput);

        let svg: string | null = null;
        let pngDataUrl: string | null = null;
        if (renderSvg || renderPng) {
          // If a real bg is given, fetch+inline it; otherwise placeholder.
          let bgData: string | undefined;
          if (bgImageUrl) {
            try {
              const r = await fetch(bgImageUrl);
              const buf = new Uint8Array(await r.arrayBuffer());
              const ct = r.headers.get("content-type") ?? "image/png";
              let bin = ""; const chunk = 0x8000;
              for (let i = 0; i < buf.length; i += chunk)
                bin += String.fromCharCode.apply(null, Array.from(buf.subarray(i, i + chunk)));
              const b64 = typeof btoa === "function" ? btoa(bin) : Buffer.from(buf).toString("base64");
              bgData = `data:${ct};base64,${b64}`;
            } catch { /* fall through to placeholder */ }
          }
          svg = renderQaSvg(qaInput, bgData);
          if (renderPng) {
            try {
              const { rasterizeSvgToPng } = await import("@/lib/rasterize.server");
              const w = ASPECT_DIM[qaInput.aspect].w;
              const png = await rasterizeSvgToPng(svg, w);
              let bin = ""; const chunk = 0x8000;
              for (let i = 0; i < png.length; i += chunk)
                bin += String.fromCharCode.apply(null, Array.from(png.subarray(i, i + chunk)));
              const b64 = typeof btoa === "function" ? btoa(bin) : Buffer.from(png).toString("base64");
              pngDataUrl = `data:image/png;base64,${b64}`;
            } catch (err) {
              report.warnings.push(`PNG rasterize failed: ${err instanceof Error ? err.message : String(err)}`);
            }
          }
        }

        return json(200, { ok: report.ok, report, svg, pngDataUrl });
      },
    },
  },
});

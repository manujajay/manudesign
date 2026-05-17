// GET /api/public/templates — enumerates compose templates with theme,
// required/optional copy fields, and a sample body. Lets agents discover
// the composer surface dynamically without hardcoding strings.
import { createFileRoute } from "@tanstack/react-router";
import { COMPOSE_TEMPLATES, COMPOSE_TEMPLATE_DESCRIPTIONS, ASPECT_DIM } from "@/lib/composers";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const FIELDS: Record<string, { required: string[]; optional: string[]; defaultAspect: string }> = {
  hero_light:    { required: ["headline"], optional: ["eyebrow", "accent", "sub", "footerUrl", "brandLead", "brandLabel"], defaultAspect: "4:5" },
  problem_dark:  { required: ["headline"], optional: ["eyebrow", "accent", "sub", "footerUrl", "brandLead", "brandLabel"], defaultAspect: "4:5" },
  modules_grid:  { required: ["headline", "steps"], optional: ["eyebrow", "accent", "footerUrl", "brandLead", "brandLabel"], defaultAspect: "4:5" },
  cta_light:     { required: ["headline", "ctaLabel"], optional: ["eyebrow", "accent", "sub", "footerUrl", "brandLead", "brandLabel"], defaultAspect: "4:5" },
  story_dark:    { required: ["headline"], optional: ["eyebrow", "accent", "sub", "ctaLabel", "footerUrl", "brandLead", "brandLabel"], defaultAspect: "9:16" },
  story_light:   { required: ["headline"], optional: ["eyebrow", "accent", "sub", "ctaLabel", "footerUrl", "brandLead", "brandLabel"], defaultAspect: "9:16" },
  stat_card:     { required: ["headline"], optional: ["eyebrow", "accent", "sub", "footerUrl", "brandLead", "brandLabel"], defaultAspect: "4:5" },
  trusted_by:    { required: ["headline"], optional: ["eyebrow", "sub", "footerUrl", "brandLead", "brandLabel"], defaultAspect: "1:1" },
  quote_card:    { required: ["headline"], optional: ["eyebrow", "accent", "sub", "footerUrl", "brandLead", "brandLabel"], defaultAspect: "1:1" },
  linkedin_wide: { required: ["headline"], optional: ["eyebrow", "accent", "sub", "ctaLabel", "footerUrl", "brandLead", "brandLabel"], defaultAspect: "16:9" },
};

function sampleFor(t: string) {
  const base = {
    brandLead: "the/",
    brandLabel: "AI INTERNSHIP",
    eyebrow: "The pitch",
    headline: "We train ambitious people\nto build with AI.",
    accent: "with AI",
    sub: "Custom programs around your stack and team.",
    footerUrl: "theaiinternship.com",
  };
  if (t === "cta_light") return { ...base, ctaLabel: "Book a call" };
  if (t === "modules_grid")
    return { ...base, steps: [
      { num: "01", title: "Assess", sub: "Map team gaps" },
      { num: "02", title: "Build", sub: "Hands-on with your code" },
      { num: "03", title: "Ship", sub: "Production AI in weeks" },
    ] };
  return base;
}

export const Route = createFileRoute("/api/public/templates")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async () => {
        const items = COMPOSE_TEMPLATES.map((t) => {
          const f = FIELDS[t];
          const aspect = f.defaultAspect as keyof typeof ASPECT_DIM;
          return {
            template: t,
            theme: t.endsWith("_dark") ? "dark" : "light",
            description: COMPOSE_TEMPLATE_DESCRIPTIONS[t],
            defaultAspect: f.defaultAspect,
            canvas: ASPECT_DIM[aspect],
            required: f.required,
            optional: f.optional,
            sampleCopy: sampleFor(t),
          };
        });
        return new Response(JSON.stringify({ ok: true, count: items.length, items }), {
          status: 200,
          headers: { "Content-Type": "application/json", ...CORS },
        });
      },
    },
  },
});

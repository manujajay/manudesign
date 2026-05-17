// GET /api/public/discover — no auth. The one-stop agent onboarding endpoint.
// Returns *everything* an LLM / agent / human needs to call this API well:
// every endpoint, every marketing style, every composer template, every
// archive composer slug, a copy-paste example payload per use case, and the
// "what can I make here" tour. Call this once on agent boot — never hardcode.
import { createFileRoute } from "@tanstack/react-router";
import { ASPECTS, MARKETING_STYLE_IDS, STYLE_PRESETS } from "@/lib/generate.core";
import { COMPOSE_TEMPLATES, COMPOSE_TEMPLATE_DESCRIPTIONS } from "@/lib/composers";
import { MARKETING_STYLES } from "@/lib/marketing-styles";
import archive from "@/data/assets.json";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const VERSION = "2026.05.17";

const USE_CASES = [
  {
    name: "single_hero_slide",
    description: "One on-brand portrait hero with eyebrow + big italic-serif accent headline + footer URL. Best opening slide.",
    endpoint: "POST /api/public/generate",
    payload: {
      prompt: "soft portrait of a founder against a sunlit window, cream linen shirt, lots of empty wall above",
      marketingStyle: "warm-analog-film",
      stylePreset: "analog",
      aspect: "4:5",
      bestOf: 3,
      renderPng: true,
      compose: {
        template: "hero_light",
        copy: {
          eyebrow: "TRAINING THE AI-NATIVE WORKFORCE",
          headline: "We train ambitious people to build with AI.",
          accent: "with AI",
          footerUrl: "yourdomain.com",
        },
      },
    },
  },
  {
    name: "dark_problem_slide",
    description: "Moody dark slide that names the problem. Use as slide 2 in a carousel. Italic accent highlights the key verb.",
    endpoint: "POST /api/public/generate",
    payload: {
      prompt: "dim cozy interior, warm sunlight streaking through dusty curtains, amber haze, dark cozy shadow in the upper third",
      marketingStyle: "warm-analog-film",
      aspect: "4:5",
      renderPng: true,
      compose: {
        template: "problem_dark",
        copy: {
          eyebrow: "THE PROBLEM",
          headline: "Most teams are stuck talking about AI.",
          accent: "talking",
          sub: "We get them shipping in weeks, not quarters.",
        },
      },
    },
  },
  {
    name: "story_cover_9_16",
    description: "Vertical 9:16 story cover. Use for Instagram / TikTok story share.",
    endpoint: "POST /api/public/generate",
    payload: {
      prompt: "vertical abstract photograph: smooth gradient from deep indigo at top through electric magenta to warm amber at bottom, single bright lens flare halfway down",
      marketingStyle: "editorial-chromatic",
      aspect: "9:16",
      renderPng: true,
      compose: {
        template: "story_dark",
        copy: {
          eyebrow: "NOW ENROLLING",
          headline: "We train the humans behind the AI.",
          accent: "humans",
          footerUrl: "yourdomain.com",
        },
      },
    },
  },
  {
    name: "carousel_5_slides",
    description: "Full 5-slide editorial carousel in one call. Returns a single .zip with every PNG + SVG.",
    endpoint: "POST /api/public/carousel",
    payload: {
      marketingStyle: "warm-analog-film",
      stylePreset: "analog",
      aspect: "4:5",
      renderPng: true,
      bestOf: 2,
      bundleZip: true,
      slides: [
        { prompt: "soft portrait, cream linen, golden hour", compose: { template: "hero_light", copy: { eyebrow: "ENROLLING", headline: "We train ambitious people to build with AI.", accent: "with AI", footerUrl: "yourdomain.com" } } },
        { prompt: "warm sunlight through dusty curtains, dark upper third", compose: { template: "problem_dark", copy: { eyebrow: "THE PROBLEM", headline: "Most teams are stuck talking about AI.", accent: "talking", sub: "We get them shipping in weeks." } } },
        { prompt: "single ceramic mug on sunlit table casting golden shadow", compose: { template: "hero_light", copy: { eyebrow: "BY THE NUMBERS", headline: "10K+ professionals trained", accent: "10K+", sub: "Engineers, PMs, leaders shipping real AI." } } },
        { prompt: "open hand catching golden sunlight in a cream-painted room", compose: { template: "cta_light", copy: { eyebrow: "START", headline: "Book a discovery call.", accent: "discovery", ctaLabel: "Apply now", footerUrl: "yourdomain.com" } } },
        { prompt: "vertical portrait walking through sunlit hallway, cream walls", compose: { template: "story_light", copy: { eyebrow: "Q3 COHORT", headline: "From prompt-curious to production-ready in 8 weeks.", accent: "production-ready" } }, aspect: "9:16" },
      ],
    },
  },
  {
    name: "replay_an_archive_asset",
    description: "Re-render any flagship asset with your own copy. List archive IDs at GET /api/public/archive. Use noCompose:true to skip the brand text overlay (for raw moody backgrounds).",
    endpoint: "POST /api/public/replicate",
    payload: {
      id: "warm_analog_01_hero_light",
      overrides: {
        compose: { copy: { headline: "Your custom headline here.", accent: "custom" } },
      },
    },
  },
  {
    name: "recompose_existing_image",
    description: "You already have a great background image (your own upload or a previous output). Just redo the text overlay with new copy.",
    endpoint: "POST /api/public/recompose",
    payload: {
      bgImageUrl: "https://yourdomain.com/uploads/hero.png",
      compose: {
        template: "hero_light",
        copy: { headline: "New headline on the same background.", accent: "New" },
      },
      renderPng: true,
    },
  },
  {
    name: "viral_thumbnail",
    description: "MrBeast-style ultra-saturated YouTube thumbnail with big bold headline. Best for 16:9 short-form covers.",
    endpoint: "POST /api/public/generate",
    payload: {
      prompt: "shocked person looking at glowing laptop, mouth open, neon rim light",
      marketingStyle: "mrbeast-thumbnail",
      aspect: "16:9",
      renderPng: true,
      compose: {
        template: "hero_light",
        copy: { headline: "I trained 10,000 engineers in 8 weeks", accent: "10,000" },
      },
    },
  },
];

const AGENT_TIPS = [
  "Call this endpoint once at boot — it tells you every option. Don't hardcode style/template lists.",
  "When the user says 'make a post about X', default to marketingStyle='warm-analog-film' + template='hero_light' + 4:5 aspect — that's the flagship look.",
  "For a carousel, prefer POST /api/public/carousel over multiple /generate calls — it returns one .zip with everything.",
  "Always forward `response.archive.url` (the .zip) over chat (WhatsApp, Slack). Raw PNGs get recompressed and look bad.",
  "Set `bestOf:3` for hero shots that matter — server auto-picks the cleanest layout. Costs 3× FAL credits.",
  "Set `debug:true` while iterating — response includes the resolved prompt, model, typography hint, and QA scores so you can show the user *why* an output looks the way it does.",
  "If a layout looks off, /recompose lets you fix only the text without re-running the AI image (cheap + fast).",
  "Accent (the italic-serif highlighted word) must appear verbatim in the headline. Pick the most evocative word.",
  "Headlines wrap to 2 lines at ~88px on a 1080-wide canvas. Keep them under ~10 words for the archive look.",
  "Use template='story_dark'/'story_light' for 9:16 vertical, never for 4:5 — they're sized for full-screen mobile.",
];

export const Route = createFileRoute("/api/public/discover")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async () => {
        const styles = MARKETING_STYLES.map((s) => ({
          id: s.id,
          label: s.label,
          niche: s.niche,
          hint: s.hint,
          accent: s.accent,
          suggestedAspect: s.suggestedAspect ?? "4:5",
          captionFont: s.captionFont,
        }));

        const archiveBatches = (archive as { batches: { id: string; name?: string; assets: { id: string; composer: string; format: string }[] }[] }).batches;
        const archiveSummary = archiveBatches.map((batch) => ({
          id: batch.id,
          label: batch.name ?? batch.id,
          assetCount: batch.assets.length,
          assetIds: batch.assets.map((a) => a.id),
          composers: Array.from(new Set(batch.assets.map((a) => a.composer))),
        }));

        const body = {
          ok: true,
          name: "Manu Design",
          tagline: "Brand-locked AI marketing images with legible text overlays.",
          version: VERSION,
          time: new Date().toISOString(),
          docsUrl: "https://taicreative.lovable.app/docs",
          openSource: "https://github.com/lovable-dev/manu-design",
          auth: {
            scheme: "Bearer",
            header: "Authorization: Bearer $MAVEY_API_KEY",
            note: "All POST endpoints require auth. GET endpoints are open for discovery.",
          },
          endpoints: {
            discovery: [
              { method: "GET", path: "/api/public/discover", description: "This endpoint — full agent tour." },
              { method: "GET", path: "/api/public/health", description: "Liveness + provider config." },
              { method: "GET", path: "/api/public/templates", description: "Composer templates with required/optional fields." },
              { method: "GET", path: "/api/public/templates/history", description: "Versioning view — every archive asset grouped by composer with a ready-to-POST replicate body. ?template=… or ?id=… to filter." },
              { method: "GET", path: "/api/public/archive", description: "Every flagship asset. Pass ?id=… for one." },
            ],
            generation: [
              { method: "POST", path: "/api/public/generate", description: "Generate one image/video + optional text overlay. Returns archive.url (zip)." },
              { method: "POST", path: "/api/public/carousel", description: "Generate up to 10 on-brand slides + one combined zip." },
              { method: "POST", path: "/api/public/replicate", description: "Re-run any archive asset with your copy." },
              { method: "POST", path: "/api/public/recompose", description: "Redo the text overlay on an existing image (no AI cost)." },
              { method: "POST", path: "/api/public/variants", description: "Get prompt variants for a brief (creative ideation)." },
              { method: "POST", path: "/api/public/qa", description: "Score a composition without generating (preflight check)." },
              { method: "POST", path: "/api/public/upload", description: "Upload a reference/background image, get a public URL." },
            ],
          },
          enums: {
            aspect: ASPECTS,
            stylePreset: STYLE_PRESETS,
            marketingStyle: MARKETING_STYLE_IDS,
            composeTemplate: COMPOSE_TEMPLATES,
          },
          composers: COMPOSE_TEMPLATES.map((t) => ({
            id: t,
            description: COMPOSE_TEMPLATE_DESCRIPTIONS[t],
          })),
          marketingStyles: styles,
          archive: {
            batchCount: archiveSummary.length,
            totalAssets: archiveSummary.reduce((n, b) => n + b.assetCount, 0),
            batches: archiveSummary,
          },
          flags: {
            bundleZipDefault: true,
            bestOfMax: 4,
            slidesPerCarouselMax: 10,
            renderPngOptional: true,
            debugAvailable: true,
          },
          useCases: USE_CASES,
          agentTips: AGENT_TIPS,
        };
        return new Response(JSON.stringify(body, null, 2), {
          status: 200,
          headers: { "Content-Type": "application/json", ...CORS },
        });
      },
    },
  },
});

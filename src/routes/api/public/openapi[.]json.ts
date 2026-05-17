// GET /api/public/openapi.json — machine-readable OpenAPI 3.1 spec for the
// public Manu Design API. Use this to power Swagger UI, Postman imports,
// and LLM tool definitions. Mirrors the Zod schemas in src/lib/generate.core
// and the route handlers under src/routes/api/public/.
import { createFileRoute } from "@tanstack/react-router";
import {
  ASPECTS,
  MARKETING_STYLE_IDS,
  STYLE_PRESETS,
  COMPOSE_TEMPLATES,
} from "@/lib/generate.core";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function buildSpec(origin: string) {
  const bearer = { BearerAuth: [] as string[] };

  const composeCopy = {
    type: "object",
    additionalProperties: false,
    properties: {
      brandLead: { type: "string", example: "the/" },
      brandLabel: { type: "string", example: "AI INTERNSHIP" },
      eyebrow: { type: "string" },
      headline: { type: "string", description: "Main display headline (kept short for archive-grade fit)" },
      accent: { type: "string", description: "Italic-serif accent word inside the headline" },
      sub: { type: "string" },
      footerUrl: { type: "string", example: "theaiinternship.com" },
      ctaLabel: { type: "string", description: "Used by cta_light template" },
    },
  };

  const composeInput = {
    type: "object",
    required: ["template", "copy"],
    properties: {
      template: { type: "string", enum: COMPOSE_TEMPLATES },
      copy: composeCopy,
    },
  };

  const overlay = {
    type: "object",
    properties: {
      enabled: { type: "boolean", default: false },
      text: { type: "string", maxLength: 400 },
      fontFamily: { type: "string", default: "Inter" },
      weight: { type: "integer", enum: [400, 600, 800, 900], default: 800 },
      italic: { type: "boolean", default: false },
      sizePct: { type: "number", minimum: 1, maximum: 40, default: 7 },
      color: { type: "string", default: "#ffffff" },
      bgColor: { type: "string", default: "transparent" },
      position: {
        type: "string",
        enum: [
          "top-left", "top-center", "top-right",
          "middle-left", "middle-center", "middle-right",
          "bottom-left", "bottom-center", "bottom-right",
        ],
        default: "bottom-left",
      },
      paddingPct: { type: "number", minimum: 0, maximum: 20, default: 4 },
      letterSpacing: { type: "number", minimum: -0.2, maximum: 0.5, default: -0.02 },
      uppercase: { type: "boolean", default: false },
      align: { type: "string", enum: ["left", "center", "right"], default: "left" },
      maxWidthPct: { type: "number", minimum: 10, maximum: 100, default: 70 },
    },
  };

  const slideInput = {
    type: "object",
    properties: {
      prompt: { type: "string", minLength: 1, maxLength: 4000, description: "Subject prompt — accepts any kind of free-form description." },
      bgImageUrl: { type: "string", format: "uri", maxLength: 2000, description: "Skip the AI image step and compose text directly over this URL." },
      referenceImages: {
        type: "array",
        maxItems: 6,
        items: { type: "string", format: "uri", maxLength: 2000 },
        description: "Reference images sent with the prompt (multimodal). Gemini receives them as image_url parts; Seedream auto-switches to /edit (image-to-image). Use this when forwarding a WhatsApp photo + prompt from Hermes.",
      },
      role: { type: "string", default: "Hero" },
      roleDescription: { type: "string", default: "Primary marketing asset" },
      stylePreset: { type: "string", enum: STYLE_PRESETS, default: "editorial" },
      marketingStyle: { type: "string", enum: MARKETING_STYLE_IDS, default: "none" },
      aspect: { type: "string", enum: ASPECTS, default: "4:5" },
      provider: { type: "string", enum: ["fal-seedream", "lovable-gemini"], nullable: true },
      model: { type: "string", maxLength: 160, nullable: true },
      mediaType: { type: "string", enum: ["image", "video"], default: "image" },
      overlay,
      compose: composeInput,
      autoCompose: { type: "boolean", default: true, description: "When compose is omitted, auto-build a default compose block from role/prompt + aspect so text is always rendered. Set false for a bare image." },
      autoComposeTheme: { type: "string", enum: ["auto", "light", "dark"], default: "auto" },
      renderPng: { type: "boolean", default: true, description: "Rasterise composed SVG to PNG (composed.pngDataUrl). Adds ~300–600 ms." },
      debug: { type: "boolean", default: false },
      bestOf: { type: "integer", minimum: 1, maximum: 4, default: 1 },
      bundleZip: { type: "boolean", default: true, description: "ZIP the PNG/SVG/manifest and upload — forward this URL through WhatsApp to preserve quality." },
    },
  };

  const generateResponse = {
    type: "object",
    properties: {
      ok: { type: "boolean" },
      jobId: { type: "string", format: "uuid", nullable: true },
      media: { type: "string", format: "uri" },
      kind: { type: "string", enum: ["image", "video"] },
      aspect: { type: "string" },
      composed: { type: "object", nullable: true },
      variants: { type: "array", items: { type: "object" } },
      chosenVariantIndex: { type: "integer" },
      archive: {
        type: "object",
        nullable: true,
        properties: {
          url: { type: "string", format: "uri" },
          path: { type: "string" },
          bucket: { type: "string" },
          size: { type: "integer" },
          fileCount: { type: "integer" },
        },
      },
      settings: { type: "object" },
      timing: { type: "object" },
    },
  };

  const errorResponse = {
    type: "object",
    properties: {
      ok: { type: "boolean", default: false },
      error: { type: "string" },
      issues: { type: "array", items: { type: "object" } },
    },
  };

  return {
    openapi: "3.1.0",
    info: {
      title: "Manu Design API",
      version: "1.1.0",
      description: [
        "Programmatic access to The AI Internship's Manu Design system. Generate single slides, multi-slide carousels, replicate archive assets with overrides, and recompose existing images. All POSTs return a `jobId` you can fetch later via GET /api/public/jobs/{id}.",
        "",
        "## Quickstart",
        "",
        "**1. Discover defaults (no auth):**",
        "- `GET /api/public/discover` — use-cases, registries, tips, sample payloads",
        "- `GET /api/public/health` — endpoint catalog + status",
        "- `GET /api/public/templates` — compose templates + marketing styles",
        "- `GET /api/public/presets` — curated style presets",
        "- `GET /api/public/archive` — all archive assets with replicate-ready bodies",
        "- `GET /api/public/templates/history` — every archive asset grouped by composer",
        "",
        "**2. Inspect the exact payload before spending credits (no auth):**",
        "- `GET /api/public/preview?archiveId=01_hero` — resolved /generate body",
        "- `GET /api/public/preview?batchId=editorial_chromatic` — resolved /carousel body",
        "- `POST /api/public/preview` — same with `overrides.compose.copy` patches",
        "",
        "**3. Generate (Bearer auth):**",
        "- `POST /api/public/generate` — one slide (see examples on the endpoint)",
        "- `POST /api/public/carousel` — multi-slide carousel",
        "- `POST /api/public/replicate` — re-run an archive asset (`{ id, overrides? }`)",
        "- `POST /api/public/workflows/carousel-from-archive` — full archive carousel in one call, with consistent typography across slides",
        "- `POST /api/public/recompose` — edit text only over an existing bg (zero AI spend with `jobId` + `copyPatch`)",
        "",
        "**4. Inspect runs:**",
        "- `GET /api/public/jobs` — recent runs",
        "- `GET /api/public/jobs/{id}` — single run status + result",
        "",
        "All endpoints under `/api/public/*` are CORS-enabled. Auth is `Authorization: Bearer $MAVEY_API_KEY` except where marked otherwise.",
      ].join("\n"),
    },
    servers: [{ url: origin }],
    tags: [
      { name: "Discovery", description: "No-auth introspection: defaults, registries, schemas, archive catalog." },
      { name: "Preview", description: "Resolve the exact POST body that /generate or /carousel would use — no AI spend." },
      { name: "Generate", description: "Produce images + composed PNGs. Requires bearer auth." },
      { name: "Workflows", description: "High-level one-call recipes that pin shared rules across slides." },
      { name: "Edit", description: "Modify text or recompose over existing images without regenerating AI art." },
      { name: "Jobs", description: "Persisted history of every API run." },
      { name: "Utilities", description: "Uploads, QA, and prompt/copy variant helpers." },
    ],
    components: {
      securitySchemes: {
        BearerAuth: { type: "http", scheme: "bearer", description: "MAVEY_API_KEY" },
      },
      schemas: {
        SlideInput: slideInput,
        ComposeInput: composeInput,
        Overlay: overlay,
        GenerateResponse: generateResponse,
        ErrorResponse: errorResponse,
        Job: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            kind: { type: "string", enum: ["generate", "carousel", "replicate", "recompose"] },
            status: { type: "string", enum: ["queued", "running", "succeeded", "failed"] },
            progress: { type: "integer", minimum: 0, maximum: 100 },
            source: { type: "string" },
            input: { type: "object" },
            result: { type: "object", nullable: true },
            error: { type: "string", nullable: true },
            total_ms: { type: "integer", nullable: true },
            created_at: { type: "string", format: "date-time" },
            started_at: { type: "string", format: "date-time", nullable: true },
            finished_at: { type: "string", format: "date-time", nullable: true },
          },
        },
      },
    },
    security: [bearer],
    paths: {
      "/api/public/health": {
        get: {
          tags: ["Discovery"],
          summary: "Health + endpoint catalog",
          security: [],
          responses: { "200": { description: "OK" } },
        },
      },
      "/api/public/discover": {
        get: {
          tags: ["Discovery"],
          summary: "Machine-readable onboarding (use-cases, registries, tips)",
          security: [],
          responses: { "200": { description: "OK" } },
        },
      },
      "/api/public/openapi.json": {
        get: { tags: ["Discovery"], summary: "This document", security: [], responses: { "200": { description: "OpenAPI spec" } } },
      },
      "/api/public/templates": {
        get: { tags: ["Discovery"], summary: "List compose templates + marketing styles", security: [], responses: { "200": { description: "OK" } } },
      },
      "/api/public/presets": {
        get: { tags: ["Discovery"], summary: "List curated style presets (palettes, typography, layout rules)", security: [], responses: { "200": { description: "OK" } } },
      },
      "/api/public/templates/history": {
        get: {
          tags: ["Discovery"],
          summary: "Template version history (provenance) — every archive asset grouped by composer with a ready-to-POST replicate body",
          security: [],
          parameters: [
            { name: "template", in: "query", required: false, schema: { type: "string", enum: COMPOSE_TEMPLATES }, description: "Filter to one composer template." },
            { name: "id", in: "query", required: false, schema: { type: "string" }, description: "Return a single archive version by id." },
          ],
          responses: { "200": { description: "OK" }, "404": { description: "Unknown id" } },
        },
      },
      "/api/public/archive": {
        get: { tags: ["Discovery"], summary: "List archive assets (raw + replicate-able)", security: [], responses: { "200": { description: "OK" } } },
      },
      "/api/public/generate": {
        post: {
          tags: ["Generate"],
          summary: "Generate a single slide (with optional text composition + reference images)",
          description:
            "Recommended archive-grade payload: pass a rich subject `prompt` (1–3 sentences of art direction in the style of the archive — subject, lens/lighting, named photographers, color palette, where the natural negative space lives), pick `marketingStyle: \"editorial-chromatic\"` or `\"warm-analog-film\"` to trigger the Seedream archive pipeline, and provide a full `compose` block with `headline` + `accent` so the italic-serif word renders correctly. Skip `compose` and rely on `autoCompose:true` for quick drops.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/SlideInput" },
                examples: {
                  archiveHero: {
                    summary: "Archive-grade hero (matches IMG_7270 woman-portrait tile)",
                    value: {
                      prompt:
                        "Sculptural editorial portrait of a young woman in profile, eyes closed, bathed in painterly chromatic light — a soft gradient of peach, lavender and cream washes across her face like a James Turrell installation. Pale concrete backdrop, naturally quiet upper-left from the wall itself, shallow depth of field, soft skin texture, fashion editorial in the style of Pieter Hugo meets Tim Walker.",
                      role: "Hero",
                      roleDescription: "We train ambitious people to build with AI",
                      marketingStyle: "editorial-chromatic",
                      aspect: "4:5",
                      compose: {
                        template: "hero_light",
                        copy: {
                          brandLead: "the/",
                          brandLabel: "AI INTERNSHIP",
                          eyebrow: "TRAINING THE AI-NATIVE WORKFORCE",
                          headline: "We train ambitious people\nto build with AI.",
                          accent: "with AI",
                          sub: "Custom programs built around your stack, your goals, and your team.",
                          footerUrl: "theaiinternship.com",
                        },
                      },
                      renderPng: true,
                    },
                  },
                  warmAnalogProblem: {
                    summary: "Warm analog problem_dark (matches IMG_7267)",
                    value: {
                      prompt:
                        "Shot on Kodak Portra 400 35mm film, warm golden hour sunlight streaking through dusty curtains, glowing amber haze, naturally dark upper third from shadow falloff, dreamy shallow depth of field, in the style of Petra Collins meets Wes Anderson.",
                      marketingStyle: "warm-analog-film",
                      aspect: "4:5",
                      compose: {
                        template: "problem_dark",
                        copy: {
                          eyebrow: "THE PROBLEM",
                          headline: "Most teams are stuck\ntalking about AI.",
                          accent: "talking",
                          sub: "We get them shipping in weeks, not quarters.",
                          footerUrl: "theaiinternship.com",
                        },
                      },
                    },
                  },
                  storyCover: {
                    summary: "9:16 story cover gradient (matches IMG_7268)",
                    value: {
                      prompt:
                        "Vertical abstract photograph: a smooth color-field gradient flowing from deep indigo at top through electric magenta to warm amber at bottom, with subtle film-grain and a single bright lens flare halfway down, in the style of Rothko meets modern editorial cover.",
                      marketingStyle: "editorial-chromatic",
                      aspect: "9:16",
                      compose: {
                        template: "story_dark",
                        copy: {
                          eyebrow: "NOW ENROLLING",
                          headline: "We train the humans\nbehind the AI.",
                          accent: "humans",
                          ctaLabel: "theaiinternship.com",
                          footerUrl: "theaiinternship.com",
                        },
                      },
                    },
                  },
                  recomposeOverExistingImage: {
                    summary: "Skip AI — overlay text on a bg you already have",
                    value: {
                      bgImageUrl: "https://example.com/your-bg.jpg",
                      aspect: "4:5",
                      compose: {
                        template: "hero_light",
                        copy: { headline: "Hello", accent: "Hello", footerUrl: "theaiinternship.com" },
                      },
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Generated", content: { "application/json": { schema: { $ref: "#/components/schemas/GenerateResponse" } } } },
            "401": { description: "Unauthorized", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
            "422": { description: "Validation failed", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
            "500": { description: "Server error", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
          },
        },
      },
      "/api/public/carousel": {
        post: {
          tags: ["Generate"],
          summary: "Generate a multi-slide carousel in one call",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["slides"],
                  properties: {
                    prompt: { type: "string", maxLength: 4000 },
                    referenceImages: { type: "array", items: { type: "string", format: "uri" }, maxItems: 6 },
                    role: { type: "string" },
                    roleDescription: { type: "string" },
                    stylePreset: { type: "string", enum: STYLE_PRESETS },
                    marketingStyle: { type: "string", enum: MARKETING_STYLE_IDS },
                    aspect: { type: "string", enum: ASPECTS },
                    provider: { type: "string", enum: ["fal-seedream", "lovable-gemini"] },
                    model: { type: "string" },
                    renderPng: { type: "boolean", default: true },
                    bestOf: { type: "integer", minimum: 1, maximum: 4 },
                    bundleZip: { type: "boolean", default: true },
                    debug: { type: "boolean", default: false },
                    slides: {
                      type: "array", minItems: 1, maxItems: 10,
                      items: {
                        type: "object",
                        required: ["compose"],
                        properties: {
                          prompt: { type: "string" },
                          bgImageUrl: { type: "string", format: "uri" },
                          referenceImages: { type: "array", items: { type: "string", format: "uri" }, maxItems: 6 },
                          aspect: { type: "string", enum: ASPECTS },
                          bestOf: { type: "integer", minimum: 1, maximum: 4 },
                          compose: { $ref: "#/components/schemas/ComposeInput" },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Carousel generated" } },
        },
      },
      "/api/public/replicate": {
        post: {
          tags: ["Generate"],
          summary: "Replicate an archive asset with overrides",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["id"],
                  properties: {
                    id: { type: "string", description: "Archive asset id (see /archive)" },
                    run: { type: "boolean", default: true, description: "When false, returns the resolved generate body without executing." },
                    overrides: {
                      type: "object",
                      properties: {
                        prompt: { type: "string" },
                        bgImageUrl: { type: "string", format: "uri" },
                        stylePreset: { type: "string" },
                        marketingStyle: { type: "string" },
                        aspect: { type: "string", enum: ASPECTS },
                        provider: { type: "string", enum: ["fal-seedream", "lovable-gemini"] },
                        model: { type: "string" },
                        renderPng: { type: "boolean" },
                        noCompose: { type: "boolean" },
                        compose: {
                          type: "object",
                          properties: {
                            template: { type: "string" },
                            copy: { type: "object", additionalProperties: true },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "OK" } },
        },
      },
      "/api/public/recompose": {
        post: {
          tags: ["Edit"],
          summary: "Update text only — re-render the composed SVG/PNG over an existing background",
          description:
            "Two modes:\n\n1) **By jobId (recommended)** — pass `jobId` from a prior /generate or /replicate response plus a partial `copyPatch`. The server reuses the original bg image, template, aspect, and copy, and only overrides the fields you supply. Zero AI spend.\n\n2) **Manual** — pass `bgImageUrl`, `aspect`, and a full `compose` block.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    jobId: { type: "string", format: "uuid", description: "Prior job id to re-use as the source." },
                    bgImageUrl: { type: "string", format: "uri", description: "Required when jobId is omitted." },
                    aspect: { type: "string", enum: ["4:5", "1:1", "16:9", "9:16", "3:4"] },
                    compose: { description: "Full compose block. Required when jobId is omitted; otherwise overrides the prior job's compose." },
                    copyPatch: { type: "object", description: "Partial copy override merged onto the prior job's compose.copy. Use this to change ONLY headline / sub / etc." },
                    renderPng: { type: "boolean", default: true },
                  },
                },
                examples: {
                  updateHeadlineOnly: {
                    summary: "Update text only (by jobId)",
                    value: { jobId: "8b…ce", copyPatch: { headline: "New headline only" } },
                  },
                  manual: {
                    summary: "Manual compose over an existing image",
                    value: {
                      bgImageUrl: "https://…/bg.jpg",
                      aspect: "4:5",
                      compose: { template: "hero_light", copy: { headline: "Hello" } },
                    },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "OK" }, "404": { description: "jobId not found" }, "409": { description: "Job not succeeded or missing media/compose" } },
        },
      },
      "/api/public/variants": {
        post: {
          tags: ["Utilities"],
          summary: "Generate prompt + copy variants for A/B testing",
          responses: { "200": { description: "OK" } },
        },
      },
      "/api/public/upload": {
        post: {
          tags: ["Utilities"],
          summary: "Upload a reference image and get back a public URL",
          responses: { "200": { description: "OK" } },
        },
      },
      "/api/public/qa": {
        post: {
          tags: ["Utilities"],
          summary: "Run composition QA on a copy payload without generating",
          responses: { "200": { description: "OK" } },
        },
      },
      "/api/public/preview": {
        get: {
          tags: ["Preview"],
          summary: "Resolve the ready-to-POST generate or carousel body for an archiveId/batchId (no AI spend)",
          security: [],
          parameters: [
            { name: "archiveId", in: "query", required: false, schema: { type: "string" } },
            { name: "batchId", in: "query", required: false, schema: { type: "string" } },
            { name: "aspect", in: "query", required: false, schema: { type: "string", enum: ["4:5", "1:1", "9:16", "16:9", "3:4"] } },
            { name: "only", in: "query", required: false, schema: { type: "string" }, description: "Comma-separated asset ids when previewing a batch." },
          ],
          responses: { "200": { description: "OK" }, "404": { description: "Unknown id" } },
        },
        post: {
          tags: ["Preview"],
          summary: "Same as GET but accepts overrides (copy patches, aspect, etc.) in the body",
          security: [],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    archiveId: { type: "string" },
                    batchId: { type: "string" },
                    only: { type: "array", items: { type: "string" } },
                    overrides: {
                      type: "object",
                      properties: {
                        aspect: { type: "string", enum: ["4:5", "1:1", "9:16", "16:9", "3:4"] },
                        renderPng: { type: "boolean" },
                        bundleZip: { type: "boolean" },
                        bestOf: { type: "integer", minimum: 1, maximum: 4 },
                        compose: {
                          type: "object",
                          properties: {
                            template: { type: "string" },
                            copy: { type: "object", additionalProperties: true },
                          },
                        },
                      },
                    },
                  },
                },
                examples: {
                  singleAsset: { summary: "Preview generate body", value: { archiveId: "02_problem" } },
                  fullBatch: { summary: "Preview carousel body", value: { batchId: "editorial_chromatic" } },
                  partialBatch: { summary: "Preview subset", value: { batchId: "editorial_chromatic", only: ["01_hero", "02_problem", "08_story_hero"] } },
                },
              },
            },
          },
          responses: { "200": { description: "OK" } },
        },
      },
      "/api/public/workflows/carousel-from-archive": {
        post: {
          tags: ["Workflows"],
          summary: "One-call workflow: generate a complete carousel from a single archiveId/batchId, with consistent typography, spacing, and overlay rules across every slide.",
          description:
            "Resolves the batch (either explicitly via `batchId`, or via the batch owning `archiveId`), expands every asset into a slide spec, and runs them through the same composer pipeline as /carousel so the brand mark, eyebrow, italic-serif accent, font sizes, padding, and footer URL stay identical across the set. Use `copyOverrides` to swap headlines per slide while keeping every other rule pinned. Set `dryRun:true` to return the resolved body without generating.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    archiveId: { type: "string", description: "Any asset id from the desired batch — the batch is inferred from it." },
                    batchId: { type: "string", description: "Pick the batch explicitly. One of archiveId or batchId required." },
                    only: { type: "array", items: { type: "string" }, maxItems: 20, description: "Subset of asset ids to render, in order." },
                    copyOverrides: { type: "object", additionalProperties: { type: "object" }, description: "Per-asset copy patch keyed by asset id, e.g. { \"01_hero\": { headline: \"New\" } }." },
                    aspect: { type: "string", enum: ["4:5", "1:1", "9:16", "16:9", "3:4"], description: "Top-level fallback aspect; per-slide aspect from the archive still wins for that slide." },
                    renderPng: { type: "boolean", default: true },
                    bundleZip: { type: "boolean", default: true },
                    bestOf: { type: "integer", minimum: 1, maximum: 4, default: 1 },
                    debug: { type: "boolean", default: false },
                    dryRun: { type: "boolean", default: false },
                  },
                },
                examples: {
                  fromArchiveId: { summary: "Full carousel from any asset id", value: { archiveId: "02_problem" } },
                  fromBatchWithSubsetAndCopy: {
                    summary: "Subset + per-slide headline overrides",
                    value: {
                      batchId: "editorial_chromatic",
                      only: ["01_hero", "02_problem", "08_story_hero"],
                      copyOverrides: { "01_hero": { headline: "We train ambitious people\nto ship with AI.", accent: "with AI" } },
                    },
                  },
                  dryRun: { summary: "Inspect resolved body without spending credit", value: { batchId: "warm_analog", dryRun: true } },
                },
              },
            },
          },
          responses: { "200": { description: "OK" }, "404": { description: "Unknown id" }, "422": { description: "Validation failed" } },
        },
      },
      "/api/public/jobs": {
        get: {
          tags: ["Jobs"],
          summary: "List recent API runs (filter by kind / status / source)",
          parameters: [
            { name: "limit", in: "query", required: false, schema: { type: "integer", minimum: 1, maximum: 100, default: 25 } },
            { name: "kind", in: "query", required: false, schema: { type: "string", enum: ["generate", "carousel", "replicate", "recompose"] } },
            { name: "status", in: "query", required: false, schema: { type: "string", enum: ["queued", "running", "succeeded", "failed"] } },
            { name: "source", in: "query", required: false, schema: { type: "string" } },
            { name: "before", in: "query", required: false, schema: { type: "string", format: "date-time" } },
            { name: "slim", in: "query", required: false, schema: { type: "integer", enum: [0, 1] }, description: "1 = omit input/result payloads." },
          ],
          responses: { "200": { description: "OK" } },
        },
      },
      "/api/public/jobs/{id}": {
        get: {
          tags: ["Jobs"],
          summary: "Fetch the persisted status + result of a previous API run",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: {
            "200": {
              description: "OK",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: { ok: { type: "boolean" }, job: { $ref: "#/components/schemas/Job" } },
                  },
                },
              },
            },
            "404": { description: "Not found" },
          },
        },
      },
    },
  };
}

export const Route = createFileRoute("/api/public/openapi.json")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const origin = `${url.protocol}//${url.host}`;
        const spec = buildSpec(origin);
        return new Response(JSON.stringify(spec, null, 2), {
          status: 200,
          headers: { "Content-Type": "application/json", ...CORS },
        });
      },
    },
  },
});

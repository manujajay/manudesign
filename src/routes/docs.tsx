import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ASPECTS,
  MARKETING_STYLE_IDS,
  STYLE_PRESETS,
  OVERLAY_POSITIONS,
} from "@/lib/generate.core";
import { COMPOSE_TEMPLATES, COMPOSE_TEMPLATE_DESCRIPTIONS } from "@/lib/composers";
import {
  LAYOUT_PRESETS,
  CAROUSEL_PRESETS,
  buildCarouselBody,
} from "@/lib/template-presets";
import assetsJson from "@/data/assets.json";

export const Route = createFileRoute("/docs")({
  component: DocsPage,
  head: () => ({
    meta: [
      { title: "API Docs — Manu Design" },
      { name: "description", content: "REST API reference for Manu Design generation." },
    ],
  }),
});

// IMPORTANT: use the custom domain. The *.lovable.app host 302-redirects to
// this domain, and HTTP clients drop POST bodies across redirects — Mavey
// then sees the landing-page HTML instead of JSON.
const BASE = "https://manudesign.theaiinternship.com";

function DocsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-6 py-6">
        <Link to="/" className="font-semibold tracking-tight">
          Manu Design
        </Link>
        <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← Home
        </Link>
      </header>

      <main className="mx-auto max-w-3xl space-y-14 px-6 py-12">
        <section>
          <h1 className="text-4xl font-semibold tracking-tight">API Documentation</h1>
          <p className="mt-3 text-muted-foreground">
            Public REST endpoints for generating brand assets, editing text on existing
            assets, QA-checking compositions, and replicating the canonical archive.
            Designed for agent callers (Mavey / Hermes).
          </p>
        </section>

        <section className="space-y-4 rounded-lg border-2 border-primary/40 bg-primary/5 p-5">
          <div>
            <h2 className="text-xl font-semibold">Brand text overlays — start here</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              <strong>By default you almost always want text on the image.</strong>{" "}
              <code>/generate</code> without a <code>compose</code> block returns a bare
              AI image — useful as raw stock, but not a finished marketing asset. To get
              the archive look (brand mark, eyebrow tag, sans+italic-serif headline, sub,
              CTA, footer URL all burned in), always send a <code>compose</code> block.
              Every field below has a brand-compliant default, so you can pass as little
              as <code>headline</code> + <code>accent</code> and still get on-brand output.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold">Locked brand defaults (don't override unless asked)</h3>
            <FieldTable
              rows={{
                "Brand mark": "'the/' (italic Instrument Serif) + 'AI INTERNSHIP' (Inter 600, tracked +0.18em). Override via compose.copy.brandLead / brandLabel.",
                "Headline font": "Inter 700, -0.02em tracking, auto-sized to fit the canvas width.",
                "Accent font": "Instrument Serif Italic 400 — rendered inline inside the headline wherever the `accent` substring matches (case-insensitive).",
                "Light theme color": "text #0B1230, accent #5B6BFF, CTA bg #0B1230 / fg #F4F0E6 (templates ending in _light)",
                "Dark theme color": "text #FFFFFF, accent #B8C0FF, CTA bg #3A45D8 (templates ending in _dark)",
                "Fonts embedded": "Inter 700 + Instrument Serif Italic ship as base64 woff2 inside the SVG — rasterisation is pixel-stable across any environment. Verify via GET /health.",
              }}
            />
          </div>

          <div>
            <h3 className="text-sm font-semibold">Pick a template by intent</h3>
            <FieldTable
              rows={{
                hero_light: "Opening / brand intro on a soft light scene. Eyebrow + big headline + sub + footer URL. (1080×1350)",
                problem_dark: "Tension / problem framing on a moody dark scene. Same structure as hero_light. (1080×1350)",
                modules_grid: "3-step explainer at the bottom of a light scene. Requires `steps: [{num,title,sub}, …]`. (1080×1350)",
                cta_light: "Closer with a tappable CTA pill. Set `ctaLabel` (e.g. 'Book a discovery call'). (1080×1350)",
                stat_card: "Oversized stat (e.g. '10K+ professionals trained'). Use a short `headline` + italic `accent` substring + descriptive `sub`. (1080×1350)",
                trusted_by: "Logo-wall slide. `headline` is the social-proof line, `sub` is the company list (e.g. 'Google · Amazon · MIT'). (1080×1080)",
                quote_card: "Pull-quote on a warm dark scene. `headline` is the quoted line (with quotes), `sub` is the attribution (e.g. '— Engineering Lead, Capital One'). (1080×1080)",
                story_dark: "9:16 vertical story cover, dark. Big headline + optional CTA. (1080×1920)",
                story_light: "9:16 vertical story cover, light. Big headline + optional CTA. (1080×1920)",
                linkedin_wide: "LinkedIn banner. Left-aligned headline, sub, CTA pill, footer URL. (1200×628, set `aspect: '16:9'` or omit if archive replica)",
              }}
            />
          </div>

          <div className="rounded-md border border-primary/30 bg-background/60 p-3">
            <h3 className="text-sm font-semibold">Archive replication is automatic</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              When <code>marketingStyle</code> is <code>"warm-analog-film"</code> or{" "}
              <code>"editorial-chromatic"</code> and you don't override <code>provider</code>{" "}
              / <code>model</code>, the API mirrors the exact recipe used to shoot{" "}
              <code>src/data/assets.json</code>: provider <code>fal-seedream</code>, model{" "}
              <code>fal-ai/bytedance/seedream/v4/text-to-image</code>, the archive{" "}
              base prompt ("Editorial fine-art photograph for a premium AI education brand…
              Absolutely no text, no letters, no logos…") is appended, the marketing style
              clause is moved to the front, and a per-template typography-space hint
              ("Large empty area in the upper-left third…") is injected based on{" "}
              <code>compose.template</code>. This is what makes the background actually
              leave room for the headline instead of rendering a face under your text.
              Set <code>provider</code> / <code>model</code> explicitly to opt out.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold">Minimum brand-compliant call</h3>
            <p className="text-xs text-muted-foreground">
              Only <code>headline</code> is required inside <code>copy</code>. Everything
              else falls back to brand defaults. <code>accent</code> must be a literal
              substring of <code>headline</code> — that's the part rendered italic-serif inline.
            </p>
            <Pre>{`curl -X POST ${BASE}/api/public/generate \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "prompt": "Founder against soft window light, holding a notebook",
    "stylePreset": "analog",
    "marketingStyle": "warm-analog-film",
    "aspect": "4:5",
    "renderPng": true,
    "compose": {
      "template": "hero_light",
      "copy": {
        "eyebrow": "Training the AI-native workforce",
        "headline": "We train ambitious people to build with AI.",
        "accent": "with AI",
        "sub": "Custom programs built around your stack, your goals, and your team.",
        "footerUrl": "theaiinternship.com"
      }
    }
  }'`}</Pre>
            <p className="text-xs text-muted-foreground">
              → response includes <code>composed.pngDataUrl</code> (full base64 PNG) and
              <code>composed.svg</code>. Iterate the text for free via{" "}
              <code>POST /recompose</code> with <code>bgImageUrl</code> set to the original{" "}
              <code>media</code> URL.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold">What's customizable per call</h3>
            <FieldTable
              rows={{
                "compose.copy.headline": "Required. ≤200 chars. Use \\n for line breaks. Auto-sized to fit.",
                "compose.copy.accent": "Optional but recommended — substring of headline rendered italic-serif.",
                "compose.copy.eyebrow": "Optional small uppercase tag with dash. ≤60 chars.",
                "compose.copy.sub": "Optional supporting line. ≤240 chars (≤140 is safe — /qa flags longer).",
                "compose.copy.ctaLabel": "Optional CTA pill text (cta_light + story_* only). ≤40 chars.",
                "compose.copy.footerUrl": "Optional footer URL line. ≤80 chars.",
                "compose.copy.steps": "Required for modules_grid: [{num,title,sub?}, …] up to 4 items.",
                "compose.copy.brandLead": "Override brand-mark lead (default 'the/'). ≤20 chars.",
                "compose.copy.brandLabel": "Override brand-mark label (default 'AI INTERNSHIP'). ≤40 chars.",
                "compose.template": "Switch template — see table above.",
                "aspect": "4:5 (default) | 1:1 | 16:9 | 9:16 | 3:4. story_* templates assume 9:16.",
                "renderPng": "true → server returns composed.pngDataUrl (base64). Adds ~300–600 ms.",
              }}
            />
            <p className="text-xs text-muted-foreground">
              Want to fully off-brand? Pass <code>brandLead</code>/<code>brandLabel</code> to swap the
              wordmark, or use the legacy single-element <code>overlay</code> block (documented
              below) for total typographic freedom. Pre-flight any composition for free with{" "}
              <code>POST /qa</code> — it checks fonts, accent-in-headline, and width fit.
            </p>
          </div>
        </section>

        <section className="space-y-4 rounded-lg border border-border bg-card/40 p-5">
          <div>
            <h2 className="text-xl font-semibold">Text settings — full feature index</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Everything the API exposes for controlling the text layer on a slide.
              Text is rendered <strong>by default on every call</strong> via{" "}
              <code>autoCompose</code>; the controls below let you inspect, tweak,
              and iterate without regenerating the image.
            </p>
          </div>
          <FieldTable
            rows={{
              "autoCompose (on by default)":
                "POST /generate with no `compose` block still returns a text-rendered slide. Template is inferred from aspect + role; headline pulled from roleDescription → prompt → role. Set `autoCompose: false` to get a bare image.",
              "autoComposeTheme":
                "Force light/dark on the auto-built slide ('auto' | 'light' | 'dark'). 'auto' picks dark for warm-analog-film, problem/night/noir roles, or vertical 9:16 stories.",
              "compose.copy (full control)":
                "Pass any subset — headline, accent (italic-serif substring), eyebrow, sub, ctaLabel, footerUrl, brandLead, brandLabel, steps[]. Every field has a brand-compliant default.",
              "Layout presets (consistent typography)":
                "GET /api/public/presets returns per-template typography metrics (pad, headline/sub size ranges, max lines, fonts) + named carousel sequences with ready-to-POST bodies. Same metrics power the auto-fit pass below.",
              "Auto bleed / overflow checker":
                "Every render runs a measurement pass: wraps each text block at template-specific widths, auto-shrinks font sizes within the preset range, truncates eyebrow/footerUrl with `…` if too wide, flags vertical/horizontal bleed. Adjustments + violations are surfaced on `report.layoutFit` (QA) and `composed.layoutFit` (generate).",
              "Text-only update (no AI spend)":
                "POST /api/public/recompose with `jobId` + `copyPatch` re-renders the SVG/PNG over the same background. ~300 ms, no model credits. Iterate copy as many times as you like.",
              "AutoCompose debug trace":
                "Response includes `composed.autoComposeTrace` explaining why each field was chosen — template rule, dark signals detected, headline/eyebrow source (roleDescription vs. prompt vs. role), truncation flags. Mirrored in the Compose Editor UI.",
              "Compose Editor UI (/compose-editor)":
                "Authenticated in-app editor: paste a jobId, inspect the auto-filled template + copy + theme, tweak any field, preview the new SVG/PNG instantly, and read the AutoCompose Debug panel that explains each decision. Use it to spot why text differs from the archive before re-running.",
              "Pre-flight QA":
                "POST /api/public/qa runs the full layout-fit + accent + font-embed checks without spending model credits. Returns `report.layoutFit.plan` (wrapped lines, final sizes), `report.layoutFit.adjustments` (what the fitter changed), warnings, and errors.",
              "bestOf auto-pick":
                "Set `bestOf: 2..4` on /generate or per slide on /carousel to generate N variants and auto-select the one with the fewest QA issues (errors → warnings → headline overflow).",
            }}
          />
        </section>

        <section className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold">Restored template schemas</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Full parameter contract for the four archive-era templates that were recovered
              (<code>stat_card</code>, <code>trusted_by</code>, <code>quote_card</code>,{" "}
              <code>linkedin_wide</code>). Each lists required fields, optional fields with
              their defaults, allowed values, and rendering specifics so you can reproduce
              the original archive look 1:1. Live machine-readable version:{" "}
              <code>GET /api/public/templates</code>.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold"><code>stat_card</code> — oversized stat (1080×1350)</h3>
            <FieldTable
              rows={{
                "compose.template": "literal: 'stat_card'",
                "compose.copy.headline": "REQUIRED. string ≤200. First whitespace-separated token renders huge (HEAD_SIZE_BASE 180px, max 3 lines, auto-shrunk to fit); remaining tokens render italic-serif underneath. e.g. '10K+ professionals trained'.",
                "compose.copy.accent": "optional substring of headline rendered italic-serif inline (case-insensitive).",
                "compose.copy.eyebrow": "optional ≤60 chars — small uppercase tag with leading dash.",
                "compose.copy.sub": "optional ≤240 chars — caption beneath the stat.",
                "compose.copy.footerUrl": "optional ≤80 chars — bottom-right URL line.",
                "compose.copy.brandLead": "default 'the/' (italic serif). ≤20 chars.",
                "compose.copy.brandLabel": "default 'AI INTERNSHIP' (Inter 600, tracked +0.18em). ≤40 chars.",
                aspect: "default '4:5' (1080×1350). Allowed: 4:5 | 1:1 | 16:9 | 9:16 | 3:4.",
                theme: "light (text #0B1230, accent #5B6BFF). Auto-applied.",
              }}
            />
          </div>

          <div>
            <h3 className="text-sm font-semibold"><code>trusted_by</code> — logo-wall / social proof (1080×1080)</h3>
            <FieldTable
              rows={{
                "compose.template": "literal: 'trusted_by'",
                "compose.copy.headline": "REQUIRED. string ≤200. The social-proof line, e.g. 'Trusted by teams shipping with AI'. HEAD_SIZE_BASE 88px, max 2 lines.",
                "compose.copy.sub": "optional ≤240 chars — the company list, typically interpunct-separated, e.g. 'Google · Amazon · MIT · Capital One'.",
                "compose.copy.eyebrow": "optional ≤60 chars — uppercase tag.",
                "compose.copy.footerUrl": "optional ≤80 chars.",
                "compose.copy.brandLead": "default 'the/'.",
                "compose.copy.brandLabel": "default 'AI INTERNSHIP'.",
                "compose.copy.accent": "NOT USED by this template (ignored if provided).",
                "compose.copy.ctaLabel": "NOT USED by this template (ignored if provided).",
                aspect: "default '1:1' (1080×1080).",
                theme: "light.",
              }}
            />
          </div>

          <div>
            <h3 className="text-sm font-semibold"><code>quote_card</code> — pull-quote on warm dark scene (1080×1080)</h3>
            <FieldTable
              rows={{
                "compose.template": "literal: 'quote_card'",
                "compose.copy.headline": "REQUIRED. string ≤200. The quoted line, typically wrapped in curly quotes (“…”). HEAD_SIZE_BASE 88px, max 2 lines, auto-shrunk.",
                "compose.copy.sub": "optional ≤240 chars — attribution, conventionally prefixed '— ', e.g. '— Engineering Lead, Capital One'.",
                "compose.copy.accent": "optional italic-serif substring of headline.",
                "compose.copy.eyebrow": "optional ≤60 chars.",
                "compose.copy.footerUrl": "optional ≤80 chars.",
                "compose.copy.brandLead": "default 'the/'.",
                "compose.copy.brandLabel": "default 'AI INTERNSHIP'.",
                aspect: "default '1:1' (1080×1080).",
                theme: "DARK by default (overrides the _light/_dark suffix rule). Text #FFFFFF, accent #B8C0FF. Pair with marketingStyle 'warm-analog-film' for the archive look.",
              }}
            />
          </div>

          <div>
            <h3 className="text-sm font-semibold"><code>linkedin_wide</code> — LinkedIn banner (1200×628)</h3>
            <FieldTable
              rows={{
                "compose.template": "literal: 'linkedin_wide'",
                "compose.copy.headline": "REQUIRED. string ≤200. Left-aligned. HEAD_SIZE_BASE 72px (smaller because canvas is short), max 2 lines.",
                "compose.copy.sub": "optional ≤240 chars — supporting line below headline.",
                "compose.copy.ctaLabel": "optional ≤40 chars — renders as CTA pill (e.g. 'Apply now').",
                "compose.copy.accent": "optional italic-serif substring of headline.",
                "compose.copy.eyebrow": "optional ≤60 chars — small uppercase tag.",
                "compose.copy.footerUrl": "optional ≤80 chars — bottom-left.",
                "compose.copy.brandLead": "default 'the/'.",
                "compose.copy.brandLabel": "default 'AI INTERNSHIP'.",
                aspect: "default '16:9' (1200×628 — banner-tuned, PAD 56). Omit or pass '16:9'. Other aspects will render but break LinkedIn safe-area.",
                theme: "light.",
              }}
            />
          </div>

          <p className="text-xs text-muted-foreground">
            All four templates accept the same top-level <code>/generate</code> fields as the
            originals: <code>prompt</code>, <code>stylePreset</code>, <code>marketingStyle</code>,{" "}
            <code>provider</code>, <code>model</code>, <code>aspect</code>,{" "}
            <code>referenceImages</code>, <code>renderPng</code>, <code>bestOf</code>,{" "}
            <code>bundleZip</code>, <code>debug</code>. To reproduce a specific archive item
            verbatim, fetch its ready-to-POST body from{" "}
            <code>GET /api/public/templates/history?id=&lt;archiveId&gt;</code>.
          </p>
        </section>

        <TemplateExamplesSection />

        <section>
          <h2 className="text-xl font-semibold">Endpoint map</h2>
          <Pre>{`GET   /api/public/discover         # public — one-shot agent tour: every style, template, archive id, example payload
GET   /api/public/health           # public — provider + font status
GET   /api/public/openapi.json     # public — OpenAPI 3.1 spec (Postman / LLM tools)
GET   /api/public/docs             # public — Swagger UI for the spec above
GET   /api/public/templates        # public — list compose templates + sample copy
GET   /api/public/presets          # public — layout presets per template + carousel sequences
GET   /api/public/archive          # public — every archive asset + ready-to-POST body
GET   /api/public/archive?id=…     # public — single archive item
GET   /api/public/jobs            # auth — list recent runs (history). Filters: ?kind=&status=&source=&before=&limit=&slim=
GET   /api/public/jobs/{id}        # auth — fetch the persisted result of any prior run (every POST returns a jobId)
POST  /api/public/upload           # auth — upload a reference/background image, get a public URL
POST  /api/public/variants         # auth — expand a seed prompt into N prompts
POST  /api/public/generate         # auth — full generation (AI image/video + compose). Supports debug + bestOf + referenceImages
POST  /api/public/carousel         # auth — generate a multi-slide carousel in one call
POST  /api/public/recompose        # auth — text-only edit over an existing image (no AI spend)
POST  /api/public/replicate        # auth — clone an archive item + apply overrides + run
POST  /api/public/qa               # auth — structural QA of a composition (fonts, fit, accent)`}</Pre>

          <div className="mt-6 space-y-3 rounded-md border border-primary/30 bg-primary/5 p-4">
            <h3 className="text-sm font-semibold">Reference images (multimodal)</h3>
            <p className="text-xs text-muted-foreground">
              Pass <code>referenceImages: [url, …]</code> on <code>/generate</code> or per-slide on <code>/carousel</code> (max 6).
              Gemini sends them as <code>image_url</code> parts in the multimodal user message; Seedream auto-switches to
              the <code>seedream/v4/edit</code> image-to-image model. Use this when forwarding a WhatsApp photo + prompt
              from Hermes — the photo becomes the visual reference and the prompt drives the styling.
            </p>
            <Pre>{`POST /api/public/generate
{
  "prompt": "make this person into an editorial hero portrait, period film, dusk light",
  "referenceImages": ["https://…/whatsapp-photo.jpg"],
  "marketingStyle": "warm-analog-film",
  "compose": { "template": "hero_light", "copy": { "headline": "Built different." } }
}`}</Pre>
          </div>

          <div className="mt-6 space-y-3 rounded-md border border-primary/30 bg-primary/5 p-4">
            <h3 className="text-sm font-semibold">Async job tracking</h3>
            <p className="text-xs text-muted-foreground">
              Every successful POST to <code>/generate</code>, <code>/carousel</code>, and <code>/replicate</code> writes a
              row to a persistent jobs store and returns <code>jobId</code> in the response. Fetch the full result
              again later (share with a teammate, hand off to a chat bot, retry queue) via{" "}
              <code>GET /api/public/jobs/{`{id}`}</code> — no need to re-run the model.
            </p>
            <Pre>{`GET /api/public/jobs/9f1c…  →  { ok: true, job: {
  id, kind: "generate", status: "succeeded",
  progress: 100, result: { … same shape as /generate … },
  total_ms, created_at, finished_at
} }

# Browse history — every run is queryable, pipe an id straight into /recompose
GET /api/public/jobs?kind=generate&status=succeeded&limit=25
  →  { ok: true, count, jobs: [{ id, kind, status, input, result, … }], nextBefore }

# Edit text of a previous slide without re-running the model
POST /api/public/recompose  { "jobId": "9f1c…", "copyPatch": { "headline": "New line" } }`}</Pre>
          </div>

          <div className="mt-6 space-y-3 rounded-md border border-primary/30 bg-primary/5 p-4">
            <h3 className="text-sm font-semibold">Debug mode</h3>
            <p className="text-xs text-muted-foreground">
              Set <code>"debug": true</code> on <code>/generate</code> (or{" "}
              <code>/carousel</code>) to get a <code>debug</code> object back with the
              resolved provider/model, the exact <code>composedPrompt</code>, the
              per-template <code>typographyHint</code> that was injected, the marketing
              clause + negative prompt, and the full QA analysis for the request — useful
              for diagnosing why a slide isn't matching the archive.
            </p>
            <Pre>{`debug: {
  resolvedProvider: "fal-seedream",
  resolvedModel: "fal-ai/bytedance/seedream/v4/text-to-image",
  composedPrompt: "...",
  typographyHint: "Large empty area in the upper-left third of the frame for typography. ...",
  archiveReplication: true,
  marketingClause: "...",
  negativePrompt: "...",
  styleClause: "...",
  qa: { ok, fontsEmbedded, accent, headline, canvas, warnings, errors },
  variantCount: 3,
  chosenVariantIndex: 1
}`}</Pre>
          </div>

          <div className="mt-3 space-y-3 rounded-md border border-primary/30 bg-primary/5 p-4">
            <h3 className="text-sm font-semibold">Auto-pick best output (<code>bestOf</code>)</h3>
            <p className="text-xs text-muted-foreground">
              Set <code>"bestOf": 2..4</code> on <code>/generate</code> or per slide on{" "}
              <code>/carousel</code>. The server generates N image variants in parallel,
              composes each, runs QA, and picks the lowest-scoring variant (errors → warnings
              → headline overflow). All variants come back on <code>variants[]</code> with
              their score and QA so you can override the pick. Costs N× the model spend.
              Ignored for <code>mediaType: "video"</code> and <code>bgImageUrl</code>{" "}
              passthrough.
            </p>
          </div>

          <div className="mt-3 space-y-3 rounded-md border border-primary/30 bg-primary/5 p-4">
            <h3 className="text-sm font-semibold">Carousel — <code>POST /api/public/carousel</code></h3>
            <p className="text-xs text-muted-foreground">
              Generate a multi-slide carousel in one call. Top-level fields (<code>prompt</code>,{" "}
              <code>marketingStyle</code>, <code>stylePreset</code>, <code>aspect</code>,{" "}
              <code>provider</code>, <code>model</code>, <code>renderPng</code>,{" "}
              <code>bestOf</code>, <code>debug</code>) are the shared defaults; each entry in{" "}
              <code>slides[]</code> supplies its own <code>compose</code> and may override{" "}
              <code>prompt</code>, <code>aspect</code>, <code>bgImageUrl</code>, or{" "}
              <code>bestOf</code>. Up to 10 slides per request. Slides run sequentially and
              partial failures come back on <code>errors[]</code> without dropping
              successful slides.
            </p>
            <Pre>{`curl -X POST ${BASE}/api/public/carousel \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "marketingStyle": "warm-analog-film",
    "stylePreset": "analog",
    "aspect": "4:5",
    "renderPng": true,
    "bestOf": 2,
    "slides": [
      {
        "prompt": "Founder against soft window light, holding a notebook",
        "compose": { "template": "hero_light", "copy": {
          "eyebrow": "Training the AI-native workforce",
          "headline": "We train ambitious people to build with AI.",
          "accent": "with AI",
          "footerUrl": "theaiinternship.com"
        }}
      },
      {
        "prompt": "Dim moody studio, hands on a laptop, single key light",
        "compose": { "template": "problem_dark", "copy": {
          "eyebrow": "The gap",
          "headline": "Most teams can't ship with AI.",
          "accent": "ship",
          "sub": "Courses teach syntax. We train shipping."
        }}
      },
      {
        "prompt": "Bright workshop, warm afternoon, soft palette",
        "compose": { "template": "cta_light", "copy": {
          "headline": "Build with us.",
          "accent": "with us",
          "ctaLabel": "Apply now",
          "footerUrl": "theaiinternship.com"
        }}
      }
    ]
  }'`}</Pre>
            <p className="text-xs text-muted-foreground">
              → response: <code>{`{ ok, slideCount, successCount, slides: [...], archive, errors?, timing }`}</code>.
              Each <code>slides[i]</code> has the same shape as <code>POST /generate</code>{" "}
              (<code>media</code>, <code>composed</code>, <code>variants</code>, <code>debug</code>, etc.).
            </p>
            <p className="text-xs text-muted-foreground">
              <strong>archive.url</strong> is a single <code>.zip</code> with every slide's
              full-resolution PNG, the SVG overlay, per-slide manifests, and a top-level{" "}
              <code>manifest.json</code>. Forward this link through WhatsApp / Slack / email
              when image quality matters — chat clients re-compress raw images but pass
              <code>.zip</code> through untouched. Disable with <code>{`"bundleZip": false`}</code>.
            </p>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Authentication</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            All <code>POST /api/public/*</code> endpoints require a bearer token. The
            three <code>GET</code> endpoints are open so agents can discover the surface.
          </p>
          <Pre>{`Authorization: Bearer $MAVEY_API_KEY
Content-Type: application/json`}</Pre>
        </section>

        <section className="rounded-lg border border-border bg-muted/30 p-4 text-sm">
          <h2 className="font-semibold">Verified providers (last QA run)</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
            <li><code>lovable-gemini</code> · <code>google/gemini-2.5-flash-image</code> — image ✓</li>
            <li><code>fal-seedream</code> · <code>fal-ai/bytedance/seedream/v4/text-to-image</code> — image ✓</li>
            <li><code>fal-ai/flux-pro/v1.1-ultra</code> — image ✓ (use with <code>provider: "fal-seedream"</code>)</li>
            <li>Video · <code>fal-ai/kling-video/v2.5-turbo/pro/text-to-video</code> — set <code>mediaType: "video"</code></li>
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            All six composer templates (<code>hero_light</code>, <code>problem_dark</code>,
            <code>modules_grid</code>, <code>cta_light</code>, <code>story_dark</code>,
            <code>story_light</code>) verified end-to-end with Seedream v4 +
            <code>editorial-chromatic</code> / <code>warm-analog-film</code>.
            Inter 700 + Instrument Serif Italic are embedded as base64 woff2 inside the SVG
            so PNG rasterisation is pixel-stable across environments — verify with{" "}
            <code>GET /api/public/health</code>.
          </p>
        </section>

        <Endpoint
          method="POST"
          path="/api/public/generate"
          summary="Generate a single image or video with optional text overlay config."
          body={{
            prompt:
              "string (1–500) — the visual concept. Required UNLESS bgImageUrl is provided.",
            bgImageUrl:
              "string url (optional) — when set, AI generation is SKIPPED and the composer re-texts this existing image. Use it to edit just the headline/CTA/sub without re-spending model credits.",
            role: "string (default: 'Hero')",
            roleDescription: "string (default: 'Primary marketing asset')",
            stylePreset: `enum: ${STYLE_PRESETS.join(" | ")}`,
            marketingStyle: `enum: ${MARKETING_STYLE_IDS.join(" | ")}`,
            aspect: `enum: ${ASPECTS.join(" | ")}`,
            provider: "enum: fal-seedream | lovable-gemini (default)",
            model: "string (default: google/gemini-2.5-flash-image)",
            mediaType: "enum: image (default) | video",
            overlay: "object (optional) — single-element text overlay (legacy)",
            compose: "object (optional) — full editorial template. See Composer below. When OMITTED and autoCompose=true, the server auto-builds a default compose block (template inferred from aspect, headline from roleDescription/prompt/role) so every response includes a text-rendered slide by default.",
            autoCompose:
              "boolean (default: true) — when no `compose` is provided, auto-build a default compose block so text is always rendered. Set false to get a bare image with no overlay.",
            autoComposeTheme:
              "enum: auto (default) | light | dark — forces theme on the auto-composed slide. 'auto' picks dark for warm-analog-film or roles matching /dark|problem|night|noir/, light otherwise.",
            renderPng:
              "boolean (default: true) — when true and compose is set (or auto-built), server rasterises the SVG to PNG and returns composed.pngDataUrl (base64). Adds ~300–600 ms. Set false to skip if you only need the SVG.",
            bestOf:
              "int 1–4 (default: 1) — generate N image variants in parallel; server auto-picks the best by QA score (errors → warnings → headline fit). All variants returned on variants[].",
            bundleZip:
              "boolean (default: true) — bundle the composed PNG + SVG + manifest into a single .zip and upload to public storage. The URL is returned on `archive.url` and is the recommended way to forward assets through WhatsApp / Slack / chat without quality loss (chat apps re-compress images but pass .zip through untouched).",
            debug:
              "boolean (default: false) — include a `debug` object on the response with resolvedProvider, resolvedModel, composedPrompt, typographyHint, archiveReplication, marketingClause, negativePrompt, styleClause, qa, variantCount, chosenVariantIndex.",
          }}
          response={{
            ok: "true",
            media: "string — URL to generated/passed-through image or video",
            kind: "'image' | 'video'",
            composedPrompt: "string — base prompt before motion hints",
            finalPrompt: "string — exact prompt sent to the model",
            aspect: "string — actual aspect used (marketingStyle may override)",
            composed:
              "object | null — when compose is set: { template, copy, svg, dataUrl (svg base64), pngDataUrl (when renderPng=true), layoutFit { plan, adjustments, adjustedCopy, violations[] } — what the auto-fit pass measured/changed, autoComposeTrace { template:{value,rule,inputs}, theme:{value,darkSignals,rule}, headline:{value,source,truncated}, eyebrow:{value,source} } — why each field was picked, error }",
            archive:
              "object | null — { url, path, bucket, size, fileCount } when bundleZip is true. `url` is a public direct-download link to a .zip containing the original PNG (no recompression), the SVG overlay, and manifest.json. Forward this to chat clients to preserve full quality.",
            settings:
              "object — { input, resolved: {styleClause, marketingClause, negativePrompt, motionHint, aspect, aspectOverridden, overlay, compose}, provider, model }",
            timing: "object — { startedAt, finishedAt, totalMs, providerMs }",
            logs: "array — [{ t: ms-since-start, level: 'info'|'warn'|'error', msg }]",
            generatedAt: "number — unix ms",
          }}
          curl={`curl -X POST ${BASE}/api/public/generate \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "prompt": "Founder portrait against soft window light, holding notebook",
    "stylePreset": "editorial",
    "marketingStyle": "bartlett-editorial",
    "aspect": "4:5",
    "mediaType": "image",
    "overlay": {
      "enabled": true,
      "text": "Built in public",
      "fontFamily": "Instrument Serif",
      "weight": 800,
      "sizePct": 8,
      "color": "#ffffff",
      "bgColor": "transparent",
      "position": "bottom-left",
      "paddingPct": 5,
      "uppercase": false,
      "align": "left",
      "maxWidthPct": 70
    }
  }'`}
        />

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-xl font-semibold">Composer (finished editorial slides)</h2>
          <p className="text-sm text-muted-foreground">
            Pass a <code>compose</code> block to get a ready-to-post slide with brand mark,
            eyebrow tag, sans + italic-serif headline, sub, optional CTA pill, and footer URL —
            burned onto the generated background. Response gains a <code>composed</code> field
            with <code>svg</code> (markup) and <code>dataUrl</code> (base64 data URI). Convert
            SVG → PNG with one line of ImageMagick: <code>magick slide.svg slide.png</code>.
          </p>
          <Pre>{`"compose": {
  "template": "problem_dark",   // hero_light | problem_dark | modules_grid | cta_light | story_dark | story_light
  "copy": {
    "brandLead": "the/",                // default "the/"
    "brandLabel": "AI INTERNSHIP",      // default "AI INTERNSHIP"
    "eyebrow": "The problem",           // small uppercase tag with dash
    "headline": "Most teams are stuck\\nabout AI.",  // use \\n for line breaks
    "accent": "talking",                // rendered italic-serif inside the headline
    "sub": "We get them shipping in weeks, not quarters.",
    "footerUrl": "theaiinternship.com",
    "ctaLabel": "theaiinternship.com",  // adds CTA pill (cta_light, story_*)
    "steps": [                          // for modules_grid only
      { "num": "01", "title": "Assess", "sub": "Map team gaps" },
      { "num": "02", "title": "Build",  "sub": "Hands-on with your codebase" },
      { "num": "03", "title": "Ship",   "sub": "Production AI in weeks" }
    ]
  }
}`}</Pre>
          <p className="text-xs text-muted-foreground">
            Templates ending in <code>_dark</code> use white text + lavender accent; <code>_light</code> use
            deep-navy text + indigo accent. <code>story_*</code> templates assume 9:16; others use the request's
            <code>aspect</code> (4:5 default). Aspect is also overridden by <code>marketingStyle</code> when set.
          </p>
        </section>

        <section className="space-y-4 border-t border-border pt-8">
          <h2 className="text-xl font-semibold">How to use typography presets</h2>
          <p className="text-sm text-muted-foreground">
            <code>GET /api/public/presets</code> is the single source of truth
            for the typography (padding, headline/sub size ranges, max lines,
            fonts) that the renderer's auto-fit pass will actually apply. Use
            it to pick a layout, paste the sample copy, and ship consistent
            overlays without trial-and-error sizing.
          </p>

          <div className="rounded-md border border-border bg-card/40 p-3 text-sm">
            <p className="font-medium">Recommended workflow</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-muted-foreground">
              <li>
                <code>GET /api/public/presets</code> → read{" "}
                <code>layoutPresets[]</code> (single slides) and{" "}
                <code>carouselPresets[]</code> (multi-slide sequences).
              </li>
              <li>
                Pick a <code>layoutPreset.id</code> matching your slot
                (hero, story, quote, LinkedIn wide…). It tells you the
                <code> template</code>, <code>aspect</code>,{" "}
                <code>canvas</code>, and the <code>typography</code> block
                (<code>baseHeadPx → minHeadPx</code>, <code>headMaxLines</code>,
                etc.) the auto-fit pass will use.
              </li>
              <li>
                Replace <code>sampleCopy</code> fields with your own
                (<code>headline</code>, <code>eyebrow</code>, <code>sub</code>,{" "}
                <code>cta</code>, <code>footerUrl</code>) — keep them within
                the per-line / max-line budgets shown below so no shrinking
                or truncation happens.
              </li>
              <li>
                POST the preset body to <code>/api/public/generate</code>
                (single) or pick a <code>carouselPreset</code> and POST its
                pre-built <code>body</code> to{" "}
                <code>/api/public/carousel</code> (multi-slide).
              </li>
              <li>
                Inspect <code>composed.layoutFit</code> in the response —{" "}
                <code>adjustments</code> lists any shrink/truncate the fitter
                applied. If you see them, shorten copy or pick a roomier
                preset.
              </li>
            </ol>
          </div>

          <div className="rounded-md border border-border bg-card/40 p-3 text-sm">
            <p className="font-medium">How carousel presets map to templates &amp; aspects</p>
            <p className="mt-2 text-xs text-muted-foreground">
              Each <code>carouselPreset</code> defines shared{" "}
              <code>defaults</code> (a single <code>aspect</code>,{" "}
              <code>role</code>, <code>stylePreset</code>,{" "}
              <code>marketingStyle</code>) applied to every slide, plus an
              ordered <code>slides[]</code> array. Every slide references a{" "}
              <code>layoutPreset.id</code> — so the carousel is literally a
              sequence of layout presets sharing one aesthetic. The{" "}
              <code>buildCarouselBody()</code> output you see below is the
              expansion: top-level shared fields + a <code>slides[]</code> array
              where each slide carries its own <code>template</code> +{" "}
              <code>copy</code> resolved from its layout preset.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Rule of thumb: all slides in a carousel share one{" "}
              <code>aspect</code> (e.g. <code>9:16</code> for story sequences,
              <code> 4:5</code> for feed/LinkedIn). The preset names encode
              this — <code>story-vertical-3</code> chains 9:16 story templates,
              <code> linkedin-pitch-5</code> chains 4:5 wide templates. Don't
              mix aspects across slides; pick a different carousel preset
              instead.
            </p>
          </div>

          <div className="rounded-md border border-border bg-card/40 p-3 text-sm">
            <p className="font-medium">Per-template copy budgets (at a glance)</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Stay under these limits to avoid auto-shrink / truncation. Full
              numbers per preset are in the list below and in{" "}
              <code>GET /api/public/presets</code>.
            </p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-1 pr-3">preset</th>
                    <th className="py-1 pr-3">aspect</th>
                    <th className="py-1 pr-3">headline (px → min · max lines)</th>
                    <th className="py-1 pr-3">sub (px → min · max lines)</th>
                    <th className="py-1 pr-3">pad</th>
                  </tr>
                </thead>
                <tbody>
                  {LAYOUT_PRESETS.map((p) => (
                    <tr key={p.id} className="border-t border-border/60">
                      <td className="py-1 pr-3 font-mono">{p.id}</td>
                      <td className="py-1 pr-3">{p.aspect}</td>
                      <td className="py-1 pr-3">
                        {p.typography.baseHeadPx}→{p.typography.minHeadPx} · {p.typography.headMaxLines}
                      </td>
                      <td className="py-1 pr-3">
                        {p.typography.baseSubPx}→{p.typography.minSubPx} · {p.typography.maxSubLines}
                      </td>
                      <td className="py-1 pr-3">{p.typography.pad}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Pre>{`# 1. discover presets
curl -s ${BASE}/api/public/presets | jq '.layoutPresets[].id, .carouselPresets[].id'

# 2. single slide — use a layout preset
curl -X POST ${BASE}/api/public/generate \\
  -H "Authorization: Bearer $MANU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d "$(curl -s ${BASE}/api/public/presets \\
        | jq '.layoutPresets[] | select(.id=="hero-square") |
              {role:"Hero", aspect:.aspect, renderPng:true,
               compose:{template:.template, copy:.sampleCopy}}')"

# 3. multi-slide — every carousel preset ships a ready-to-POST body
curl -X POST ${BASE}/api/public/carousel \\
  -H "Authorization: Bearer $MANU_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d "$(curl -s ${BASE}/api/public/presets \\
        | jq '.carouselPresets[] | select(.id=="linkedin-pitch-5") | .body')"`}</Pre>
        </section>

        <section className="space-y-4 border-t border-border pt-8">
          <h2 className="text-xl font-semibold">Layout presets (per-template typography)</h2>
          <p className="text-sm text-muted-foreground">
            Each preset bundles a <code>template</code> + <code>aspect</code> + the exact
            typography metrics the renderer will use (padding, headline/sub sizes, max
            lines, font families) plus a sample <code>copy</code> object. Use them to keep
            text overlays consistent across multiple assets without re-deriving sizes per
            slide. Fetch the full list (with carousel sequences) at{" "}
            <code>GET /api/public/presets</code>.
          </p>
          <div className="space-y-3">
            {LAYOUT_PRESETS.map((p) => {
              const body = {
                role: "Hero",
                roleDescription: p.description,
                stylePreset: "editorial",
                marketingStyle: "warm-analog-film",
                aspect: p.aspect,
                renderPng: true,
                compose: { template: p.template, copy: p.sampleCopy },
              };
              return (
                <details key={p.id} className="rounded-md border border-border bg-card/40 p-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    <span className="font-mono text-xs text-muted-foreground">{p.id}</span>
                    {" — "}
                    {p.label}
                  </summary>
                  <p className="mt-2 text-xs text-muted-foreground">{p.description}</p>
                  <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-3">
                    <div><b>template</b> <code>{p.template}</code></div>
                    <div><b>aspect</b> <code>{p.aspect}</code></div>
                    <div><b>canvas</b> {p.canvas.w}×{p.canvas.h}</div>
                    <div><b>pad</b> {p.typography.pad}px</div>
                    <div><b>headline</b> {p.typography.baseHeadPx}→{p.typography.minHeadPx}px · max {p.typography.headMaxLines} lines</div>
                    <div><b>sub</b> {p.typography.baseSubPx}→{p.typography.minSubPx}px · max {p.typography.maxSubLines} lines</div>
                    <div className="col-span-full"><b>headline font</b> <code className="text-[10px]">{p.typography.headlineFont}</code></div>
                    <div className="col-span-full"><b>accent font</b> <code className="text-[10px]">{p.typography.accentFont}</code></div>
                  </div>
                  <p className="mt-3 text-xs font-medium">POST <code>/api/public/generate</code> body</p>
                  <Pre>{JSON.stringify(body, null, 2)}</Pre>
                </details>
              );
            })}
          </div>

          <h3 className="mt-6 text-sm font-semibold">Carousel sequences</h3>
          <p className="text-xs text-muted-foreground">
            Pre-wired multi-slide posts. Each one chains the presets above with sensible
            shared defaults so an agent can ship a consistent carousel in one POST.
          </p>
          {CAROUSEL_PRESETS.map((c) => {
            const body = buildCarouselBody(c);
            return (
              <details key={c.id} className="rounded-md border border-border bg-card/40 p-3">
                <summary className="cursor-pointer text-sm font-medium">
                  <span className="font-mono text-xs text-muted-foreground">{c.id}</span>
                  {" — "}
                  {c.label}
                </summary>
                <p className="mt-2 text-xs text-muted-foreground">{c.description}</p>
                <p className="mt-2 text-xs">
                  Slides: {c.slides.map((s) => s.presetId).join(" → ")}
                </p>
                <p className="mt-3 text-xs font-medium">POST <code>/api/public/carousel</code> body</p>
                <Pre>{JSON.stringify(body, null, 2)}</Pre>
              </details>
            );
          })}
        </section>


        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-xl font-semibold">Text overlay schema (legacy, single element)</h2>
          <p className="text-sm text-muted-foreground">
            Pass <code>overlay</code> with any generate request. We echo the resolved overlay
            back in <code>settings.resolved.overlay</code> so your caller can rasterize it
            client-side (see helper below). All fields optional — defaults applied per field.
          </p>
          <FieldTable
            rows={{
              enabled: "boolean (default: false) — set true to render the overlay",
              text: "string (≤ 400 chars) — your headline / CTA",
              fontFamily:
                "string — e.g. 'Inter', 'Instrument Serif', 'Bebas Neue', 'Archivo Black'",
              weight: "400 | 600 | 800 | 900",
              italic: "boolean",
              sizePct: "number 1–40 — font size as % of image height",
              color: "string — hex (e.g. '#ffffff')",
              bgColor: "string — hex or 'transparent'",
              position: OVERLAY_POSITIONS.join(" | "),
              paddingPct: "number 0–20 — padding as % of image height",
              letterSpacing: "number -0.2–0.5 — em units",
              uppercase: "boolean",
              align: "'left' | 'center' | 'right'",
              maxWidthPct: "number 10–100 — wrap width as % of image width",
            }}
          />
          <h3 className="mt-4 text-sm font-semibold">Rendering the overlay (Node/browser)</h3>
          <p className="text-xs text-muted-foreground">
            The generated <code>media</code> URL is the raw image. Burn the overlay in with
            this canvas helper (works in browsers and Node via <code>node-canvas</code>):
          </p>
          <Pre>{`async function composeOverlay(imageUrl, o) {
  const img = await loadImage(imageUrl); // browser <img> or node-canvas loadImage
  const canvas = createCanvas(img.naturalWidth, img.naturalHeight);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  if (!o?.enabled || !o.text?.trim()) return canvas;

  const W = canvas.width, H = canvas.height;
  const pad = (o.paddingPct / 100) * H;
  const size = (o.sizePct / 100) * H;
  const maxW = (o.maxWidthPct / 100) * W;
  const text = o.uppercase ? o.text.toUpperCase() : o.text;
  ctx.font = \`\${o.italic ? 'italic ' : ''}\${o.weight} \${size}px "\${o.fontFamily}"\`;
  ctx.textBaseline = 'top';

  // wrap
  const lines = []; let cur = '';
  for (const w of text.split(/\\s+/)) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = t;
  }
  if (cur) lines.push(cur);
  const lh = size * 1.1, blockH = lines.length * lh;

  const [v, h] = o.position.split('-');
  let x = pad, y = pad;
  if (h === 'center') x = (W - maxW) / 2;
  if (h === 'right')  x = W - maxW - pad;
  if (v === 'middle') y = (H - blockH) / 2;
  if (v === 'bottom') y = H - blockH - pad;

  if (o.bgColor && o.bgColor !== 'transparent') {
    ctx.fillStyle = o.bgColor;
    ctx.fillRect(x - pad*0.4, y - pad*0.3, maxW + pad*0.8, blockH + pad*0.6);
  }
  ctx.fillStyle = o.color;
  for (let i = 0; i < lines.length; i++) {
    const m = ctx.measureText(lines[i]);
    let lx = x;
    if (o.align === 'center') lx = x + (maxW - m.width) / 2;
    if (o.align === 'right')  lx = x + maxW - m.width;
    ctx.fillText(lines[i], lx, y + i * lh);
  }
  return canvas;
}`}</Pre>
        </section>

        <Endpoint
          method="POST"
          path="/api/public/variants"
          summary="Expand a seed prompt into N distinct creative variants."
          body={{
            prompt: "string (2–500) — seed concept",
            count: "number (1–6, default: 4)",
          }}
          response={{
            ok: "true",
            variants: "string[] — N distinct prompt variants",
          }}
          curl={`curl -X POST ${BASE}/api/public/variants \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "prompt": "A founder shipping their first product", "count": 4 }'`}
        />

        <Endpoint
          method="GET"
          path="/api/public/archive"
          summary="Lists every canonical archive asset with the exact prompt, copy, template, and a ready-to-POST body for /api/public/generate. Pass ?id=01_hero for one."
          body={{ id: "string (optional query param) — e.g. ?id=02_problem" }}
          response={{
            ok: "true",
            count: "number — total items (when no id)",
            items: "array — [{ id, title, batch, composer, width, height, prompt, copy, generate }]",
            item: "object — single item when id is provided",
            "items[].generate":
              "object — drop straight into POST /api/public/generate. Uses provider=fal-seedream, exact prompt + compose.copy with italic-serif accent + renderPng:true.",
          }}
          curl={`# Replicate any archive asset in one round-trip:
ITEM=$(curl -sS "${BASE}/api/public/archive?id=01_hero" | jq -c '.item.generate')

curl -X POST ${BASE}/api/public/generate \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d "$ITEM"`}
        />

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-xl font-semibold">Text-only edit (no AI re-spend)</h2>
          <p className="text-sm text-muted-foreground">
            When the image is right but the copy needs a tweak, POST{" "}
            <code>/api/public/generate</code> with <code>bgImageUrl</code> set to the
            original asset URL plus a new <code>compose.copy</code>. AI generation is
            skipped — only the SVG/PNG composer runs. Re-text as many times as you like
            for free.
          </p>
          <Pre>{`curl -X POST ${BASE}/api/public/generate \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "bgImageUrl": "https://v3b.fal.media/files/.../hero.png",
    "aspect": "4:5",
    "renderPng": true,
    "compose": {
      "template": "hero_light",
      "copy": {
        "brandLead": "the/",
        "brandLabel": "AI INTERNSHIP",
        "eyebrow": "Training the AI-native workforce",
        "headline": "We train ambitious people to build with AI.",
        "accent": "with AI",
        "sub": "Custom programs built around your stack, your goals, and your team.",
        "footerUrl": "theaiinternship.com"
      }
    }
  }'`}</Pre>
          <p className="text-xs text-muted-foreground">
            <code>composed.pngDataUrl</code> is a full{" "}
            <code>data:image/png;base64,…</code> string — save as a PNG or post
            directly. <code>composed.svg</code> is also included if you prefer
            vector. The <code>accent</code> word must appear inside the{" "}
            <code>headline</code> (matched case-insensitively) — that's the part
            rendered in italic serif inline.
          </p>
        </section>

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-xl font-semibold">Replicate the full archive</h2>
          <p className="text-sm text-muted-foreground">
            One Bash loop regenerates every archive asset at archive quality.
          </p>
          <Pre>{`mkdir -p out
for ID in 01_hero 02_problem 04_modules 05_cta 08_story_hero 09_story_course; do
  BODY=$(curl -sS "${BASE}/api/public/archive?id=$ID" | jq -c '.item.generate')
  curl -sS -X POST ${BASE}/api/public/generate \\
    -H "Authorization: Bearer $MAVEY_API_KEY" \\
    -H "Content-Type: application/json" \\
    -d "$BODY" \\
  | jq -r '.composed.pngDataUrl' | sed 's|data:image/png;base64,||' \\
  | base64 -d > out/$ID.png
  echo "wrote out/$ID.png"
done`}</Pre>
        </section>

        <Endpoint
          method="POST"
          path="/api/public/recompose"
          summary={`"Update text only" — re-render the composed SVG/PNG using edited copy while keeping the original AI-generated background. Two ways to call:

1) BY jobId (recommended): pass the jobId from your previous /generate (or /replicate, /carousel) response plus a partial copyPatch. The server reuses the prior bg image, template, aspect, and full copy, and only overrides the fields you patch. No need to remember the bgImageUrl or rebuild the compose block.

2) Manual: pass bgImageUrl + aspect + a full compose block. Works without a prior job.

Either way: zero AI spend, ~300 ms.`}
          body={{
            jobId: "uuid (optional) — prior /generate jobId. When set, bgImageUrl / aspect / compose are auto-filled from that job's result.",
            copyPatch: "object (optional) — partial compose.copy merged onto the prior job's copy. E.g. { headline: 'New headline' } changes ONLY the headline.",
            bgImageUrl: "string url (required when jobId is omitted) — the existing asset to re-text",
            aspect: "enum (optional) — 4:5 | 1:1 | 16:9 | 9:16 | 3:4. Defaults to the prior job's aspect when jobId is set, otherwise 4:5.",
            compose: "object (optional when jobId is set) — { template, copy } same shape as /generate. Used as the base copy that copyPatch merges into; required when jobId is omitted.",
            renderPng: "boolean (default: true) — server returns base64 PNG data URI",
          }}
          response={{
            ok: "true",
            media: "string — bg image URL used",
            sourceJobId: "string | null — the jobId you chained off, if any",
            aspect: "string — aspect used",
            composed: "{ template, copy, svg, dataUrl, pngDataUrl }",
            timing: "{ totalMs }",
          }}
          curl={`# 1) Update text only — by jobId (easiest)
curl -X POST ${BASE}/api/public/recompose \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "jobId": "8b3c…ce",
    "copyPatch": { "headline": "Same image, new headline." }
  }'

# 2) Manual — full control over bg, template, and copy
curl -X POST ${BASE}/api/public/recompose \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "bgImageUrl": "https://v3b.fal.media/files/.../hero.png",
    "aspect": "4:5",
    "renderPng": true,
    "compose": {
      "template": "hero_light",
      "copy": {
        "eyebrow": "Updated tagline",
        "headline": "Same image, new words.",
        "accent": "new words",
        "sub": "Re-text as many times as you want — no model spend.",
        "footerUrl": "theaiinternship.com"
      }
    }
  }'`}
        />

        <Endpoint
          method="POST"
          path="/api/public/upload"
          summary="Upload a reference or background image and get back a public URL. Use the returned `url` as `bgImageUrl` on /generate or /recompose, or as a visual reference fed into prompt text. Accepts multipart/form-data (preferred) or JSON with a data URL / base64 payload. Limit: 15 MB. Allowed: png, jpeg, webp, gif."
          body={{
            "(multipart) file": "binary — the image file. Field name must be `file`.",
            "(json) dataUrl": "string starting with `data:image/…;base64,…` — full data URL",
            "(json) base64": "string — raw base64 (no data: prefix); requires `mimeType`",
            "(json) mimeType": "string — e.g. `image/png` (only with `base64`)",
            "(json) filename": "string optional — used to derive the storage path",
          }}
          response={{
            ok: "true",
            url: "string — public https URL, drop straight into `bgImageUrl`",
            path: "string — storage object key",
            bucket: "string — always 'uploads'",
            size: "number — bytes",
            mimeType: "string",
          }}
          curl={`# Multipart (preferred — works with any local file)
curl -X POST ${BASE}/api/public/upload \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -F "file=@./my-photo.jpg"

# JSON with base64
curl -X POST ${BASE}/api/public/upload \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d "{\\"base64\\":\\"$(base64 -i ./my-photo.jpg)\\",\\"mimeType\\":\\"image/jpeg\\"}"

# → then re-text it for free
UPLOAD_URL=$(curl -sS ... | jq -r '.url')
curl -X POST ${BASE}/api/public/recompose \\
  -H "Authorization: Bearer $MAVEY_API_KEY" -H "Content-Type: application/json" \\
  -d "{\\"bgImageUrl\\":\\"$UPLOAD_URL\\",\\"aspect\\":\\"4:5\\",\\"compose\\":{\\"template\\":\\"hero_light\\",\\"copy\\":{\\"eyebrow\\":\\"new tag\\",\\"headline\\":\\"new headline\\",\\"accent\\":\\"headline\\",\\"sub\\":\\"new sub\\",\\"footerUrl\\":\\"theaiinternship.com\\"}}}"`}
        />

        <Endpoint
          method="POST"
          path="/api/public/replicate"
          summary="Clone an archive item's exact settings, optionally merge overrides (copy edits, swap composer/aspect/style/bgImageUrl), and run generate in one call. Set run:false to inspect the merged body without executing."
          body={{
            id: "string — archive id (e.g. '01_hero', '05_cta')",
            run: "boolean (default: true) — false returns the merged body without spending",
            overrides: "object (optional) — { prompt?, bgImageUrl?, aspect?, provider?, model?, stylePreset?, marketingStyle?, renderPng?, compose: { template?, copy?: { headline?, accent?, sub?, ctaLabel?, ... } } }",
          }}
          response={{
            ok: "true",
            id: "string — echoes input id",
            generate: "object — the merged body that was (or would be) sent to /generate",
            "...rest": "all fields from /generate (media, composed, settings, timing, logs) when run:true",
          }}
          curl={`# Replicate the hero, but with custom copy:
curl -X POST ${BASE}/api/public/replicate \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "id": "01_hero",
    "overrides": {
      "compose": {
        "copy": {
          "headline": "We train ambitious people\\nto build with AI.",
          "accent": "with AI",
          "sub": "New sub line, same hero aesthetic."
        }
      }
    }
  }'`}
        />

        <Endpoint
          method="POST"
          path="/api/public/qa"
          summary="Structural QA of a composition — font-embed status, accent-in-headline check, headline fit ratio, line count, per-template required fields. Pass renderSvg/renderPng to also get the visual."
          body={{
            template: "enum — one of the compose templates",
            copy: "object — same shape as compose.copy in /generate",
            aspect: "enum (default '4:5')",
            maxWidthRatio: "number 0.5–1 (default 0.96) — comfort threshold for headline width",
            renderSvg: "boolean (default false) — include SVG markup in response",
            renderPng: "boolean (default false) — include PNG data URI in response",
            bgImageUrl: "string url (optional) — real background; otherwise uses neutral placeholder",
          }}
          response={{
            ok: "boolean — true when errors[] is empty",
            "report.fontsEmbedded": "boolean — woff2 data URIs present in SVG @font-face",
            "report.accent": "{ provided, matchesHeadline } — flags silent disappearance",
            "report.headline": "{ basePx, autoSizedTo, fitsAtBase, lines, widthRatio, comfortable }",
            "report.canvas": "{ w, h, padPx, maxTextWidth }",
            "report.warnings": "string[] — soft issues (long sub, no eyebrow, auto-shrink, horizontal bleed warning, …)",
            "report.errors": "string[] — hard issues (missing fonts, accent not in headline, vertical text bleed)",
            "report.layoutFit": "{ plan, adjustments, adjustedCopy } — full output of the auto-fit pass. `plan` lists wrapped lines + final font sizes per text block; `adjustments` records what the fitter shrank or truncated to avoid bleed; `adjustedCopy` is the copy the renderer actually drew (post-truncation).",
            svg: "string | null",
            pngDataUrl: "string | null",
          }}
          curl={`curl -X POST ${BASE}/api/public/qa \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "template": "hero_light",
    "aspect": "4:5",
    "copy": {
      "eyebrow": "Training the AI-native workforce",
      "headline": "We train ambitious people to build with AI.",
      "accent": "with AI",
      "sub": "Custom programs built around your stack.",
      "footerUrl": "theaiinternship.com"
    }
  }'`}
        />

        <Endpoint
          method="GET"
          path="/api/public/templates"
          summary="Lists every compose template with theme, default aspect, canvas dims, required + optional copy fields, and a ready-to-use sampleCopy block. No auth."
          body={{}}
          response={{
            ok: "true",
            count: "number",
            items: "array — [{ template, theme, description, defaultAspect, canvas:{w,h}, required[], optional[], sampleCopy }]",
          }}
          curl={`curl ${BASE}/api/public/templates | jq '.items[] | {template, required, defaultAspect}'`}
        />

        <Endpoint
          method="GET"
          path="/api/public/health"
          summary="No auth. Reports provider configuration, embedded font status, and the full endpoint map. Call on agent boot to fail fast."
          body={{}}
          response={{
            ok: "true",
            time: "ISO timestamp",
            providers: "{ falConfigured, lovableConfigured, authConfigured }",
            fonts: "{ embedded: boolean, faces: number }",
            "composer.templates": "string[]",
            endpoints: "string[] — full method+path list",
          }}
          curl={`curl ${BASE}/api/public/health`}
        />

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-xl font-semibold">Recommended agent flow (Mavey / Hermes)</h2>
          <Pre>{`# 1. Boot — verify providers + fonts
curl ${BASE}/api/public/health

# 2. Discover composer surface (once, cache)
curl ${BASE}/api/public/templates

# 3. (Optional) Brainstorm prompts
curl -X POST ${BASE}/api/public/variants \\
  -H "Authorization: Bearer $MAVEY_API_KEY" -H "Content-Type: application/json" \\
  -d '{"prompt":"founder shipping their first product","count":4}'

# 4. Pre-flight QA on the copy (free, no AI spend)
curl -X POST ${BASE}/api/public/qa \\
  -H "Authorization: Bearer $MAVEY_API_KEY" -H "Content-Type: application/json" \\
  -d '{"template":"hero_light","copy":{"headline":"…","accent":"…","sub":"…","footerUrl":"theaiinternship.com"}}'

# 5. Generate (or replicate an archive item with overrides)
curl -X POST ${BASE}/api/public/generate \\
  -H "Authorization: Bearer $MAVEY_API_KEY" -H "Content-Type: application/json" \\
  -d '{"prompt":"…","compose":{"template":"hero_light","copy":{…}},"renderPng":true}'

# 6. If text needs a tweak after seeing the result — recompose for free
curl -X POST ${BASE}/api/public/recompose \\
  -H "Authorization: Bearer $MAVEY_API_KEY" -H "Content-Type: application/json" \\
  -d '{"bgImageUrl":"<media url from step 5>","aspect":"4:5","compose":{"template":"hero_light","copy":{…}}}'`}</Pre>
          <p className="text-xs text-muted-foreground">
            <strong>PNG raster:</strong> set <code>renderPng: true</code> on
            <code>/generate</code>, <code>/recompose</code>, <code>/replicate</code>, or
            <code>/qa</code>. The response contains <code>composed.pngDataUrl</code> (or
            top-level <code>pngDataUrl</code> on <code>/qa</code>) — a complete
            <code>data:image/png;base64,…</code> string ready to write to disk.
          </p>
        </section>

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-xl font-semibold">Recipes</h2>

          <h3 className="text-sm font-semibold">Generate a video</h3>
          <Pre>{`curl -X POST ${BASE}/api/public/generate \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "prompt": "Slow push-in on a ceramic coffee cup, steam curling",
    "stylePreset": "analog",
    "marketingStyle": "warm-analog-film",
    "aspect": "9:16",
    "mediaType": "video"
  }'`}</Pre>
          <p className="text-xs text-muted-foreground">
            Returns <code>kind: "video"</code> and an mp4 URL in <code>media</code>. Video
            uses Kling v2.5 Turbo Pro under the hood (5s clips).
          </p>

          <h3 className="mt-4 text-sm font-semibold">Build a carousel (multi-slide)</h3>
          <p className="text-xs text-muted-foreground">
            There is no dedicated carousel endpoint — orchestrate by calling{" "}
            <code>/api/public/generate</code> once per slide and keep{" "}
            <code>marketingStyle</code> + <code>aspect</code> consistent for a cohesive set.
          </p>
          <Pre>{`const slides = [
  { role: 'Hook',  prompt: 'Bold opener: founder at laptop, neon dusk',     overlay: { enabled: true, text: '3 things I wish I knew', weight: 900, sizePct: 9, position: 'bottom-left' } },
  { role: 'Body',  prompt: 'Whiteboard close-up, hand sketching arrows',     overlay: { enabled: true, text: '1. Ship before you\\'re ready', weight: 800, sizePct: 7, position: 'bottom-left' } },
  { role: 'Body',  prompt: 'Cup of coffee beside a moleskine, soft window',  overlay: { enabled: true, text: '2. Talk to 10 users a week',  weight: 800, sizePct: 7, position: 'bottom-left' } },
  { role: 'Outro', prompt: 'Empty stage with single spotlight',              overlay: { enabled: true, text: 'Your turn →',                weight: 900, sizePct: 10, position: 'middle-center', align: 'center' } },
];

const results = await Promise.all(slides.map(s =>
  fetch('${BASE}/api/public/generate', {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + process.env.MAVEY_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: s.prompt,
      role: s.role,
      stylePreset: 'editorial',
      marketingStyle: 'bartlett-editorial',
      aspect: '4:5',
      mediaType: 'image',
      overlay: s.overlay,
    }),
  }).then(r => r.json())
));
// results[i].media → image URL,  results[i].settings.resolved.overlay → overlay to burn in`}</Pre>
        </section>

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-xl font-semibold">Mavey / Hermes quick-start</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Store <code>MAVEY_API_KEY</code> in the agent's secret store.</li>
            <li>On boot, ping <code>GET /api/public/health</code> and abort if any provider is unconfigured.</li>
            <li>Cache <code>GET /api/public/templates</code> output for composer schema discovery.</li>
            <li>Pre-flight copy with <code>POST /api/public/qa</code> — free, catches accent / overflow / font issues before spending.</li>
            <li>Generate via <code>POST /api/public/generate</code> with <code>renderPng:true</code>, or one-shot an archive variant with <code>POST /api/public/replicate</code>.</li>
            <li>For text iterations, save the original <code>media</code> URL and re-call <code>POST /api/public/recompose</code> with new copy — no model spend.</li>
            <li>Decode <code>composed.pngDataUrl</code> (or <code>pngDataUrl</code> on /qa) — strip the <code>data:image/png;base64,</code> prefix and base64-decode to disk.</li>
            <li>To re-text a user-uploaded photo: <code>POST /api/public/upload</code> → take <code>url</code> → <code>POST /api/public/recompose</code> with <code>bgImageUrl</code> set to that URL.</li>
          </ol>
        </section>

        <section className="space-y-3 border-t border-border pt-8">
          <h2 className="text-xl font-semibold">Hermes / Mavey prompt — replicate the archive style</h2>
          <p className="text-sm text-muted-foreground">
            Paste this verbatim into your Hermes agent's system prompt (or the user message) to make it
            produce the exact analog-film / editorial-chromatic look from the original archive.
          </p>
          <Pre>{`You are generating marketing imagery via the Mavey image API at
${BASE}/api/public. Auth: header
  Authorization: Bearer <MAVEY_API_KEY>

GOAL — match the original archive's editorial caliber (warm analog film grain
+ chromatic editorial typography, generous negative space, italic-serif accents
inside a clean sans headline). Default to these settings unless the user
overrides them:

  provider:       "fal-seedream"
  model:          "fal-ai/bytedance/seedream/v4/text-to-image"
  stylePreset:    "analog"            // or "editorial" for cleaner studio look
  marketingStyle: "warm-analog-film"  // or "editorial-chromatic" / "bartlett-editorial"
  aspect:         "4:5"
  renderPng:      true
  compose.template: "hero_light"      // or problem_dark / cta_light / modules_grid
  compose.copy: {
    eyebrow:  "ONE-LINE LABEL IN CAPS",
    headline: "Plain sans headline with one italic-serif phrase",
    accent:   "italic-serif phrase",   // MUST be a substring of headline
    sub:      "One supporting sentence under the headline.",
    footerUrl:"theaiinternship.com"
  }

WORKFLOW
1. GET  /health                       → confirm fonts + providers OK
2. POST /qa     {template,copy}       → free pre-flight; fix any issues it reports
3. POST /generate {prompt, compose, stylePreset, marketingStyle, provider,
                   aspect, renderPng:true}
4. If the user wants the same image with different text:
     POST /recompose {bgImageUrl: <media from step 3>, aspect, compose}
5. If the user provides their own photo:
     POST /upload (multipart file)    → take .url
     POST /recompose {bgImageUrl: <that url>, aspect, compose}
6. To clone a known-good archive piece exactly:
     GET  /archive?id=01_hero         → take .item.generate
     POST /generate <that body>       // or POST /replicate {id, overrides}

GUARDRAILS
- accent must literally appear inside headline (verbatim substring).
- Keep headline ≤ 70 chars and sub ≤ 140 chars or /qa will flag overflow.
- Always renderPng:true so you can write composed.pngDataUrl to disk.
- For warm-analog-film, prefer fal-seedream (cleaner grain than gemini).`}</Pre>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Errors</h2>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            <li><code>401</code> — missing or invalid bearer token</li>
            <li><code>422</code> — input failed validation (<code>issues</code> array returned)</li>
            <li><code>402</code> — AI credits exhausted</li>
            <li><code>429</code> — rate limited upstream</li>
            <li><code>500</code> — upstream provider failure (<code>error</code> field)</li>
          </ul>
        </section>
      </main>
    </div>
  );
}

function Pre({ children }: { children: string }) {
  return (
    <pre className="mt-3 overflow-x-auto rounded-md border border-border bg-muted/40 p-4 text-xs leading-relaxed">
      <code>{children}</code>
    </pre>
  );
}

function FieldTable({ rows }: { rows: Record<string, string> }) {
  return (
    <div className="rounded-md border border-border bg-muted/30 p-3 text-xs">
      {Object.entries(rows).map(([k, v]) => (
        <div key={k} className="py-0.5">
          <code className="text-foreground">{k}</code>
          <span className="text-muted-foreground"> — {v}</span>
        </div>
      ))}
    </div>
  );
}

function Endpoint({
  method,
  path,
  summary,
  body,
  response,
  curl,
}: {
  method: string;
  path: string;
  summary: string;
  body: Record<string, string>;
  response: Record<string, string>;
  curl: string;
}) {
  return (
    <section className="space-y-3 border-t border-border pt-8">
      <div className="flex items-center gap-3">
        <span className="rounded-md bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground">
          {method}
        </span>
        <code className="text-sm">{path}</code>
      </div>
      <p className="text-sm text-muted-foreground">{summary}</p>

      <h3 className="mt-4 text-sm font-semibold">Request body</h3>
      <FieldTable rows={body} />

      <h3 className="text-sm font-semibold">Response</h3>
      <FieldTable rows={response} />

      <h3 className="text-sm font-semibold">Example</h3>
      <Pre>{curl}</Pre>
    </section>
  );
}

// --- One-click example payloads -------------------------------------------
// For every compose template, pick the canonical archive entry (preferring the
// editorial_chromatic batch) and render copy-paste JSON bodies for both
// /generate (full archive recipe) and /replicate (one-line clone by archiveId).
function aspectFor(w: number, h: number): string {
  if (w === 1080 && h === 1350) return "4:5";
  if (w === h) return "1:1";
  if (w === 1080 && h === 1920) return "9:16";
  if (w > h) return "16:9";
  return "4:5";
}

const ACCENT_BY_ARCHIVE_ID: Record<string, string | undefined> = {
  "01_hero": "with AI",
  "02_problem": "talking",
  "03_stat": "10K+",
  "04_modules": "your stack",
  "05_cta": "discovery",
  "06_trusted": undefined,
  "07_quote": "shipped",
  "08_story_hero": "humans",
  "09_story_course": "production-ready",
  "10_linkedin": "weeks",
};

function pickArchiveForTemplate(t: string): any | null {
  const batches = (assetsJson as any).batches as any[];
  const preferred = batches.find((b) => b.id === "editorial_chromatic");
  const order = preferred ? [preferred, ...batches.filter((b) => b !== preferred)] : batches;
  for (const b of order) {
    const hit = (b.assets as any[]).find((a) => a.composer === t);
    if (hit) return { batch: b, asset: hit };
  }
  return null;
}

function buildGenerateBody(batch: any, a: any) {
  const composer = a.composer as string;
  const aspect = aspectFor(a.width, a.height);
  const marketingStyle =
    batch.id === "editorial_chromatic"
      ? "editorial-chromatic"
      : batch.id === "warm_analog_full" || batch.id?.startsWith("warm_analog")
        ? "warm-analog-film"
        : "editorial-chromatic";
  const body: any = {
    prompt: a.prompt ?? a.copy?.headline,
    stylePreset: "editorial",
    marketingStyle,
    aspect,
    provider: "fal-seedream",
    model: batch.model ?? "fal-ai/bytedance/seedream/v4/text-to-image",
    mediaType: "image",
    renderPng: true,
    bundleZip: true,
    compose: {
      template: composer,
      copy: {
        brandLead: "the/",
        brandLabel: "AI INTERNSHIP",
        eyebrow: a.copy?.eyebrow,
        headline: a.copy?.headline,
        accent: ACCENT_BY_ARCHIVE_ID[a.id],
        sub: a.copy?.sub,
        footerUrl: "theaiinternship.com",
      },
    },
  };
  if (composer === "cta_light" || composer === "story_dark" || composer === "story_light" || composer === "linkedin_wide") {
    body.compose.copy.ctaLabel =
      composer === "cta_light" ? "Book a discovery call" : composer === "linkedin_wide" ? "Apply now" : "Apply";
  }
  // Strip undefined keys for a tidy copy-paste.
  for (const k of Object.keys(body.compose.copy)) {
    if (body.compose.copy[k] === undefined) delete body.compose.copy[k];
  }
  return body;
}

function buildReplicateBody(a: any) {
  return {
    archiveId: a.id,
    renderPng: true,
    bundleZip: true,
    // Optional overrides — leave empty to reproduce the archive 1:1.
    overrides: {},
  };
}

function CopyBlock({ label, json }: { label: string; json: unknown }) {
  const [copied, setCopied] = useState(false);
  const text = JSON.stringify(json, null, 2);
  return (
    <div>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">{label}</span>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              /* clipboard unavailable */
            }
          }}
          className="rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-muted"
        >
          {copied ? "Copied ✓" : "Copy JSON"}
        </button>
      </div>
      <Pre>{text}</Pre>
    </div>
  );
}

function TemplateExampleCard({ template }: { template: string }) {
  const pick = pickArchiveForTemplate(template);
  if (!pick) return null;
  const { batch, asset } = pick;
  const generateBody = buildGenerateBody(batch, asset);
  const replicateBody = buildReplicateBody(asset);
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">
          <code>{template}</code>{" "}
          <span className="text-xs font-normal text-muted-foreground">
            — archive: <code>{asset.id}</code> · {asset.width}×{asset.height}
          </span>
        </h3>
        <span className="text-[11px] text-muted-foreground">batch: {batch.name}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{COMPOSE_TEMPLATE_DESCRIPTIONS[template as keyof typeof COMPOSE_TEMPLATE_DESCRIPTIONS]}</p>
      <CopyBlock label={`POST ${BASE}/api/public/generate`} json={generateBody} />
      <CopyBlock label={`POST ${BASE}/api/public/replicate`} json={replicateBody} />
    </div>
  );
}

function TemplateExamplesSection() {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">One-click example payloads</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Ready-to-POST JSON for every compose template, pre-filled with the original
          archived settings (prompt, marketingStyle, model, copy). Each card has two bodies:
          a full <code>/generate</code> payload (recreates the archive look from scratch,
          spends model credits) and a <code>/replicate</code> payload (one-liner that
          clones the archive item by id — pass <code>overrides</code> to tweak copy or
          prompt). Click <strong>Copy JSON</strong>, paste into curl / Postman / your
          agent's HTTP client, add your <code>Authorization: Bearer</code> header, and send.
        </p>
      </div>
      <div className="grid gap-4">
        {COMPOSE_TEMPLATES.map((t) => (
          <TemplateExampleCard key={t} template={t} />
        ))}
      </div>
    </section>
  );
}

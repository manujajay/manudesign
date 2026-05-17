## Goal

Produce **10 finished marketing assets** for theaiinternship.com (parent brand: Snapdrum) inspired by Mobile Editing Club's editorial quality. Output crisp, typographically clean, on-brand images via a local fal.ai workflow — not by building any web UI.

## Brand system (synthesized from the references)

- **Voice / parent (Snapdrum)** — "We Train AI & Humans." Dark, moody, architectural, single orange accent (`#FF6A2C`-ish).
- **Voice / product (The AI Internship)** — "We train ambitious people to build with AI." Light, airy, near-white background, deep ink navy (`#0E0B2A`) display type, soft lavender accent (`#C9C3E8`), lightning-bolt mark.
- **Editorial reference (Mobile Editing Club)** — warm cream paper (`#F4EFE6`), elegant serif italic accents alongside a clean sans, large hero photography with restrained typography, generous negative space, sharp corners on cards.
- **Synthesis** — primary system = light/editorial (AI Internship); secondary = dark/architectural (Snapdrum) for contrast slides in carousels. Typography pair: a precise grotesk (Inter Tight / Söhne-feel) + a serif italic accent (Instrument Serif). Logo strip: Google, Amazon, MIT, Stanford, Microsoft, Oxford, TikTok, Walmart, Cambridge, Harvard, YC, Wise.

## Asset deliverables (10 total)

| # | Format | Size | Theme |
|---|---|---|---|
| 1 | IG carousel slide 1 | 1080×1350 | Hero: "We train ambitious people to build with AI." |
| 2 | IG carousel slide 2 | 1080×1350 | Problem: enterprises stuck shipping AI |
| 3 | IG carousel slide 3 | 1080×1350 | Outcome stat: "10K+ professionals trained" |
| 4 | IG carousel slide 4 | 1080×1350 | Program modules / how it works |
| 5 | IG carousel slide 5 | 1080×1350 | CTA: "Book a discovery call" |
| 6 | IG square | 1080×1080 | Trusted-by logo grid (Google / MIT / Amazon / Stanford…) |
| 7 | IG square | 1080×1080 | Case-study pull quote w/ outcome metric |
| 8 | Story / Reel cover | 1080×1920 | Hero brand statement, dark Snapdrum variant |
| 9 | Story / Reel cover | 1080×1920 | Course offering teaser |
| 10 | LinkedIn post | 1200×628 | B2B: "Custom programs built around your stack" |

## Technical approach

### Why hybrid (image model + Pillow text), not text-in-prompt

Diffusion text rendering is still unreliable for the kind of pixel-perfect, kerned headlines Mobile Editing Club ships. Strategy: **fal.ai generates background imagery; Pillow composites typography**. This guarantees crispness, brand-correct fonts (Inter Tight + Instrument Serif), and exact copy. For one or two "text-native" tests (poster-style layouts) I'll also try Ideogram v3 / Recraft v3 head-to-head so we can compare.

### fal.ai model lineup (tested in parallel)

- **`fal-ai/bytedance/seedream/v4/text-to-image`** — flagship for photographic, editorial bg art (the "crisp Mobile Editing Club" look).
- **`fal-ai/flux-pro/v1.1-ultra`** — premium photoreal, used as fallback for portraits.
- **`fal-ai/ideogram/v3`** — best-in-class text-in-image, used for poster-format experiments.
- **`fal-ai/recraft/v3/text-to-image`** — vector / editorial layouts, used for the typographic poster experiments.
- **`fal-ai/nano-banana/edit`** (Gemini 2.5 Flash Image) — surgical edits / brand logo overlays.

I'll generate the same prompt across Seedream 4 + Flux Ultra, pick the winner per slide, then composite.

### Workflow (all in `/tmp`, outputs to `/mnt/documents/`)

```text
/tmp/aii_assets/
  fal_client.py        # thin async wrapper around fal.ai REST API
  brand.py             # palette, fonts, layout primitives (Pillow)
  prompts.py           # per-slide background prompts + size mapping
  generate_bg.py       # runs slide list across chosen fal models in parallel
  compose.py           # loads bg → applies grain/grade → composites typography + logos
  qa.py                # renders thumbnails for visual QA
  run.py               # orchestrates: generate → compose → QA → finalize
/mnt/documents/aii-assets/
  raw/                 # raw fal outputs (kept for iteration)
  tests/               # model comparison sheet
  final/               # 10 deliverables, named by theme + size
  contact-sheet.png    # 1-page overview of all 10
```

### Quality bar (Mobile Editing Club tier)

- Subject-pixel sharpness, real film grain, no plastic AI sheen
- Kerned headlines (Pillow handles letter-spacing per token), italic serif accent on one word per headline
- Consistent 64-px outer margin grid, 12-col internal grid for carousels
- Trust-logo strip uses real PNGs scraped from theaiinternship.com (not regenerated)
- Every asset checked against a slop-sweep list (no double CTAs, no generic icons, no fake "as seen in")

## What I'll do, in order

1. Add `FAL_KEY` to project secrets so the workflow can rerun later
2. Stand up `/tmp/aii_assets/` scripts + download Inter Tight & Instrument Serif from Google Fonts to `/tmp/aii_assets/fonts/`
3. Pull real trust-logos from theaiinternship.com to `/tmp/aii_assets/logos/`
4. **Test pass** — generate 1 carousel slide across Seedream 4 / Flux Ultra / Ideogram v3, render a 3-up comparison, pick the winning model per slide type
5. **Production pass** — generate the 10 backgrounds in parallel
6. **Compose pass** — Pillow typography + grade + logo composites
7. **QA pass** — render all 10 as thumbnails, slop-sweep, regenerate any that miss the bar
8. Drop finals + contact sheet into `/mnt/documents/aii-assets/final/` and surface them as `presentation-artifact` tags

## Open questions I'm assuming you're fine with (tell me if not)

- **Snapdrum logo** — I'll pull the wordmark from snapdrum.com and use it on the dark variants; if you have a higher-res lockup, upload it and I'll swap.
- **Trust-logo set** — using the 12 already on theaiinternship.com homepage.
- **Copy** — pulled verbatim from theaiinternship.com hero, case-study, and pricing sections; I'll surface the exact strings I use per slide in the final reply so you can flag any swaps.
- **No web UI / no React build** — pure local generation workflow as you described.

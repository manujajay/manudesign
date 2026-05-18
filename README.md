# Manu Design

> **Open-source AI design workflow engine for teams.**
>
> Generate beautiful, editable, on-brand images, videos, and marketing assets
> using AI workflows. Brand-aware. Text-overlay-native. Export-ready.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Built with TanStack Start](https://img.shields.io/badge/built%20with-TanStack%20Start-1d6f42)](https://tanstack.com/start)
[![Powered by fal.ai](https://img.shields.io/badge/powered%20by-fal.ai-7c3aed)](https://fal.ai)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-blue.svg)](./CONTRIBUTING.md)

![Manu Design — contact sheet of generated assets](public/assets/gallery/contact-sheet.png)

Most AI image tools can keep up *until* you need text on the image, the same
look across a 10-slide deck, or a hero shot that matches last week's hero
shot. Manu Design is the workflow engine for that: a thin studio over
[fal.ai](https://fal.ai) (Seedream v4 / Flux Pro / Kling video) with a
built-in SVG text-overlay layer, brand-aware style presets, and composer
templates for hero / problem / stat / quote / story / CTA / LinkedIn /
carousel slides.

```bash
git clone https://github.com/manujajay/manudesign.git
cd manudesign
echo "FAL_KEY=$YOUR_FAL_KEY" > .env
bun install && bun dev          # → http://localhost:5173/studio
```

---

## The pitch in one paragraph

Open-source canvas-style business asset generation, but **workflow-native**,
**brand-aware**, **editable**, and **export-ready**. Designed for teams who
ship a lot of marketing assets and refuse to spend their week re-typing
headlines or hoping the model spells "premium" correctly.

---

## What you can make

### Editorial Chromatic — full archive batch

One prompt-style, one brand kit, ten on-brand assets. Hero, problem slide,
stat card, modules grid, CTA, social proof, quote, story page,
LinkedIn banner — all from the same look.

<table>
  <tr>
    <td align="center">
      <img src="public/assets/gallery/01_hero.png" width="240" /><br/>
      <sub><b>01 · Hero</b> · brand statement</sub>
    </td>
    <td align="center">
      <img src="public/assets/gallery/02_problem.png" width="240" /><br/>
      <sub><b>02 · Problem</b> · dark architectural</sub>
    </td>
    <td align="center">
      <img src="public/assets/gallery/03_stat.png" width="240" /><br/>
      <sub><b>03 · Stat</b> · sculptural still-life</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="public/assets/gallery/04_modules.png" width="240" /><br/>
      <sub><b>04 · Modules</b> · grid · feature breakdown</sub>
    </td>
    <td align="center">
      <img src="public/assets/gallery/05_cta.png" width="240" /><br/>
      <sub><b>05 · CTA</b> · sign-off card</sub>
    </td>
    <td align="center">
      <img src="public/assets/gallery/07_quote.png" width="240" /><br/>
      <sub><b>07 · Quote</b> · testimonial card</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="public/assets/gallery/08_story_hero.png" width="240" /><br/>
      <sub><b>08 · Story hero</b> · narrative opener</sub>
    </td>
    <td align="center">
      <img src="public/assets/gallery/09_story_course.png" width="240" /><br/>
      <sub><b>09 · Story body</b> · in-narrative slide</sub>
    </td>
    <td align="center">
      <img src="public/assets/gallery/10_linkedin.png" width="240" /><br/>
      <sub><b>10 · LinkedIn</b> · 16:9 wide banner</sub>
    </td>
  </tr>
</table>

### Warm Analog Film — same composer templates, completely different mood

The same five composer templates rendered against a Portra-400-style
backdrop. Every preset in the library can do this — point a brand kit at
one prompt-style and you've got a complete asset set.

<table>
  <tr>
    <td align="center">
      <img src="public/assets/gallery/v2/warm_analog_01_hero_light.png" width="220" /><br/>
      <sub><code>hero_light</code></sub>
    </td>
    <td align="center">
      <img src="public/assets/gallery/v2/warm_analog_02_problem_dark.png" width="220" /><br/>
      <sub><code>problem_dark</code></sub>
    </td>
    <td align="center">
      <img src="public/assets/gallery/v2/warm_analog_03_stat_card.png" width="220" /><br/>
      <sub><code>stat_card</code></sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="public/assets/gallery/v2/warm_analog_04_cta_light.png" width="220" /><br/>
      <sub><code>cta_light</code></sub>
    </td>
    <td align="center">
      <img src="public/assets/gallery/v2/warm_analog_05_story_light.png" width="220" /><br/>
      <sub><code>story_light</code></sub>
    </td>
    <td align="center">
      <img src="src/assets/showcase/warm-analog-film.jpg" width="220" /><br/>
      <sub>Style preview tile</sub>
    </td>
  </tr>
</table>

### Eleven curated presets — same prompt, very different look

<table>
  <tr>
    <td align="center"><img src="src/assets/showcase/editorial-chromatic.jpg" width="180" /><br/><sub><b>Editorial Chromatic</b><br/>Magazine cinema</sub></td>
    <td align="center"><img src="src/assets/showcase/warm-analog-film.jpg" width="180" /><br/><sub><b>Warm Analog Film</b><br/>Portra 400 · amber sun</sub></td>
    <td align="center"><img src="src/assets/showcase/aesop-jacquemus.jpg" width="180" /><br/><sub><b>Aesop × Jacquemus</b><br/>Plaster · daily ritual</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="src/assets/showcase/apple-minimal.jpg" width="180" /><br/><sub><b>Apple Minimal</b><br/>Quiet product</sub></td>
    <td align="center"><img src="src/assets/showcase/nike-bold.jpg" width="180" /><br/><sub><b>Nike Bold</b><br/>Heroic · hard rim</sub></td>
    <td align="center"><img src="src/assets/showcase/bartlett-editorial.jpg" width="180" /><br/><sub><b>Bartlett Editorial</b><br/>Tungsten chiaroscuro</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="src/assets/showcase/mrbeast-thumbnail.jpg" width="180" /><br/><sub><b>MrBeast Thumbnail</b><br/>Max contrast · eyes wide</sub></td>
    <td align="center"><img src="src/assets/showcase/hormozi-yellow.jpg" width="180" /><br/><sub><b>Hormozi Yellow</b><br/>Stark · conversion-coded</sub></td>
    <td align="center"><img src="src/assets/showcase/linear-vercel-saas.jpg" width="180" /><br/><sub><b>Linear / Vercel SaaS</b><br/>Dark · abstract gradient</sub></td>
  </tr>
</table>

<details>
<summary>Plus: Liquid Death, TikTok Native, Gary Vee Hustle, Jordi&nbsp;Colin&nbsp;Samir, Mobile Editing Club…</summary>
<p>
Add your own in one place —
<a href="src/lib/marketing-styles.ts"><code>src/lib/marketing-styles.ts</code></a>.
Drop a showcase image into <code>src/assets/showcase/</code> with the same id
and it appears in the Studio picker on the next reload.
</p>
</details>

---

## Core workflows

Every flow is an opinionated path through the same studio. None of them
require an account or a database — history is in your browser's
localStorage.

### 1 · Single hero shot

```
prompt → style preset → aspect → Generate → composed hero with eyebrow + headline + CTA
```

Tap "Edit text" on the result to open the **Compose Editor** — swap copy,
flip themes, download PNG. Zero AI re-spend.

### 2 · On-brand carousel

```
prompt → style preset → mode: carousel → Generate
   → Hook slide + Body slide + Call-to-action slide, same look, same brand
```

All three rendered in parallel. Drop the result into the **Canvas** for
manual ordering.

### 3 · Cinematic video

```
prompt → style preset → mode: video → Generate
   → 5-10s clip via Kling 2.5 Turbo Pro
```

Same prompt language as the stills. Aspect ratio auto-clamps to 16:9 /
9:16 / 1:1.

### 4 · Text-only iteration on an existing image

```
paste image URL → Compose Editor → edit headline / accent / eyebrow / CTA
   → ~300 ms SVG re-render → download
```

No AI spend. Built-in WCAG-AA contrast check tells you when text-over-image
gets unreadable, with one-click theme flips to fix.

### 5 · Multi-asset compositor

```
generate → Canvas → drag & resize layers → export PNG per slide
```

---

## Why you'd use this

- **One key, zero accounts.** Paste a fal.ai key, run `bun dev`, you're in.
  No signups, no cloud, no database to provision.
- **Crisp text every time.** Eyebrows, headlines, accents, CTAs render
  through an SVG compose layer — not the image model. No blurry letters,
  ever.
- **Brand-aware.** Style presets bundle prompt clauses *and* composer
  defaults *and* typography hints. Pick once, generate ten.
- **Image + video, same flow.** Swap one field to get Kling video instead
  of a still.
- **Live text editor.** Tweak headline, watch the SVG re-render in
  ~300 ms.
- **WCAG-AA contrast check.** Built-in colour analysis with one-click
  fixes.
- **MIT licensed.** Fork it, ship it, sell it.

---

## Quick start

```bash
git clone https://github.com/manujajay/manudesign.git
cd manudesign

bun install                       # or: npm install
cp .env.example .env              # then fill FAL_KEY
bun dev                           # → http://localhost:5173
```

Open <http://localhost:5173/studio>. Type a prompt, pick a style, hit
**Generate**.

### Requirements

- [Bun](https://bun.sh) ≥ 1.1 (or Node ≥ 20)
- A [fal.ai](https://fal.ai/dashboard/keys) API key (free credits to start,
  pay-as-you-go after)

### What you don't need

- A Supabase project, a Postgres database, an account system — all stripped.
- A Lovable account.
- Any cloud anything. It's local-first.

---

## Stack

| Layer       | Choice                                                       |
| ----------- | ------------------------------------------------------------ |
| Framework   | [TanStack Start](https://tanstack.com/start) (Vite + React)  |
| Runtime     | [Bun](https://bun.sh) (dev) · Cloudflare Workers (prod)       |
| Generation  | [fal.ai](https://fal.ai) — Seedream, Flux, Kling, Recraft, Ideogram |
| Persistence | Browser `localStorage` — single user, single device           |
| Styling     | Tailwind v4 · shadcn/ui · Radix primitives                    |
| Language    | TypeScript everywhere                                         |

### Provider matrix

| Provider           | Model                                   | Strength                       |
| ------------------ | --------------------------------------- | ------------------------------ |
| fal.ai · Seedream  | `fal-ai/bytedance/seedream/v4/...`      | Photoreal default              |
| fal.ai · Flux Pro  | `fal-ai/flux-pro/v1.1-ultra`            | Ultra-detail editorial         |
| fal.ai · Recraft   | `fal-ai/recraft-v3`                     | Design / vector / brand marks  |
| fal.ai · Ideogram  | `fal-ai/ideogram/v2`                    | When text *must* be in-image   |
| fal.ai · Kling     | `fal-ai/kling-video/v2.5-turbo/pro/...` | Cinematic 5–10 s video         |

Adding Replicate / Together / OpenAI Images / local ComfyUI is ~30 lines
in [`src/lib/generate.core.ts`](./src/lib/generate.core.ts). PRs welcome.

---

## Project layout

```
src/
├── routes/
│   ├── index.tsx                # Landing page
│   ├── _authenticated/
│   │   ├── studio.tsx           # Generate images and video
│   │   ├── compose-editor.tsx   # Edit text overlay on an existing image
│   │   └── canvas.tsx           # Multi-asset compositor
├── lib/
│   ├── marketing-styles.ts      # 11 curated style presets — add your own
│   ├── composers.ts             # SVG overlay templates
│   ├── generate.core.ts         # Provider-agnostic generation pipeline
│   ├── generation-history.ts    # localStorage-backed history
│   └── contrast-check.ts        # WCAG-AA contrast analyzer
└── server.ts                    # Cloudflare Worker entry
```

> The `/_authenticated` directory is a leftover from a prior auth-gated
> build — it's now a pass-through layout. Routes there are just "the main
> app surface."

---

## Customising

### Add a style preset

Open [`src/lib/marketing-styles.ts`](./src/lib/marketing-styles.ts). Each
preset is a single object — paste a new one with your own prompt clause and
recommended composer template, drop a showcase image into
`src/assets/showcase/`, and it appears in the Studio picker immediately.

### Add an overlay template

[`src/lib/composers.ts`](./src/lib/composers.ts) defines every SVG template
(`hero_light`, `problem_dark`, `stat_card`, `quote_card`, `linkedin_wide`,
`story_*`, `cta_light`, `modules_grid`, `trusted_by`). Add a new one and
register it in `COMPOSE_TEMPLATES` to use from the Compose Editor.

### Add a model provider

[`src/lib/generate.core.ts`](./src/lib/generate.core.ts) routes generation
to fal.ai today. Wiring up Replicate, Together, or any other provider is
~30 lines: add a `case` to `runProvider` and a model option in the
Studio's `MODELS_BY_PROVIDER`.

---

## Deploying

Production target is **Cloudflare Workers** via Wrangler:

```bash
bun run build
bunx wrangler deploy
bunx wrangler secret put FAL_KEY
bunx wrangler secret put LOVABLE_API_KEY    # optional
```

Self-host on Vercel, Netlify, Fly, or any Node-compatible host — every key
is read at runtime, no secrets baked into the build.

---

## Open core — what's in here, what's not

This repo is the **engine**. It's MIT, batteries included, and runs
standalone. Use it however you like:

- Fork it for your own brand and ship internal tooling.
- Build a vertical product on top (real-estate listings, e-comm thumbnails,
  course graphics, podcast cover art).
- Roll your own SaaS — the license allows it.

We run a **commercial layer on top** for teams that want it managed:
[**manudesign.theaiinternship.com**](https://manudesign.theaiinternship.com)

| | Open-source core *(this repo)* | Managed / hosted version |
|---|---|---|
| Single-user studio | ✅ | ✅ |
| All 11 style presets + composer templates | ✅ | ✅ |
| Bring-your-own provider keys | ✅ | ✅ (managed billing optional) |
| Local generation history | ✅ | ✅ + synced across devices |
| Team workspaces & shared brand kits |  | ✅ |
| Premium brand-tuned style presets |  | ✅ |
| Enterprise SSO + audit log |  | ✅ |
| Premium workflows (carousels-from-archive, brand-compliance passes, ad-pack generation) |  | ✅ |
| Asset library with team-wide search |  | ✅ |
| White-glove brand-kit setup |  | ✅ |

Want the hosted version, a brand-tuned preset pack, or a custom workflow
for your team? **[hello@theaiinternship.com](mailto:hello@theaiinternship.com)**

---

## Roadmap

The core gets more useful when more contributors bring their own
providers, templates, and presets. Up next:

- [ ] Replicate + Together provider adapters
- [ ] Local ComfyUI provider (no API keys at all)
- [ ] Brand-kit JSON spec (logo, fonts, palette, voice) → all composers
      read from it
- [ ] Workflow YAML — declarative multi-step generation
      (style → carousel → recompose copy → export)
- [ ] CLI: `manudesign generate --style editorial-chromatic --prompt "…"`

PRs welcome on any of these. See [CONTRIBUTING.md](./CONTRIBUTING.md).

---

## Security

- **Never commit `.env`** — it's already in `.gitignore`.
- `FAL_KEY` and `LOVABLE_API_KEY` are server-side only; they never reach
  the browser. All provider calls go through TanStack server functions.
- If you accidentally push a key, rotate it in the provider dashboard
  *first*, then rewrite history with
  [`git filter-repo`](https://github.com/newren/git-filter-repo).

Found a vulnerability? See [SECURITY.md](./SECURITY.md).

---

## Contributing

PRs welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md). Easy wins:

- New marketing style presets (drop one in `marketing-styles.ts` +
  showcase image).
- New compose templates (typography overlays).
- New providers (Replicate, Together, OpenAI Images, ComfyUI, …).
- Bug fixes with a clear repro.

---

## License

[MIT](./LICENSE). Use it, fork it, ship it.

If you build something with this, ⭐ the repo and
[tell me](https://github.com/manujajay) — I'd love to see.

# Manu Design

> Self-hosted, open-source AI design studio. Generate cinematic, on-brand
> marketing images and video. Edit text overlays in the browser. Bring a
> fal.ai key and you're running in 60 seconds.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Built with TanStack Start](https://img.shields.io/badge/built%20with-TanStack%20Start-1d6f42)](https://tanstack.com/start)
[![Powered by fal.ai](https://img.shields.io/badge/powered%20by-fal.ai-7c3aed)](https://fal.ai)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-blue.svg)](./CONTRIBUTING.md)

![Manu Design — contact sheet of generated assets](public/assets/gallery/contact-sheet.png)

Most AI image tools can't keep text crisp or brand-consistent. **Manu Design**
is a thin studio over [fal.ai](https://fal.ai) (Seedream v4 / Flux Pro / Kling
video) with a built-in SVG text-overlay layer: typography rendered server-side,
not by the model. Text stays sharp. Brand stays on.

```bash
git clone https://github.com/manujajay/manudesign.git
cd manudesign
echo "FAL_KEY=$YOUR_FAL_KEY" > .env
bun install && bun dev          # → http://localhost:5173/studio
```

---

## What you can make

Eleven curated marketing aesthetics ship in the box. Same prompt, different
preset, very different look:

<table>
  <tr>
    <td align="center">
      <img src="src/assets/showcase/editorial-chromatic.jpg" width="220" /><br/>
      <sub><b>Editorial Chromatic</b><br/>Magazine cinema · saturated yet refined</sub>
    </td>
    <td align="center">
      <img src="src/assets/showcase/warm-analog-film.jpg" width="220" /><br/>
      <sub><b>Warm Analog Film</b><br/>Portra 400 · soft amber sun</sub>
    </td>
    <td align="center">
      <img src="src/assets/showcase/aesop-jacquemus.jpg" width="220" /><br/>
      <sub><b>Aesop × Jacquemus</b><br/>Plaster, sun, daily ritual</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="src/assets/showcase/apple-minimal.jpg" width="220" /><br/>
      <sub><b>Apple Minimal</b><br/>Quiet product, perfect light</sub>
    </td>
    <td align="center">
      <img src="src/assets/showcase/nike-bold.jpg" width="220" /><br/>
      <sub><b>Nike Bold</b><br/>Heroic athlete, hard rim light</sub>
    </td>
    <td align="center">
      <img src="src/assets/showcase/bartlett-editorial.jpg" width="220" /><br/>
      <sub><b>Bartlett Editorial</b><br/>Founder portrait, tungsten chiaroscuro</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="src/assets/showcase/mrbeast-thumbnail.jpg" width="220" /><br/>
      <sub><b>MrBeast Thumbnail</b><br/>Saturated, eyes wide, max contrast</sub>
    </td>
    <td align="center">
      <img src="src/assets/showcase/hormozi-yellow.jpg" width="220" /><br/>
      <sub><b>Hormozi Yellow</b><br/>Stark, bold, conversion-coded</sub>
    </td>
    <td align="center">
      <img src="src/assets/showcase/linear-vercel-saas.jpg" width="220" /><br/>
      <sub><b>Linear / Vercel SaaS</b><br/>Dark mode, abstract gradients</sub>
    </td>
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

### Composed assets — same image, different overlay

Every composer template renders typography as a server-side SVG layer over
the AI background. Headlines stay crisp; you can iterate copy without
re-generating the image:

<table>
  <tr>
    <td align="center">
      <img src="public/assets/gallery/v2/warm_analog_01_hero_light.png" width="200" /><br/>
      <sub><code>hero_light</code></sub>
    </td>
    <td align="center">
      <img src="public/assets/gallery/v2/warm_analog_02_problem_dark.png" width="200" /><br/>
      <sub><code>problem_dark</code></sub>
    </td>
    <td align="center">
      <img src="public/assets/gallery/v2/warm_analog_03_stat_card.png" width="200" /><br/>
      <sub><code>stat_card</code></sub>
    </td>
    <td align="center">
      <img src="public/assets/gallery/v2/warm_analog_04_cta_light.png" width="200" /><br/>
      <sub><code>cta_light</code></sub>
    </td>
  </tr>
</table>

---

## Why you'd use this

- **One key, zero accounts.** Paste a fal.ai key, run `bun dev`, you're in.
  History lives in your browser's localStorage — no signups, no cloud, no
  database to provision.
- **Crisp text every time.** Eyebrows, headlines, accents, CTAs render
  through an SVG compose layer, not the image model. No blurry letters,
  ever.
- **Image + video, same flow.** Same prompt, same style preset, swap
  `mode: single` for `mode: video` and you get
  [Kling 2.5 Turbo Pro](https://fal.ai/models/fal-ai/kling-video/v2.5-turbo/pro/text-to-video).
- **Live text editor.** Tweak the headline, watch the SVG re-render in
  ~300 ms. Zero AI spend.
- **WCAG-AA contrast check.** Built-in colour analysis that flags
  unreadable text-over-image with one-click theme flips to fix.
- **MIT licensed.** Fork it, ship it, sell it. No strings.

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

- [Bun](https://bun.sh) ≥ 1.1 (or Node ≥ 20 with npm/pnpm)
- A [fal.ai](https://fal.ai/dashboard/keys) API key (free credits to start,
  pay-as-you-go after)

### What you don't need

- A Supabase project, a Postgres database, an account system — all stripped.
- A Lovable account.
- Any cloud anything. It's local-first.

---

## Features

### Studio — image & video generation

Prompt → style preset → aspect → **Generate**. Behind the scenes:

| Provider           | Model                                   | Strength                       |
| ------------------ | --------------------------------------- | ------------------------------ |
| fal.ai · Seedream  | `fal-ai/bytedance/seedream/v4/...`      | Photoreal default              |
| fal.ai · Flux Pro  | `fal-ai/flux-pro/v1.1-ultra`            | Ultra-detail editorial         |
| fal.ai · Recraft   | `fal-ai/recraft-v3`                     | Design / vector / brand marks  |
| fal.ai · Ideogram  | `fal-ai/ideogram/v2`                    | When text *must* be in-image   |
| fal.ai · Kling     | `fal-ai/kling-video/v2.5-turbo/pro/...` | Cinematic 5–10 s video         |

**Best-of-N**: ask for 1–4 variants in parallel, auto-pick the one with the
cleanest layout.

### Compose Editor — live text overlay

Paste a generated image (or any URL), pick a template
(`hero_light` · `problem_dark` · `cta_light` · `story_*` · `stat_card` ·
`linkedin_wide` · `quote_card`), then edit:

`eyebrow` · `headline` · `accent` (italic-serif substring) · `sub` ·
`cta` · `footerUrl` · brand mark

Live SVG/PNG preview, zero AI spend.

### Canvas — multi-asset composer

Drag, resize, and stack generated assets into carousels and side-by-side
variants. Export each layer as a PNG.

### ✦ AI prompt variants *(optional)*

Click **✦ AI variants** to rewrite a rough prompt into 4 polished versions.
Requires a `LOVABLE_API_KEY` (free tier available); rest of the studio
works without it.

---

## Stack

| Layer       | Choice                                                       |
| ----------- | ------------------------------------------------------------ |
| Framework   | [TanStack Start](https://tanstack.com/start) (Vite + React)  |
| Runtime     | [Bun](https://bun.sh) (dev) · Cloudflare Workers (prod)       |
| Generation  | [fal.ai](https://fal.ai) — Seedream, Flux, Kling              |
| Persistence | Browser `localStorage` — single user, single device           |
| Styling     | Tailwind v4 · shadcn/ui · Radix primitives                    |
| Language    | TypeScript everywhere                                         |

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

> The `/_authenticated` directory is a leftover convention from a prior
> auth-gated build — it's now a pass-through layout. Routes there are
> just "the main app surface."

---

## Customising

### Add a style preset

Open [`src/lib/marketing-styles.ts`](./src/lib/marketing-styles.ts). Each
preset is a single object — paste a new one with your own prompt clause and
recommended composer template, drop a showcase image into
`src/assets/showcase/`, and it appears in the Studio picker immediately.

### Add an overlay template

[`src/lib/composers.ts`](./src/lib/composers.ts) defines every SVG template.
Add a new one and register it in `COMPOSE_TEMPLATES` to use from the
Compose Editor.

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

## Want the managed version?

This repo is the studio in its open, self-hosted form. We also run a
**hosted, multi-user cloud build** at
[manudesign.theaiinternship.com](https://manudesign.theaiinternship.com)
with team accounts, persistent project history, and brand-tuned style
presets for your company.

Interested? **[hello@theaiinternship.com](mailto:hello@theaiinternship.com)**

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
- New providers (Replicate, Together, OpenAI Images, …).
- Bug fixes with a clear repro.

---

## License

[MIT](./LICENSE). Use it, fork it, ship it.

If you build something with this, ⭐ the repo and
[tell me](https://github.com/manujajay) — I'd love to see.

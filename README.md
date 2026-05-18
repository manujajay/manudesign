# Manu Design

> Self-hosted, open-source AI design studio. Generate cinematic, on-brand
> marketing images and videos. Edit text overlays in the browser. Bring a
> fal.ai key and you're running in 60 seconds.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Built with TanStack Start](https://img.shields.io/badge/built%20with-TanStack%20Start-1d6f42)](https://tanstack.com/start)
[![Powered by fal.ai](https://img.shields.io/badge/powered%20by-fal.ai-7c3aed)](https://fal.ai)

Most AI image tools can't keep text crisp or brand-consistent. **Manu Design**
is a thin studio over [fal.ai](https://fal.ai) (Seedream v4 / Flux Pro / Kling
video) with a built-in SVG text-overlay layer: typography rendered server-side,
not by the model. Text stays sharp, brand stays on.

---

## Why

- **One key, zero accounts.** Paste a fal.ai key, run `bun dev`, you're in.
  Your history lives in your browser's localStorage — no signups, no cloud.
- **Crisp text every time.** Headlines, eyebrows, and CTAs render through an
  SVG compose layer, not the image model. No blurry letters, ever.
- **15 curated marketing aesthetics.** Apple Minimal, Nike Bold,
  Aesop × Jacquemus, Warm Analog Film, Editorial Chromatic, MrBeast
  Thumbnail, Hormozi Yellow, Linear/Vercel SaaS, TikTok Native, and more —
  each with its own composer, lighting model, and copy block.
- **Image + video, same flow.** Same prompt, same style preset, swap
  `mode: single` for `mode: video` and you get Kling 2.5 Turbo Pro.
- **Live text editor.** Tweak headline, eyebrow, accent, CTA — the SVG
  re-renders in ~300ms with zero AI spend.
- **MIT licensed.** Fork it, ship it, sell it. No strings.

---

## Quick start

```bash
git clone https://github.com/manujajay/manudesign.git
cd manudesign

bun install                       # or: npm install
echo "FAL_KEY=$YOUR_FAL_KEY" > .env
bun dev                           # → http://localhost:5173
```

Open <http://localhost:5173/studio>. Type a prompt, pick a style, hit
**Generate**. That's it.

### What you need

- [Bun](https://bun.sh) ≥ 1.1 (or Node 22+ with `npm`)
- A [fal.ai](https://fal.ai/dashboard/keys) API key (free tier covers
  experimentation; pay-as-you-go after)

### What you don't need

- A Supabase project, a Postgres database, an account system — all stripped.
- A Lovable account.
- Any cloud anything. It's a local-first dev tool.

---

## Features

### Studio — image & video generation

Prompt → style preset → aspect → **Generate**. Behind the scenes:

- **fal.ai Seedream v4** for photoreal stills (recommended default)
- **fal.ai Flux Pro 1.1 Ultra** for max-detail imagery
- **fal.ai Kling 2.5 Turbo Pro** for 5–10s video (16:9, 9:16, 1:1)
- **fal.ai Recraft v3 / Ideogram v2** for design-style imagery with legible
  type baked in

Best-of-N generation: ask for 1–4 variants in parallel, auto-pick the one
with the cleanest layout.

### Compose Editor — live text overlay

Paste a generated image (or any URL), pick a template
(`hero_light`, `problem_dark`, `cta_light`, `story_*`, `stat_card`,
`linkedin_wide`, `quote_card`, etc.), and edit:

- `eyebrow` · `headline` · `accent` (italic serif substring)
- `sub` · `cta` · `footerUrl` · brand mark

Live SVG/PNG preview, no AI spend. Built-in WCAG-AA contrast check tells
you when text-over-image gets unreadable, with one-click theme flip to fix.

### Canvas — multi-asset composer

Drag, resize, and stack generated assets into carousels and side-by-side
variants.

### AI prompt variants *(optional)*

Click **✦ AI variants** to rewrite your rough prompt into 4 polished
versions. Requires a `LOVABLE_API_KEY` (free tier available).

---

## Stack

| Layer       | Choice                                                      |
| ----------- | ----------------------------------------------------------- |
| Framework   | [TanStack Start](https://tanstack.com/start) (Vite + React) |
| Runtime     | [Bun](https://bun.sh) (dev) · Cloudflare Workers (prod)      |
| Generation  | [fal.ai](https://fal.ai) — Seedream, Flux, Kling             |
| Persistence | Browser `localStorage` — single user, single device          |
| Styling     | Tailwind v4 · shadcn/ui · Radix primitives                   |
| Type system | TypeScript everywhere                                        |

---

## Project layout

```
src/
├── routes/
│   ├── index.tsx                # Landing page
│   ├── _authenticated/
│   │   ├── studio.tsx           # Generate images and video
│   │   ├── compose-editor.tsx   # Edit text overlay on existing image
│   │   └── canvas.tsx           # Multi-asset compositor
├── lib/
│   ├── marketing-styles.ts      # 15 curated style presets — add your own
│   ├── composers.ts             # SVG overlay templates (hero, story, …)
│   ├── generate.core.ts         # Provider-agnostic generation pipeline
│   ├── generation-history.ts    # localStorage-backed history
│   └── contrast-check.ts        # WCAG-AA contrast analyzer
├── components/                  # UI primitives + studio controls
└── server.ts                    # Cloudflare Worker entry
```

The path `/_authenticated` is a leftover convention from a prior
auth-gated build — it's now a pass-through. Routes there are just
"the main app surface."

---

## Customising

### Add a style preset

Open [`src/lib/marketing-styles.ts`](./src/lib/marketing-styles.ts). Each
preset is a single object — paste a new one with your own prompt clause,
recommended composer template, and (optionally) a showcase image dropped
into `src/assets/showcase/`. It'll appear in the Studio style picker
immediately.

### Add an overlay template

[`src/lib/composers.ts`](./src/lib/composers.ts) defines every SVG
template — `hero_light`, `quote_card`, etc. Add a new one and register
it in `COMPOSE_TEMPLATES` to use from the Compose Editor.

### Add a model provider

[`src/lib/generate.core.ts`](./src/lib/generate.core.ts) routes generation
to fal.ai today. Wiring up Replicate, Together, or any other provider is
~30 lines: add a `case` to `runProvider` and a model option in the
Studio's `MODELS_BY_PROVIDER`.

---

## Deploying

Production target is **Cloudflare Workers** via Wrangler.

```bash
bun run build
bunx wrangler deploy
bunx wrangler secret put FAL_KEY
bunx wrangler secret put LOVABLE_API_KEY    # optional
```

The Vite build inlines no secrets — every key is read at runtime from
`process.env` (server) or `import.meta.env` (client). Self-host on Vercel,
Netlify, Fly, or any Node-compatible host the same way.

---

## Security

- **Never commit `.env`** — it's already in `.gitignore`.
- The `FAL_KEY` is server-side only; it never reaches the browser. All
  fal.ai calls go through TanStack server functions.
- `LOVABLE_API_KEY` is also server-side only.
- If you accidentally push a key, rotate it in the provider dashboard
  *first*, then rewrite history with
  [`git filter-repo`](https://github.com/newren/git-filter-repo).

Found a vulnerability? See [SECURITY.md](./SECURITY.md).

---

## Contributing

PRs welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md).

The easy wins:

- New marketing style presets (drop one in `marketing-styles.ts` +
  showcase image).
- New compose templates (typography overlays).
- New providers (Replicate, Together, OpenAI image, …).
- Bug fixes with a clear repro.

---

## License

[MIT](./LICENSE). Use it, fork it, ship it.

If you build something with this, ⭐ the repo and
[tell me](https://github.com/manujajay) — I'd love to see.

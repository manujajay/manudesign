# Manu Design

> Brand-locked AI marketing image API. Bring a FAL key, generate on-brand carousels, hero shots, and stat cards with legible text overlays — agent-ready.

![hero](docs/hero.png)

Most AI image wrappers can't keep text legible or brand-consistent. Manu Design is a thin server on top of FAL (Seedream v4) + Lovable AI Gateway that adds:

- **SVG compose layer** — typography, brand marks, and CTA overlays rendered server-side, not by the model. Text is always crisp.
- **QA + best-of-N scoring** — generate N variants in parallel, auto-pick the one with the cleanest layout / no headline overflow.
- **Archive replication** — every flagship asset is saved with its exact prompt, model, and composer. `POST /api/public/replicate` reruns it with your copy.
- **Carousel generator** — 1 call → up to 10 on-brand slides.
- **Quality-safe delivery** — every response includes an `archive.url` to a `.zip` of the full-resolution PNGs + SVG overlays, so chat clients (WhatsApp, Slack, email) can't recompress your assets.
- **Agent-ready** — debug mode returns resolved provider/model/prompt; built for Claude, ChatGPT custom GPTs, and Hermes-style skills.

## Quick start

```bash
git clone https://github.com/<you>/manu-design.git
cd manu-design
cp .env.example .env   # fill in FAL_KEY + MAVEY_API_KEY at minimum
bun install
bun run dev
```

Open http://localhost:3000 — the Studio UI lets you generate without writing code.

## API

All endpoints require `Authorization: Bearer $MAVEY_API_KEY`.

### Generate one slide

```bash
curl -X POST https://your-host.com/api/public/generate \
  -H "Authorization: Bearer $MAVEY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "soft portrait, cream linen, golden hour, lots of empty wall above",
    "marketingStyle": "warm-analog-film",
    "aspect": "4:5",
    "bestOf": 3,
    "compose": {
      "template": "hero_light",
      "copy": {
        "eyebrow": "TRAINING THE AI-NATIVE WORKFORCE",
        "headline": "We train ambitious people to build",
        "accent": "with AI",
        "footerUrl": "yourdomain.com"
      }
    }
  }'
```

### Replicate an archive asset with your copy

```bash
curl -X POST https://your-host.com/api/public/replicate \
  -H "Authorization: Bearer $MAVEY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "id": "warm_analog_01_hero_light",
    "overrides": {
      "compose": { "copy": { "headline": "Your headline here" } }
    }
  }'
```

Pass `"noCompose": true` in overrides to skip the brand text overlay entirely (raw image only).

### Carousel (multi-slide)

```bash
curl -X POST https://your-host.com/api/public/carousel \
  -H "Authorization: Bearer $MAVEY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{ "marketingStyle": "editorial-chromatic", "slides": [ {...}, {...} ] }'
```

Full schema: `GET /docs` on a running server.

## Use with Claude / ChatGPT / Hermes agents

Tell your agent:

> You can call `POST https://your-host.com/api/public/replicate` with `Authorization: Bearer <key>`. Pass `{"id":"<archive_id>","overrides":{"compose":{"copy":{"headline":"…"}}}}` to remix any archive asset with new copy. Use `noCompose: true` if you want the raw image without brand text overlay. See full archive list at `GET /api/public/archive`.

That's the whole skill.

## Architecture

```
Client → /api/public/* (bearer auth)
       → src/lib/generate.core.ts
           ├── resolveProviderAndModel()  ← FAL vs Lovable Gateway
           ├── generate N variants in parallel
           ├── composeFromImageUrl()      ← SVG text overlay
           ├── QA scoring                 ← pick the best
           └── log to generation_logs
       → JSON { media, composed.svg, composed.pngDataUrl, qa, debug? }
```

- **Frontend**: TanStack Start + React 19 + Tailwind v4
- **Backend**: TanStack server routes (Cloudflare Workers compatible)
- **DB**: Supabase (Lovable Cloud)
- **Image gen**: FAL Seedream v4, Lovable AI Gateway (Gemini)

## Self-hosting

This template runs on Lovable but the code is portable. To self-host on Cloudflare/Vercel:

1. Provision your own Supabase project, apply `supabase/migrations/*`.
2. Set env vars from `.env.example` in your host's secret manager.
3. `bun run build` and deploy `dist/`.

## License

MIT. Bring your own keys, build whatever you want.

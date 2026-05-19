# Changelog

All notable changes to this project are tracked here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versioning: [SemVer](https://semver.org/).

## [Unreleased]

## [0.1.0] — 2026-05-19

### First public release

Local-first, single-user AI design studio. No backend, no accounts, no DB.
Bring a fal.ai key and you're running.

### Added
- **Studio** — prompt-driven image and video generation with 14 curated
  marketing-style presets (Editorial Chromatic, Warm Analog Film,
  Aesop × Jacquemus, Apple Minimal, Nike Bold, Bartlett Editorial,
  MrBeast Thumbnail, Hormozi Yellow, Linear / Vercel SaaS, Liquid Death,
  TikTok Native, and more).
- **Compose Editor** — live SVG/PNG text-overlay editor over any image URL.
  Eyebrow / headline / accent / sub / CTA / brand mark. Built-in WCAG-AA
  contrast check with one-click theme flip.
- **Canvas** — multi-layer Canva-style compositor (drag, resize, rotate,
  stack, export PNG).
- **Best-of-N** — generate 1–4 image variants in parallel; auto-pick the
  cleanest layout.
- **Providers**: fal.ai (Seedream v4, Flux Pro, Flux Dev, Recraft v3,
  Ideogram v2, Kling video), Replicate (Flux 1.1 Pro / Ultra / Schnell,
  Ideogram v2), and the Lovable AI Gateway (Gemini for AI prompt variants
  and image editing).
- **Generation history** in browser `localStorage` with **Export JSON** /
  **Import JSON** for cross-device portability and an **Auto-download**
  toggle that saves every successful generation straight to disk
  (URL expiry at the provider becomes a non-issue).
- **Local-first persistence** — no DB, no account, no cloud lock-in.
- **CI** — GitHub Actions lint + build on every push and PR.
- **`.github/` scaffolding** — issue templates (bug, feature, new style
  preset), PR template, FUNDING.yml.
- **MIT** license · **SECURITY.md** · **CONTRIBUTING.md** ·
  **CODE_OF_CONDUCT.md**.

### Removed (since the private prototype)
- Supabase integration + auth gate + email allowlist.
- `/api/public/*` agent-callable REST surface (the public OSS build is
  local-first; the managed cloud version keeps the API).
- Chat feature + thread persistence.
- All internal email addresses, project IDs, and provider keys from the
  full git history (via `git filter-repo`).

### Roadmap
- Replicate provider adapter — **done in 0.1.0**
- OpenAI Images provider adapter
- Local ComfyUI provider (no API keys at all)
- Brand-kit JSON spec (logo, fonts, palette, voice) consumed by every composer
- Workflow YAML (declarative multi-step pipelines)
- `manudesign generate --style editorial-chromatic --prompt "…"` CLI

[Unreleased]: https://github.com/manujajay/manudesign/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/manujajay/manudesign/releases/tag/v0.1.0

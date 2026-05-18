# Contributing

Thanks for considering a contribution. This project is small and opinionated;
the bar for changes is "does it make the studio better for everyone, or just
for your fork."

## Getting set up

```bash
git clone https://github.com/YOUR-USERNAME/manudesign.git
cd manudesign
cp .env.example .env   # fill in your keys
bun install
bun run dev
```

## Before opening a PR

- `bun run lint` — must pass.
- `bun run format` — uses Prettier; run it.
- New env vars must be documented in `.env.example` *and* `README.md`.
- New API endpoints must include a doc entry in `src/routes/docs.tsx`.

## Things I'll happily merge

- New marketing style presets (add to `src/lib/marketing-styles.ts` with a
  matching showcase image in `src/assets/showcase/`).
- New compose templates (typography overlays).
- New providers — fal models, Replicate, Together, etc. Wire them into
  `src/lib/generate.core.ts`.
- Bug fixes with a clear repro.
- Doc fixes — typos, broken links, clearer setup instructions.

## Things I'll probably ask you to rework

- New top-level dependencies. Reach for what's already installed first.
- UI rewrites without a screenshot.
- Anything that hardcodes a brand, email, or project URL — see why in
  [SECURITY.md](./SECURITY.md).

## Security

If you find a vulnerability, please don't open a public issue. See
[SECURITY.md](./SECURITY.md) for how to report.

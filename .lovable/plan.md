## What's wrong now

In the **Past batches archive**, each item is just a clickable thumbnail (`AssetThumb`) — no prompt, model, provider, format, or copy visible. The batch only shows model/provider once at the top in a small line. You also can't reuse a past item's settings in the Studio above.

## Plan

### 1. Make archive batch headers carry all batch-level settings

In `BatchSection` (src/routes/index.tsx ~1064), add a meta strip under the title showing:
- Provider · Model (already in JSON, currently unused in UI)
- Asset count · Format
- A truncated **Base prompt** with a "Show full" disclosure

### 2. Make every archive card show its full settings inline

Replace `AssetThumb` with a richer `AssetCard` that always renders, beneath the image:
- Title + format (e.g. `1080×1350`)
- Composer tag (e.g. `hero_light`)
- **Prompt** (line-clamped, expandable via `<details>`)
- **Copy block**: eyebrow / headline / sub (from `a.copy`)
- Inherited Provider + Model chips (from the parent batch)
- Buttons:
  - **Download** (current behavior, moved off the whole-card click)
  - **Copy prompt** (clipboard)
  - **Use in Studio** → prefills the Studio form above with this prompt + matching marketing style + aspect derived from width/height, then scrolls to top

### 3. Wire "Use in Studio" prefill

- Lift the Studio form state (`prompt`, `styleId`, `aspect`, `mode`) into the `Page` component, or expose a small `useStudioPrefill` event bus (simple `window.dispatchEvent` + `useEffect` listener) so `Gallery` can prefill without prop-drilling through every component.
- Map batch id → `MarketingStyleId` (e.g. `editorial_chromatic` → `editorial-chromatic`, `warm_analog_film` → `warm-analog-film`); fall back to current style if no match.
- Derive aspect from `width`/`height` (1080×1350 → `4:5`, square → `1:1`, etc.).

### 4. Also pre-populate the Studio's own result cards better

The Studio result cards already show prompt + provider + model after the last change. Verify the "Edit" panel's `SettingsEditor` shows the current `provider`/`model`/`aspect`/`prompt` pre-filled (not blank) — quick read of `SettingsEditor` to confirm; fix any field that defaults instead of reading from `spec`.

### 5. Keep it scannable on mobile (822px viewport)

- Archive grid stays `sm:grid-cols-2 lg:grid-cols-3`, but each card becomes taller with the metadata block.
- Prompt collapses to 3 lines by default; tap to expand.
- Buttons wrap into a single row of icon-labels.

### Files touched

- `src/routes/index.tsx` — `BatchSection`, replace `AssetThumb` with `AssetCard`, add prefill bridge, audit `SettingsEditor` defaults.

No backend, no new deps.
## Goal

Add a **Marketing Style** preset library to the top-of-page generator. Style sets the *visual + copy tone* (palette, type, mood, caption language). Existing slot roles (hook / body / CTA / hero) keep controlling *composition*. The final prompt = `STYLE_PROMPT + SLOT_PROMPT + user idea`.

## The 12 presets (4 niches × 3 each)

### Mobile / short-form editor
1. **Mobile Editing Club** — punchy zoom-ins, bold sans caption bar bottom-center, glow outlines, meme cutouts, saturated mobile-screen look, arrows + circles, "POV:" hooks.
2. **Jordi / Colin & Samir** — clean YouTube creator frame, soft daylight, oversized white caption with black stroke, single subject, shallow DOF.
3. **TikTok Native** — vertical 9:16 framing language, native UI feel, hand-held energy, trending sticker placements, sans-serif system font caption.

### Founder / personal brand
4. **Hormozi Yellow** — talking-head, black bg, *huge* yellow Impact caption, 3-word hooks, high contrast, gym/office set.
5. **Gary Vee Hustle** — candid backstage feel, multi-cam vibe, red/white captions, urgent verbs, motion blur.
6. **Steven Bartlett Editorial** — moody cinematic, warm key light, serif lower-third, podcast-set aesthetic, quiet authority.

### DTC / product brand
7. **Apple Minimal** — single product, infinite white seamless, San Francisco-style type, generous negative space, soft shadow.
8. **Nike Bold** — athlete in motion, gritty texture, condensed black caps headline, single-word hook ("RUN."), high-contrast B&W or one accent.
9. **Liquid Death / Gymshark Irreverent** — heavy metal poster type, dark grunge, oversized product, deadpan tagline.

### Viral + SaaS + luxury
10. **MrBeast Thumbnail** — exaggerated face reaction, neon outlines, arrows, before/after split, blown-out saturation, money/stacks props.
11. **Linear / Vercel SaaS** — dark gradient bg, glassy UI screenshot, mono caption, subtle grid, neon accent glow.
12. **Aesop / Jacquemus Editorial** — film grain, muted palette, didone/serif type, oversized negative space, fashion-magazine crop.

Each preset is a record:
```ts
{ id, label, niche, stylePrompt, negativePrompt?, suggestedAspect, captionFont, accentColor }
```

## UX

In the top controls bar, add a **Style** pill row above (or beside) the existing Provider/Model/Media pills:
- Grouped by niche with a small label chip ("Editor • Founder • Brand • Viral").
- Selected style shows a tiny swatch (accentColor) + caption font name.
- Default: `none` (current behavior — no style injection).
- Style choice is **global** to the run; slot roles still vary per slide.

## Prompt composition

In `generate.functions.ts`, when `styleId` is present:
```
finalPrompt = `${STYLES[styleId].stylePrompt}\n\n${SLOT_ROLES[role].prompt}\n\nSubject: ${userIdea}`
```
- Pass `negativePrompt` to fal-seedream when supported.
- Aspect ratio: if style has `suggestedAspect` and user hasn't overridden, use it.
- For video provider, append motion hints from the style (e.g. Hormozi → "tight talking-head, minimal motion"; Nike → "fast whip-pan, slow-mo stride").

## Files to change

- `src/lib/marketing-styles.ts` *(new)* — the 12 presets as a typed const map. Pure data, client-safe.
- `src/lib/generate.functions.ts` — add `styleId` to `GenerateInput` (zod optional), import presets, compose final prompt + apply suggestedAspect/negativePrompt.
- `src/routes/index.tsx` — add `Style` to `Settings`, render grouped style picker pills, default `none`, pass `styleId` to the server fn.

No backend, schema, or auth changes. No new packages.

## Out of scope

- Per-slide style override (we chose global).
- Custom user-saved styles.
- Auto-suggesting a style from the idea text (could be a later add).

// Starter prompts: ready-to-use seeds users can adapt. Pure data, client-safe.

export type PromptStarter = {
  id: string;
  label: string;
  emoji: string;
  prompt: string;
};

export const PROMPT_STARTERS: PromptStarter[] = [
  {
    id: "course-launch",
    label: "Course launch",
    emoji: "🎓",
    prompt:
      "AI bootcamp cohort launch — confident young professional in golden-hour light, holding a laptop, soft bokeh of a modern co-working space behind, generous empty space top-left for headline",
  },
  {
    id: "podcast-clip",
    label: "Podcast clip",
    emoji: "🎙",
    prompt:
      "Cinematic podcast still — two founders mid-laugh across a warm wood table, vintage SM7B mic in foreground, moody amber key light, shallow depth of field",
  },
  {
    id: "product-hero",
    label: "Product hero",
    emoji: "📱",
    prompt:
      "Hero product shot of a sleek matte-black device floating against a peach-to-lavender gradient backdrop, hard directional sunlight, long sculptural shadow, Carl Kleiner still-life energy",
  },
  {
    id: "saas-feature",
    label: "SaaS feature",
    emoji: "✦",
    prompt:
      "Abstract SaaS feature visual — translucent glass UI panels stacking in mid-air over a soft cream studio backdrop, subtle iridescent reflections, Linear/Vercel minimal energy, lots of negative space",
  },
  {
    id: "community-event",
    label: "Community event",
    emoji: "🫶",
    prompt:
      "Warm community kickoff — diverse group of creatives gathered around a glowing screen at a long wood table, candid laughter, dusk window light, documentary editorial feel",
  },
  {
    id: "founder-portrait",
    label: "Founder portrait",
    emoji: "👤",
    prompt:
      "Editorial founder portrait — confident face half-lit by window light against a pale concrete wall, soft natural skin texture, James Turrell color wash on the empty wall behind, room for headline top-right",
  },
  {
    id: "before-after",
    label: "Before / after",
    emoji: "↔",
    prompt:
      "Split-frame transformation — desaturated cluttered desk on the left vs minimal organized creative workspace on the right, same camera angle, dramatic before-after energy, magazine spread feel",
  },
  {
    id: "hot-take",
    label: "Hot take",
    emoji: "🔥",
    prompt:
      "Punchy single-subject shot for a contrarian hook — close-up of an open laptop on fire (stylized practical effect), deep black backdrop, sparks frozen mid-air, dramatic rim light, viral thumbnail energy",
  },
];

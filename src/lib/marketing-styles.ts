// Marketing style presets — tone layer that composes with slot composition.
// Pure data, client-safe.

export type MarketingStyleId =
  | "none"
  | "editorial-chromatic"
  | "warm-analog-film"
  | "mobile-editing-club"
  | "jordi-colin-samir"
  | "tiktok-native"
  | "hormozi-yellow"
  | "gary-vee-hustle"
  | "bartlett-editorial"
  | "apple-minimal"
  | "nike-bold"
  | "liquid-death"
  | "mrbeast-thumbnail"
  | "linear-vercel-saas"
  | "aesop-jacquemus";

export type MarketingNiche = "Featured" | "Editor" | "Founder" | "Brand" | "Viral";

export type MarketingStyle = {
  id: MarketingStyleId;
  label: string;
  niche: MarketingNiche;
  hint: string;
  accent: string; // hex
  captionFont: string;
  stylePrompt: string;
  negativePrompt?: string;
  suggestedAspect?: "4:5" | "1:1" | "16:9" | "9:16" | "3:4";
  motionHint?: string;
};

export const MARKETING_STYLES: MarketingStyle[] = [
  {
    id: "none",
    label: "None",
    niche: "Editor",
    hint: "Use slot composition only",
    accent: "#8a8aa0",
    captionFont: "—",
    stylePrompt: "",
  },
  // ── Featured house styles ─────────────────────────────────────────────
  {
    id: "editorial-chromatic",
    label: "Editorial Chromatic",
    niche: "Featured",
    hint: "Magazine cinema · saturated yet refined",
    accent: "#ff5a3d",
    captionFont: "Instrument Serif",
    stylePrompt:
      "Editorial chromatic aesthetic: high-end magazine cinematography with saturated yet refined color, painterly key light, deliberate complementary color blocking (warm subject vs cool environment, or vice-versa), shallow depth of field, fashion-editorial framing, oversized serif headline space, controlled film highlight rolloff, premium cover-story gravitas.",
    negativePrompt: "flat lighting, muddy color, washed out, amateur",
    suggestedAspect: "4:5",
    motionHint: "slow dolly-in, gentle parallax, controlled grain",
  },
  {
    id: "warm-analog-film",
    label: "Warm Analog Film",
    niche: "Featured",
    hint: "Portra 400 · soft amber sun",
    accent: "#d99a5b",
    captionFont: "Instrument Serif",
    stylePrompt:
      "Warm analog 35mm film aesthetic: Kodak Portra 400 color science, golden-hour amber key, soft halation around highlights, gentle film grain, creamy skin tones, warm cast in shadows, slight lens vignette, nostalgic faded contrast curve, hand-printed photograph feel, generous calm negative space.",
    negativePrompt: "digital sharpness, neon, cool blue cast, plastic look",
    suggestedAspect: "4:5",
    motionHint: "drifting handheld, slow zoom, lens breathing",
  },
  // ── Mobile / short-form editors ───────────────────────────────────────
  {
    id: "mobile-editing-club",
    label: "Mobile Editing Club",
    niche: "Editor",
    hint: "Zoom punches, meme overlays",
    accent: "#ffe14a",
    captionFont: "Inter Black",
    stylePrompt:
      "Mobile-first short-form editor aesthetic: high-saturation phone screen feel, punchy zoom-in framing, bold sans-serif caption bar at bottom center with thick black stroke, glowing outline cutouts, meme-style sticker overlays, arrows and circle highlights, candid POV energy.",
    negativePrompt: "muted, washed-out, corporate, stock-photo",
    suggestedAspect: "9:16",
    motionHint: "fast zoom punches, snap cuts, hand-held POV",
  },
  {
    id: "jordi-colin-samir",
    label: "Jordi / Colin & Samir",
    niche: "Editor",
    hint: "Clean YouTube creator frame",
    accent: "#ffffff",
    captionFont: "Inter Bold",
    stylePrompt:
      "Polished YouTube creator look: soft daylight key, single subject in shallow depth of field, clean modern set, oversized white caption with crisp black stroke, balanced rule-of-thirds composition, premium 4K creator-camera feel.",
    suggestedAspect: "16:9",
    motionHint: "smooth gimbal push-in, gentle parallax",
  },
  {
    id: "tiktok-native",
    label: "TikTok Native",
    niche: "Editor",
    hint: "Vertical, hand-held, native UI",
    accent: "#ff0050",
    captionFont: "SF Pro",
    stylePrompt:
      "Native TikTok vertical aesthetic: 9:16 hand-held framing, natural light, candid energy, system-sans white caption with subtle drop shadow, trending sticker placements, slightly imperfect amateur authenticity.",
    suggestedAspect: "9:16",
    motionHint: "hand-held shake, quick transitions",
  },
  // ── Founder / personal brand ──────────────────────────────────────────
  {
    id: "hormozi-yellow",
    label: "Hormozi Yellow",
    niche: "Founder",
    hint: "Black bg, huge yellow caption",
    accent: "#ffd400",
    captionFont: "Impact",
    stylePrompt:
      "Alex Hormozi style: stark black backdrop, single talking-head subject in muscle-fit black tee, dramatic key light, massive bold yellow Impact-style caption with black stroke filling the lower half, three-word punch hook, extreme contrast, gym or stark office set.",
    negativePrompt: "soft pastel, busy background, low contrast",
    suggestedAspect: "1:1",
    motionHint: "tight locked-off talking head, minimal motion",
  },
  {
    id: "gary-vee-hustle",
    label: "Gary Vee Hustle",
    niche: "Founder",
    hint: "Backstage, urgent, red captions",
    accent: "#e8332b",
    captionFont: "Bebas Neue",
    stylePrompt:
      "Backstage hustle documentary aesthetic: multi-cam candid energy, motion blur on subject, busy office or green-room background, red and white condensed caps captions, urgent body language, raw unpolished authenticity.",
    suggestedAspect: "4:5",
    motionHint: "handheld whip pans, ambient crowd motion",
  },
  {
    id: "bartlett-editorial",
    label: "Steven Bartlett Editorial",
    niche: "Founder",
    hint: "Moody cinematic podcast",
    accent: "#c9a86a",
    captionFont: "Tiempos Serif",
    stylePrompt:
      "Diary of a CEO podcast aesthetic: moody cinematic lighting, warm amber key, deep shadows, premium podcast studio set, two-camera interview framing, elegant serif lower-third caption, quiet authority and gravitas.",
    suggestedAspect: "16:9",
    motionHint: "slow cinematic push-in, near-still",
  },
  // ── DTC / product brands ──────────────────────────────────────────────
  {
    id: "apple-minimal",
    label: "Apple Minimal",
    niche: "Brand",
    hint: "Infinite white, single product",
    accent: "#1d1d1f",
    captionFont: "SF Pro Display",
    stylePrompt:
      "Apple keynote product photography: single hero product floating on infinite seamless pure white backdrop, soft directional studio key, perfectly clean reflection, generous negative space, geometric center composition, premium minimalism.",
    negativePrompt: "cluttered, busy, textured background, props",
    suggestedAspect: "1:1",
    motionHint: "slow orbital camera, locked subject",
  },
  {
    id: "nike-bold",
    label: "Nike Bold",
    niche: "Brand",
    hint: "Athlete motion, gritty, B&W",
    accent: "#ff5a00",
    captionFont: "Futura Black Condensed",
    stylePrompt:
      "Nike campaign aesthetic: athlete frozen mid-motion, gritty high-contrast black and white with one accent color, sweat and texture, condensed black caps single-word headline, dramatic side light, raw urban or stadium environment.",
    suggestedAspect: "4:5",
    motionHint: "slow-mo stride, fast whip pan, sweat detail",
  },
  {
    id: "liquid-death",
    label: "Liquid Death / Gymshark",
    niche: "Brand",
    hint: "Irreverent, grunge, deadpan",
    accent: "#00ff88",
    captionFont: "Metal Mania",
    stylePrompt:
      "Irreverent DTC brand aesthetic: heavy metal poster typography, dark grunge texture, oversized hero product slightly off-center, deadpan tagline energy, skull and chain visual language, anti-corporate punk attitude.",
    suggestedAspect: "4:5",
    motionHint: "fast cut chaos, mosh-pit energy",
  },
  // ── Viral + SaaS + luxury ─────────────────────────────────────────────
  {
    id: "mrbeast-thumbnail",
    label: "MrBeast Thumbnail",
    niche: "Viral",
    hint: "Exaggerated face, neon outlines",
    accent: "#ff1f1f",
    captionFont: "Komika",
    stylePrompt:
      "MrBeast YouTube thumbnail aesthetic: exaggerated open-mouth shocked face reaction, neon glowing outlines around subject, bold red arrows and circle highlights, before/after split layout, blown-out saturation, money or extreme prop in frame, maximum stopping power.",
    negativePrompt: "subtle, minimal, muted, elegant",
    suggestedAspect: "16:9",
    motionHint: "zoom shock cut, prop reveal",
  },
  {
    id: "linear-vercel-saas",
    label: "Linear / Vercel SaaS",
    niche: "Viral",
    hint: "Dark gradient, glass UI",
    accent: "#7c5cff",
    captionFont: "Geist Mono",
    stylePrompt:
      "Modern SaaS launch aesthetic: deep dark gradient background with subtle grid, floating glassy product UI screenshot with soft neon glow, monospace caption, refined neon accent edge-lighting, Linear/Vercel/Arc visual language, sophisticated tech minimalism.",
    suggestedAspect: "16:9",
    motionHint: "parallax UI layers, subtle glow pulse",
  },
  {
    id: "aesop-jacquemus",
    label: "Aesop / Jacquemus Editorial",
    niche: "Viral",
    hint: "Film grain, serif, negative space",
    accent: "#b8a48a",
    captionFont: "Didone Serif",
    stylePrompt:
      "Luxury editorial aesthetic: muted natural palette of sand, bone, and clay, fine film grain, oversized didone serif typography, generous negative space, fashion-magazine cropping, sun-soft daylight, refined Aesop/Jacquemus minimalism.",
    suggestedAspect: "4:5",
    motionHint: "slow drift, subtle wind movement",
  },
];

export const STYLE_MAP: Record<MarketingStyleId, MarketingStyle> = Object.fromEntries(
  MARKETING_STYLES.map((s) => [s.id, s]),
) as Record<MarketingStyleId, MarketingStyle>;

export const STYLE_NICHES: MarketingNiche[] = ["Featured", "Editor", "Founder", "Brand", "Viral"];

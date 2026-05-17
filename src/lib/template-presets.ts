// Carousel / post layout presets per compose template.
//
// Each preset bundles a template + aspect + recommended typography metrics
// (mirrors src/lib/layout-fit.ts → metricsFor so callers see the SAME numbers
// the renderer will actually use) + a sample copy shape. Carousel presets
// chain multiple slide presets so a user can generate a consistent multi-slide
// post in one call to POST /api/public/carousel.
//
// Surfaced via GET /api/public/presets and consumed by the docs page.

import type { AspectRatio } from "./slide-types";
import type { ComposeTemplate, ComposeCopy } from "./composers";

export type TemplateTypography = {
  /** Outer padding on every edge, px. */
  pad: number;
  /** Headline base size in px (auto-shrinks down to minHeadPx if it overflows). */
  baseHeadPx: number;
  minHeadPx: number;
  /** Max wrapped lines before the headline shrinks. */
  headMaxLines: number;
  /** Subtext base / min sizes and max lines. */
  baseSubPx: number;
  minSubPx: number;
  maxSubLines: number;
  /** Eyebrow + footer URL rendering hints (sizes the composer uses today). */
  eyebrowPx: number;
  footerPx: number;
  /** Font families used by composers.ts so designers can mirror them in tools. */
  headlineFont: string;
  accentFont: string;
  bodyFont: string;
  monoFont: string;
};

export type LayoutPreset = {
  id: string;
  label: string;
  description: string;
  template: ComposeTemplate;
  aspect: AspectRatio;
  canvas: { w: number; h: number };
  typography: TemplateTypography;
  /** Suggested starter copy — ready to paste into /generate or /carousel. */
  sampleCopy: ComposeCopy;
};

export type CarouselPreset = {
  id: string;
  label: string;
  description: string;
  /** Shared defaults applied at the carousel level. */
  defaults: {
    aspect: AspectRatio;
    role: string;
    roleDescription: string;
    stylePreset: "editorial" | "brutalist" | "vapor" | "analog" | "neon" | "studio";
    marketingStyle: string;
  };
  /** Ordered slide presets used in this carousel. */
  slides: Array<{
    presetId: string;
    /** Copy override merged on top of the preset's sampleCopy. */
    copy?: Partial<ComposeCopy>;
  }>;
};

const ASPECT_DIM: Record<AspectRatio, { w: number; h: number }> = {
  "4:5": { w: 1080, h: 1350 },
  "1:1": { w: 1080, h: 1080 },
  "16:9": { w: 1920, h: 1080 },
  "9:16": { w: 1080, h: 1920 },
  "3:4": { w: 1080, h: 1440 },
};

// Mirror metricsFor() from layout-fit.ts so the docs match the renderer.
function typoFor(template: ComposeTemplate, aspect: AspectRatio): TemplateTypography {
  const isStory = template === "story_dark" || template === "story_light";
  const isWide = template === "linkedin_wide";
  const isStat = template === "stat_card";
  const isCta = template === "cta_light";
  return {
    pad: isStory ? 64 : isWide ? 56 : 70,
    headMaxLines: isStory ? 3 : isStat ? 3 : 2,
    baseHeadPx: isStat ? 180 : isStory ? 96 : isWide ? 72 : 88,
    minHeadPx: 56,
    baseSubPx: isCta ? 26 : isStory ? 24 : 22,
    minSubPx: 16,
    maxSubLines: aspect === "9:16" ? 5 : 4,
    eyebrowPx: 17,
    footerPx: 16,
    headlineFont: "'Neue Haas Grotesk Display Pro', 'Helvetica Neue', Arial, sans-serif",
    accentFont: "'GT Sectra', 'Cormorant Garamond', Georgia, serif",
    bodyFont: "'Inter', 'Helvetica Neue', Arial, sans-serif",
    monoFont: "'JetBrains Mono', 'IBM Plex Mono', ui-monospace, monospace",
  };
}

function preset(
  id: string,
  label: string,
  description: string,
  template: ComposeTemplate,
  aspect: AspectRatio,
  sampleCopy: ComposeCopy,
): LayoutPreset {
  return {
    id,
    label,
    description,
    template,
    aspect,
    canvas: ASPECT_DIM[aspect],
    typography: typoFor(template, aspect),
    sampleCopy,
  };
}

const BRAND = { brandLead: "the/", brandLabel: "AI INTERNSHIP" };

export const LAYOUT_PRESETS: LayoutPreset[] = [
  preset(
    "hero-portrait",
    "Hero — 4:5 portrait",
    "Light editorial hero for IG/LinkedIn feed. Eyebrow + italic-serif accent headline + sub + footer URL.",
    "hero_light",
    "4:5",
    {
      ...BRAND,
      eyebrow: "The pitch",
      headline: "We train ambitious people\nto build with AI.",
      accent: "with AI",
      sub: "Custom programs around your stack and team.",
      footerUrl: "theaiinternship.com",
    },
  ),
  preset(
    "hero-square",
    "Hero — 1:1 square",
    "Same hero layout, square crop for Instagram grid.",
    "hero_light",
    "1:1",
    {
      ...BRAND,
      eyebrow: "The pitch",
      headline: "Train your team\nto ship AI in weeks.",
      accent: "in weeks",
      sub: "Hands-on programs with your stack and team.",
      footerUrl: "theaiinternship.com",
    },
  ),
  preset(
    "problem-dark-portrait",
    "Problem — dark 4:5",
    "Dark architectural counterpart to hero_light. Best for problem framing slides.",
    "problem_dark",
    "4:5",
    {
      ...BRAND,
      eyebrow: "The problem",
      headline: "Most AI rollouts\nstall in weeks 2–4.",
      accent: "stall",
      sub: "Pilots demo well. Production never lands.",
      footerUrl: "theaiinternship.com",
    },
  ),
  preset(
    "story-dark-vertical",
    "Story — dark 9:16",
    "9:16 IG/TikTok story cover. Big headline, optional CTA pill at the bottom.",
    "story_dark",
    "9:16",
    {
      ...BRAND,
      eyebrow: "Inside the program",
      headline: "Ship real AI\nin 6 weeks.",
      accent: "real AI",
      sub: "Cohort kicks off March 4.",
      ctaLabel: "Apply now",
      footerUrl: "theaiinternship.com",
    },
  ),
  preset(
    "story-light-vertical",
    "Story — light 9:16",
    "Light variant of the 9:16 story cover for warmer brand moments.",
    "story_light",
    "9:16",
    {
      ...BRAND,
      eyebrow: "Cohort 04",
      headline: "Build with us.\nMarch 4 → April 12.",
      accent: "Build",
      sub: "Apply by Feb 18.",
      ctaLabel: "Apply",
      footerUrl: "theaiinternship.com",
    },
  ),
  preset(
    "quote-square",
    "Quote — 1:1 pull quote",
    "Pull-quote on a warm-lit dark scene. Headline = quoted line, sub = attribution.",
    "quote_card",
    "1:1",
    {
      ...BRAND,
      headline: "“They ship AI like a startup,\nnot a research lab.”",
      sub: "— Alex K., Director of Eng",
      footerUrl: "theaiinternship.com",
    },
  ),
  preset(
    "linkedin-wide",
    "LinkedIn — 16:9 banner",
    "1200×628-style LinkedIn banner. Left-aligned headline, sub, CTA pill, footer URL.",
    "linkedin_wide",
    "16:9",
    {
      ...BRAND,
      eyebrow: "Now booking Q2",
      headline: "Train your team to build with AI.",
      accent: "build with AI",
      sub: "Custom cohorts. Production-grade outcomes.",
      ctaLabel: "Book a call",
      footerUrl: "theaiinternship.com",
    },
  ),
  preset(
    "cta-portrait",
    "CTA — 4:5 closer",
    "Light closing slide. Headline + CTA pill required.",
    "cta_light",
    "4:5",
    {
      ...BRAND,
      eyebrow: "Ready?",
      headline: "Let's scope your\nfirst AI cohort.",
      accent: "first",
      sub: "30-min intro, no slides.",
      ctaLabel: "Book a call",
      footerUrl: "theaiinternship.com",
    },
  ),
  preset(
    "stat-square",
    "Stat — 1:1 number card",
    "Oversize stat. Headline holds the number, sub holds the label.",
    "stat_card",
    "1:1",
    {
      ...BRAND,
      eyebrow: "Cohort 03 results",
      headline: "92%",
      sub: "of teams shipped a production AI feature within 6 weeks.",
      footerUrl: "theaiinternship.com",
    },
  ),
  preset(
    "modules-portrait",
    "Modules — 4:5 numbered grid",
    "Three numbered modules. Use for program/roadmap slides.",
    "modules_grid",
    "4:5",
    {
      ...BRAND,
      eyebrow: "How it works",
      headline: "Three weeks. One outcome.",
      accent: "One outcome",
      steps: [
        { num: "01", title: "Assess", sub: "Map team gaps" },
        { num: "02", title: "Build", sub: "Hands-on with your code" },
        { num: "03", title: "Ship", sub: "Production AI in weeks" },
      ],
      footerUrl: "theaiinternship.com",
    },
  ),
  preset(
    "trusted-square",
    "Trusted by — 1:1",
    "Social proof slide. Headline = lede, sub = client list.",
    "trusted_by",
    "1:1",
    {
      ...BRAND,
      eyebrow: "Trusted by",
      headline: "Teams shipping AI\nin production today.",
      sub: "Acme · Northwind · Globex · Initech",
      footerUrl: "theaiinternship.com",
    },
  ),
];

export const PRESETS_BY_ID: Record<string, LayoutPreset> = Object.fromEntries(
  LAYOUT_PRESETS.map((p) => [p.id, p]),
);

export const CAROUSEL_PRESETS: CarouselPreset[] = [
  {
    id: "linkedin-pitch-5",
    label: "LinkedIn pitch carousel (5 slides, 4:5)",
    description: "Hook → problem → solution → proof → CTA. Consistent 4:5 portrait, editorial film look.",
    defaults: {
      aspect: "4:5",
      role: "Carousel",
      roleDescription: "Editorial pitch carousel for a B2B AI training program",
      stylePreset: "editorial",
      marketingStyle: "warm-analog-film",
    },
    slides: [
      { presetId: "hero-portrait" },
      { presetId: "problem-dark-portrait" },
      { presetId: "modules-portrait" },
      { presetId: "stat-square", copy: { headline: "92%" } },
      { presetId: "cta-portrait" },
    ],
  },
  {
    id: "story-vertical-3",
    label: "Story drop (3 slides, 9:16)",
    description: "Cover → quote → CTA in 9:16 for IG/TikTok stories.",
    defaults: {
      aspect: "9:16",
      role: "Story",
      roleDescription: "Vertical story cover for IG/TikTok",
      stylePreset: "editorial",
      marketingStyle: "warm-analog-film",
    },
    slides: [
      { presetId: "story-dark-vertical" },
      { presetId: "story-light-vertical", copy: { headline: "“They ship AI\nlike a startup.”", accent: "startup" } },
      { presetId: "story-dark-vertical", copy: { headline: "Apply by Feb 18.", ctaLabel: "Apply" } },
    ],
  },
  {
    id: "linkedin-wide-pair",
    label: "LinkedIn wide pair (2 slides, 16:9)",
    description: "Hero banner + closing CTA banner — for company-page posts and event headers.",
    defaults: {
      aspect: "16:9",
      role: "Hero",
      roleDescription: "LinkedIn wide banner",
      stylePreset: "editorial",
      marketingStyle: "warm-analog-film",
    },
    slides: [
      { presetId: "linkedin-wide" },
      {
        presetId: "linkedin-wide",
        copy: { headline: "Let's scope your first AI cohort.", accent: "first AI cohort", ctaLabel: "Book a call" },
      },
    ],
  },
  {
    id: "quote-pair",
    label: "Quote pair (2 slides, 1:1)",
    description: "Pull-quote followed by a hero attribution slide.",
    defaults: {
      aspect: "1:1",
      role: "Social square",
      roleDescription: "Square pull-quote post",
      stylePreset: "editorial",
      marketingStyle: "warm-analog-film",
    },
    slides: [
      { presetId: "quote-square" },
      { presetId: "hero-square", copy: { eyebrow: "Why teams pick us", headline: "Ship AI\nlike a startup.", accent: "like a startup" } },
    ],
  },
];

/** Expand a carousel preset into a ready-to-POST /api/public/carousel body. */
export function buildCarouselBody(c: CarouselPreset) {
  return {
    role: c.defaults.role,
    roleDescription: c.defaults.roleDescription,
    stylePreset: c.defaults.stylePreset,
    marketingStyle: c.defaults.marketingStyle,
    aspect: c.defaults.aspect,
    renderPng: true,
    bundleZip: true,
    bestOf: 1,
    slides: c.slides.map((s) => {
      const base = PRESETS_BY_ID[s.presetId];
      const copy = { ...base.sampleCopy, ...(s.copy ?? {}) };
      return {
        aspect: base.aspect,
        compose: { template: base.template, copy },
      };
    }),
  };
}

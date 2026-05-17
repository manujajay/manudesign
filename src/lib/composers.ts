// Server-safe composer: renders a finished editorial slide as SVG by overlaying
// brand mark, eyebrow, headline (with italic-serif accent), sub, CTA pill,
// numbered steps and footer URL on top of a generated background image.
//
// Returns SVG markup (image embedded as base64 data URI) so the response is
// self-contained — callers can display the SVG directly, drop it into an
// <img>, or rasterize to PNG with one line of ImageMagick / Puppeteer.

import { z } from "zod";
import type { AspectRatio } from "./slide-types";
import { EMBEDDED_FONT_CSS } from "./fonts";

export const COMPOSE_TEMPLATES = [
  "hero_light",
  "problem_dark",
  "modules_grid",
  "cta_light",
  "story_dark",
  "story_light",
  // Archive-era composers — restored so every asset in src/data/assets.json
  // can be replicated 1:1 via POST /api/public/generate or /replicate.
  "stat_card",
  "trusted_by",
  "quote_card",
  "linkedin_wide",
] as const;
export type ComposeTemplate = (typeof COMPOSE_TEMPLATES)[number];

export const ComposeStepSchema = z.object({
  num: z.string().min(1).max(8),
  title: z.string().min(1).max(40),
  sub: z.string().max(80).optional(),
});

export const ComposeCopySchema = z.object({
  brandLead: z.string().max(20).default("the/"),
  brandLabel: z.string().max(40).default("AI INTERNSHIP"),
  eyebrow: z.string().max(60).optional(),
  headline: z.string().min(1).max(200),
  accent: z.string().max(60).optional(),
  sub: z.string().max(240).optional(),
  footerUrl: z.string().max(80).optional(),
  ctaLabel: z.string().max(40).optional(),
  steps: z.array(ComposeStepSchema).max(4).optional(),
});

export const ComposeSchema = z.object({
  template: z.enum(COMPOSE_TEMPLATES),
  copy: ComposeCopySchema,
});

export type ComposeInput = z.infer<typeof ComposeSchema>;
export type ComposeCopy = z.infer<typeof ComposeCopySchema>;
export type ComposeStep = z.infer<typeof ComposeStepSchema>;

export const ASPECT_DIM: Record<AspectRatio, { w: number; h: number }> = {
  "4:5": { w: 1080, h: 1350 },
  "1:1": { w: 1080, h: 1080 },
  "16:9": { w: 1920, h: 1080 },
  "9:16": { w: 1080, h: 1920 },
  "3:4": { w: 1080, h: 1440 },
};

const THEMES = {
  light: {
    text: "#0B1230",
    accent: "#5B6BFF",
    eyebrow: "#5B6BFF",
    sub: "#0B1230",
    subOpacity: 0.65,
    ctaBg: "#0B1230",
    ctaFg: "#F4F0E6",
  },
  dark: {
    text: "#FFFFFF",
    accent: "#B8C0FF",
    eyebrow: "#9AA6FF",
    sub: "#FFFFFF",
    subOpacity: 0.78,
    ctaBg: "#3A45D8",
    ctaFg: "#FFFFFF",
  },
};

function themeFor(t: ComposeTemplate) {
  // quote_card is dark by default (warm-lit typewriter scene in the archive).
  if (t === "quote_card") return THEMES.dark;
  return t.endsWith("_dark") ? THEMES.dark : THEMES.light;
}

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    // Preserve leading/trailing spaces across <tspan> boundaries — many SVG
    // rasterizers (librsvg, resvg) collapse them otherwise, so "in weeks"
    // renders as "inweeks" when split into pre+accent tspans.
    .replace(/^ /, "\u00A0")
    .replace(/ $/, "\u00A0");
}

function splitHeadline(
  lines: string[],
  accent?: string,
): Array<{ pre: string; mid?: string; post?: string }> {
  return lines.map((line) => {
    if (!accent) return { pre: line };
    const idx = line.toLowerCase().indexOf(accent.toLowerCase());
    if (idx < 0) return { pre: line };
    return {
      pre: line.slice(0, idx),
      mid: line.slice(idx, idx + accent.length),
      post: line.slice(idx + accent.length),
    };
  });
}

function sniffMime(buf: Uint8Array, fallback: string): string {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.length >= 6 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return "image/gif";
  if (buf.length >= 12 && buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[8] === 0x57) return "image/webp";
  return fallback.startsWith("image/") ? fallback : "image/png";
}

async function fetchAsDataUrl(url: string): Promise<string> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Background fetch failed: ${r.status}`);
  const buf = new Uint8Array(await r.arrayBuffer());
  const ct = sniffMime(buf, r.headers.get("content-type") ?? "image/png");
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < buf.length; i += chunk) {
    bin += String.fromCharCode.apply(null, Array.from(buf.subarray(i, i + chunk)));
  }
  const b64 =
    typeof btoa === "function" ? btoa(bin) : Buffer.from(buf).toString("base64");
  return `data:${ct};base64,${b64}`;
}

const FONT_DEFS = `<defs><style type="text/css"><![CDATA[
${EMBEDDED_FONT_CSS}
]]></style></defs>`;

function brandMark(x: number, y: number, t: ComposeTemplate, lead: string, label: string) {
  const c = themeFor(t).text;
  const leadW = Math.max(28, lead.length * 14);
  return `<g transform="translate(${x} ${y})">
    <text x="0" y="0" font-family="Instrument Serif, Georgia, serif" font-style="italic" font-size="26" fill="${c}">${esc(lead)}</text>
    <text x="${leadW}" y="0" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="20" letter-spacing="0.18em" fill="${c}">${esc(label)}</text>
  </g>`;
}

function fitHeadlineSize(headline: string, maxWidth: number, basePx: number): number {
  // Legacy single-line shrink. Kept for backward compat but no longer used
  // by hero/cta — those now use wrapHeadline to match the archive aesthetic
  // (large size, 2–3 line wrap, never tiny).
  const longest = headline.split("\n").reduce((m, l) => Math.max(m, l.length), 0);
  if (longest === 0) return basePx;
  const approx = (maxWidth / longest) / 0.55;
  return Math.max(48, Math.min(basePx, Math.floor(approx)));
}

// Greedy word-wrap. Returns the original lines split on \n, each one wrapped
// to fit `maxWidth` at `sizePx` (Inter 700 ≈ 0.55em char width). This is what
// produces the archive's big 2–3 line stacked headline instead of one tiny line.
function wrapHeadline(headline: string, maxWidth: number, sizePx: number): string[] {
  const charW = sizePx * 0.55;
  const maxChars = Math.max(8, Math.floor(maxWidth / charW));
  const out: string[] = [];
  for (const rawLine of headline.split("\n")) {
    const words = rawLine.split(/\s+/).filter(Boolean);
    let cur = "";
    for (const w of words) {
      const candidate = cur ? `${cur} ${w}` : w;
      if (candidate.length <= maxChars) cur = candidate;
      else { if (cur) out.push(cur); cur = w; }
    }
    if (cur) out.push(cur);
  }
  return out.length ? out : [headline];
}

function eyebrow(x: number, y: number, t: ComposeTemplate, text: string) {
  const c = themeFor(t).eyebrow;
  return `<g transform="translate(${x} ${y})">
    <rect x="0" y="-7" width="26" height="2" fill="${c}"/>
    <text x="42" y="0" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="17" letter-spacing="0.22em" fill="${c}">${esc(text.toUpperCase())}</text>
  </g>`;
}

function headlineBlock(
  x: number,
  y: number,
  t: ComposeTemplate,
  headline: string,
  accent: string | undefined,
  sizePx: number,
  maxWidth: number,
  lineHeight = 1.05,
): { svg: string; lineCount: number; sizePx: number } {
  // Wrap to the canvas width at the requested size. This is what gives the
  // archive its big stacked headline instead of one shrunken line.
  const rawLines = headline.split("\n").flatMap((l) => wrapHeadline(l, maxWidth, sizePx));
  const lines = splitHeadline(rawLines, accent);
  const th = themeFor(t);
  const tspans = lines
    .map((ln, i) => {
      const dy = i === 0 ? 0 : sizePx * lineHeight;
      const pre = ln.pre
        ? `<tspan font-family="Inter, system-ui, sans-serif" font-weight="700" fill="${th.text}">${esc(ln.pre)}</tspan>`
        : "";
      const mid = ln.mid
        ? `<tspan font-family="Instrument Serif, Georgia, serif" font-style="italic" font-weight="400" fill="${th.accent}">${esc(ln.mid)}</tspan>`
        : "";
      const post = ln.post
        ? `<tspan font-family="Inter, system-ui, sans-serif" font-weight="700" fill="${th.text}">${esc(ln.post)}</tspan>`
        : "";
      return `<tspan x="${x}" dy="${dy}">${pre}${mid}${post}</tspan>`;
    })
    .join("");
  return {
    svg: `<text x="${x}" y="${y}" xml:space="preserve" font-size="${sizePx}" letter-spacing="-0.02em">${tspans}</text>`,
    lineCount: lines.length,
    sizePx,
  };
}

function subText(
  x: number,
  y: number,
  t: ComposeTemplate,
  text: string,
  sizePx = 22,
  lines?: string[],
) {
  const th = themeFor(t);
  // Multi-line aware. When the caller (renderCompositionSvg, fed by
  // planAndFit) hands us pre-wrapped lines, render each as a <tspan> stacked
  // 1.25× line-height. Falls back to single-line for backward compatibility.
  const ls = lines && lines.length ? lines : [text];
  if (ls.length === 1) {
    return `<text x="${x}" y="${y}" font-family="Inter, system-ui, sans-serif" font-size="${sizePx}" font-weight="400" fill="${th.sub}" fill-opacity="${th.subOpacity}">${esc(ls[0])}</text>`;
  }
  const lh = sizePx * 1.25;
  const tspans = ls
    .map((l, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : lh}">${esc(l)}</tspan>`)
    .join("");
  return `<text x="${x}" y="${y}" font-family="Inter, system-ui, sans-serif" font-size="${sizePx}" font-weight="400" fill="${th.sub}" fill-opacity="${th.subOpacity}">${tspans}</text>`;
}

function footerUrl(x: number, y: number, t: ComposeTemplate, text: string) {
  const th = themeFor(t);
  return `<text x="${x}" y="${y}" font-family="Inter, system-ui, sans-serif" font-size="18" fill="${th.sub}" fill-opacity="${th.subOpacity}">${esc(text)}</text>`;
}

function ctaPill(x: number, y: number, t: ComposeTemplate, label: string) {
  const th = themeFor(t);
  const padX = 30, padY = 18, fs = 24, arrowW = 32;
  const approxW = Math.max(220, label.length * (fs * 0.56)) + padX * 2 + arrowW;
  const h = fs + padY * 2;
  return `<g transform="translate(${x} ${y})">
    <rect x="0" y="0" rx="12" ry="12" width="${approxW}" height="${h}" fill="${th.ctaBg}"/>
    <text x="${padX}" y="${padY + fs - 4}" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="${fs}" fill="${th.ctaFg}">${esc(label)}</text>
    <text x="${approxW - padX - 14}" y="${padY + fs - 4}" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="${fs}" fill="${th.ctaFg}">→</text>
  </g>`;
}

function stepsRow(
  x: number,
  y: number,
  w: number,
  t: ComposeTemplate,
  steps: ComposeStep[],
) {
  const th = themeFor(t);
  const colW = w / steps.length;
  return steps
    .map((s, i) => {
      const cx = x + i * colW;
      return `<g transform="translate(${cx} ${y})">
        <text x="0" y="0" font-family="Instrument Serif, Georgia, serif" font-style="italic" font-size="38" fill="${th.accent}">${esc(s.num)}</text>
        <text x="0" y="42" font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="24" fill="${th.text}">${esc(s.title)}</text>
        ${s.sub ? `<text x="0" y="72" font-family="Inter, system-ui, sans-serif" font-size="16" fill="${th.sub}" fill-opacity="${th.subOpacity}">${esc(s.sub)}</text>` : ""}
      </g>`;
    })
    .join("");
}

export function renderCompositionSvg(
  template: ComposeTemplate,
  copy: ComposeCopy,
  aspect: AspectRatio,
  bgDataUrl: string,
): string {
  const { w, h } = ASPECT_DIM[aspect];
  const isStory = template === "story_dark" || template === "story_light";
  const isWide = template === "linkedin_wide";
  const isStat = template === "stat_card";
  const PAD = isStory ? 64 : isWide ? 56 : 70;
  const HEAD_Y = PAD + 22;
  const EYE_Y = HEAD_Y + 60;
  const HEAD_TOP = EYE_Y + (isStory ? 80 : 70);
  // Archive-calibrated headline: ~88px on a 1080px canvas, 2-line wrap, shrink
  // in 6px steps if the copy genuinely overflows. Matches warm_analog_02 etc.
  const LINE_HEIGHT = 1.08;
  const HEAD_MAX_LINES = isStory ? 3 : isStat ? 3 : 2;
  const HEAD_SIZE_BASE = isStat ? 180 : isStory ? 96 : isWide ? 72 : 88;
  const innerW = w - PAD * 2;
  let trySize = HEAD_SIZE_BASE;
  let headOut = headlineBlock(PAD, HEAD_TOP, template, copy.headline, copy.accent, trySize, innerW, LINE_HEIGHT);
  while (headOut.lineCount > HEAD_MAX_LINES && trySize > 56) {
    trySize -= 6;
    headOut = headlineBlock(PAD, HEAD_TOP, template, copy.headline, copy.accent, trySize, innerW, LINE_HEIGHT);
  }
  const HEAD_SIZE = headOut.sizePx;
  const headlineHeight = headOut.lineCount * HEAD_SIZE * LINE_HEIGHT;
  const headlineEndY = HEAD_TOP + headlineHeight;

  const bg = `<image href="${bgDataUrl}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`;
  const brand = brandMark(PAD, HEAD_Y, template, copy.brandLead, copy.brandLabel);
  const eye = copy.eyebrow ? eyebrow(PAD, EYE_Y, template, copy.eyebrow) : "";
  const head = headOut.svg;

  let extra = "";
  switch (template) {
    case "hero_light":
    case "problem_dark": {
      // Archive: small caption sub pinned near the bottom (above footer URL),
      // not under the headline. Keeps the hero image breathing room.
      if (copy.sub) extra += subText(PAD, h - (copy.footerUrl ? 110 : 70), template, copy.sub, 22);
      if (copy.footerUrl) extra += footerUrl(PAD, h - 60, template, copy.footerUrl);
      break;
    }
    case "modules_grid": {
      if (copy.steps?.length)
        extra += stepsRow(PAD, h - 220, w - PAD * 2, template, copy.steps);
      if (copy.footerUrl) extra += footerUrl(PAD, h - 60, template, copy.footerUrl);
      break;
    }
    case "cta_light": {
      if (copy.sub) extra += subText(PAD, headlineEndY + 36, template, copy.sub, 26);
      if (copy.ctaLabel) extra += ctaPill(PAD, headlineEndY + 96, template, copy.ctaLabel);
      if (copy.footerUrl) extra += footerUrl(PAD, h - 60, template, copy.footerUrl);
      break;
    }
    case "story_dark":
    case "story_light": {
      if (copy.sub) extra += subText(PAD, h - 280, template, copy.sub, 24);
      if (copy.ctaLabel) extra += ctaPill(PAD, h - 220, template, copy.ctaLabel);
      if (copy.footerUrl) extra += footerUrl(PAD, h - 60, template, copy.footerUrl);
      break;
    }
    case "stat_card": {
      // Archive 03: oversized number/headline, italic sub-statement below,
      // small descriptive caption pinned above the footer URL.
      if (copy.sub) extra += subText(PAD, h - (copy.footerUrl ? 110 : 70), template, copy.sub, 22);
      if (copy.footerUrl) extra += footerUrl(PAD, h - 60, template, copy.footerUrl);
      break;
    }
    case "trusted_by": {
      // Archive 06: eyebrow + headline at top, descriptive list (companies)
      // rendered as a sub paragraph above the footer URL.
      if (copy.sub) extra += subText(PAD, h - (copy.footerUrl ? 110 : 70), template, copy.sub, 22);
      if (copy.footerUrl) extra += footerUrl(PAD, h - 60, template, copy.footerUrl);
      break;
    }
    case "quote_card": {
      // Archive 07: pull quote layout — headline is the quoted line (already
      // wraps as the big stacked block), sub is the attribution at the bottom.
      if (copy.sub) extra += subText(PAD, h - (copy.footerUrl ? 110 : 70), template, copy.sub, 22);
      if (copy.footerUrl) extra += footerUrl(PAD, h - 60, template, copy.footerUrl);
      break;
    }
    case "linkedin_wide": {
      // Archive 10: 1200×628 banner — headline left, optional CTA pill below,
      // footer URL pinned bottom-left. Sub sits between headline and CTA.
      if (copy.sub) extra += subText(PAD, headlineEndY + 32, template, copy.sub, 22);
      if (copy.ctaLabel) extra += ctaPill(PAD, headlineEndY + (copy.sub ? 80 : 48), template, copy.ctaLabel);
      if (copy.footerUrl) extra += footerUrl(PAD, h - 40, template, copy.footerUrl);
      break;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${FONT_DEFS}${bg}${brand}${eye}${head}${extra}</svg>`;
}

export async function composeFromImageUrl(
  imageUrl: string,
  compose: ComposeInput,
  aspect: AspectRatio,
): Promise<{ svg: string; dataUrl: string }> {
  const bgDataUrl = await fetchAsDataUrl(imageUrl);
  const svg = renderCompositionSvg(compose.template, compose.copy, aspect, bgDataUrl);
  const svgB64 =
    typeof btoa === "function"
      ? btoa(unescape(encodeURIComponent(svg)))
      : Buffer.from(svg, "utf-8").toString("base64");
  return { svg, dataUrl: `data:image/svg+xml;base64,${svgB64}` };
}

export const COMPOSE_TEMPLATE_DESCRIPTIONS: Record<ComposeTemplate, string> = {
  hero_light: "Light editorial hero. Eyebrow + big sans/italic-serif headline + sub + footer URL.",
  problem_dark: "Dark architectural. Same structure as hero_light on a dark background.",
  modules_grid: "Light layout with 3 numbered step columns at the bottom. Requires `steps`.",
  cta_light: "Light closer with eyebrow, headline, sub, CTA pill, footer URL.",
  story_dark: "9:16 dark story cover with large headline + optional CTA.",
  story_light: "9:16 light story cover with large headline + optional CTA.",
  stat_card: "1080×1350 stat slide — oversized headline (e.g. '10K+ professionals trained') with italic accent and small caption sub.",
  trusted_by: "1080×1080 logo-wall slide — eyebrow + headline at top, company list rendered as sub paragraph above footer.",
  quote_card: "1080×1080 pull-quote on a dark warm-lit scene. Headline = quoted line, sub = attribution.",
  linkedin_wide: "1200×628 LinkedIn banner — left-aligned headline, sub, CTA pill, footer URL.",
};

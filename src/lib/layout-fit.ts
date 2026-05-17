// Layout-fit / overflow checker. Pure & deterministic — no DOM, no network.
//
// Goal: replace the ad-hoc "set a fixed Y and hope" rendering in composers
// with a real measurement pass that:
//
//   1. Wraps every text block (eyebrow, headline, sub, cta, footer) at the
//      template's actual inner width.
//   2. Shrinks font-size in fixed steps until each block fits, per template.
//   3. Hard-truncates with an ellipsis when shrinking alone can't save it.
//   4. Detects vertical bleed (sum of block heights vs canvas height) and
//      horizontal bleed (any single line wider than the inner width).
//   5. Returns both the adjusted copy AND a structured violation log so the
//      Compose Editor / QA can show *why* each adjustment fired.
//
// This module is consumed by composers.renderCompositionSvg (so all rendering
// goes through the same plan) and by qa.analyzeComposition (so the API
// reports the same numbers the renderer used).
import { ASPECT_DIM, type ComposeCopy, type ComposeTemplate } from "./composers";
import type { AspectRatio } from "./slide-types";

// Average glyph advance for Inter (in em). Bold runs slightly wider.
const CHAR_W = (sizePx: number, weight: "bold" | "regular" = "regular") =>
  sizePx * (weight === "bold" ? 0.56 : 0.52);

export type FitViolation = {
  field: "headline" | "sub" | "ctaLabel" | "footerUrl" | "eyebrow" | "layout";
  severity: "info" | "warning" | "error";
  message: string;
  before?: string | number;
  after?: string | number;
};

export type LayoutPlan = {
  template: ComposeTemplate;
  aspect: AspectRatio;
  canvas: { w: number; h: number; pad: number; innerW: number };
  headline: { sizePx: number; basePx: number; lines: string[]; height: number };
  sub: { sizePx: number; basePx: number; lines: string[]; height: number } | null;
  eyebrow: { text: string; truncated: boolean } | null;
  cta: { label: string; sizePx: number; basePx: number; width: number; height: number } | null;
  footer: { text: string; truncated: boolean } | null;
  totalUsedHeight: number;
  verticalSlack: number; // canvas h − totalUsedHeight (negative = bleed)
  bleed: FitViolation[];
};

export type FitResult = {
  adjustedCopy: ComposeCopy;
  plan: LayoutPlan;
  adjustments: FitViolation[]; // changes applied to copy
};

function wrap(
  text: string,
  sizePx: number,
  maxWidth: number,
  weight: "bold" | "regular" = "regular",
): string[] {
  const cw = CHAR_W(sizePx, weight);
  const maxChars = Math.max(8, Math.floor(maxWidth / cw));
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    const words = raw.split(/\s+/).filter(Boolean);
    let cur = "";
    for (const word of words) {
      const cand = cur ? `${cur} ${word}` : word;
      if (cand.length <= maxChars) cur = cand;
      else {
        if (cur) out.push(cur);
        cur = word;
      }
    }
    if (cur) out.push(cur);
  }
  return out.length ? out : [text];
}

function truncateEllipsis(
  text: string,
  sizePx: number,
  maxWidth: number,
  weight: "bold" | "regular" = "regular",
): { text: string; truncated: boolean } {
  const cw = CHAR_W(sizePx, weight);
  const maxChars = Math.max(4, Math.floor(maxWidth / cw));
  if (text.length <= maxChars) return { text, truncated: false };
  return { text: text.slice(0, Math.max(1, maxChars - 1)) + "…", truncated: true };
}

type TemplateMetrics = {
  pad: number;
  headMaxLines: number;
  baseHeadPx: number;
  minHeadPx: number;
  baseSubPx: number;
  minSubPx: number;
  maxSubLines: number;
};

function metricsFor(template: ComposeTemplate, aspect: AspectRatio): TemplateMetrics {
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
  };
}

export function planAndFit(
  template: ComposeTemplate,
  copy: ComposeCopy,
  aspect: AspectRatio,
): FitResult {
  const { w, h } = ASPECT_DIM[aspect];
  const m = metricsFor(template, aspect);
  const innerW = w - m.pad * 2;
  const adjustments: FitViolation[] = [];
  const bleed: FitViolation[] = [];
  const out: ComposeCopy = { ...copy };

  // --- Eyebrow: small caps, truncate if it would overflow the inner width.
  let eyebrow: LayoutPlan["eyebrow"] = null;
  if (out.eyebrow) {
    // The composer renders the eyebrow with a 26px rule + 16px gap before
    // the text, so the available width is innerW − 42 at 17px size.
    const t = truncateEllipsis(out.eyebrow.toUpperCase(), 17, innerW - 42, "bold");
    if (t.truncated) {
      adjustments.push({
        field: "eyebrow",
        severity: "warning",
        message: "eyebrow truncated to fit canvas width",
        before: out.eyebrow,
        after: t.text,
      });
      out.eyebrow = t.text;
    }
    eyebrow = { text: t.text, truncated: t.truncated };
  }

  // --- Headline: shrink in 6px steps until ≤ headMaxLines, then if still
  // overflowing flag bleed (but never go below minHeadPx).
  let headPx = m.baseHeadPx;
  let headLines = wrap(out.headline, headPx, innerW, "bold");
  while (headLines.length > m.headMaxLines && headPx > m.minHeadPx) {
    headPx -= 6;
    headLines = wrap(out.headline, headPx, innerW, "bold");
  }
  if (headPx < m.baseHeadPx) {
    adjustments.push({
      field: "headline",
      severity: "warning",
      message: `headline auto-shrunk to fit ${m.headMaxLines} lines`,
      before: m.baseHeadPx,
      after: headPx,
    });
  }
  if (headLines.length > m.headMaxLines) {
    bleed.push({
      field: "headline",
      severity: "warning",
      message: `headline still wraps to ${headLines.length} lines at min ${headPx}px (max ${m.headMaxLines}). Tighten copy.`,
    });
  }
  const headHeight = headLines.length * headPx * 1.08;

  // --- Sub: multi-line wrap. Shrink size if too many lines, then hard-truncate
  // the last line with an ellipsis as a final resort. This is where most
  // "header bleed" artifacts came from — fixed-Y subText() lines running off
  // the canvas or overlapping the footer.
  let sub: LayoutPlan["sub"] = null;
  if (out.sub) {
    let subPx = m.baseSubPx;
    let subLines = wrap(out.sub, subPx, innerW, "regular");
    while (subLines.length > m.maxSubLines && subPx > m.minSubPx) {
      subPx -= 2;
      subLines = wrap(out.sub, subPx, innerW, "regular");
    }
    if (subPx < m.baseSubPx) {
      adjustments.push({
        field: "sub",
        severity: "warning",
        message: "sub auto-shrunk to fit",
        before: m.baseSubPx,
        after: subPx,
      });
    }
    if (subLines.length > m.maxSubLines) {
      const before = out.sub;
      const kept = subLines.slice(0, m.maxSubLines);
      const last = kept[m.maxSubLines - 1] ?? "";
      const cw = CHAR_W(subPx, "regular");
      const maxChars = Math.max(4, Math.floor(innerW / cw));
      kept[m.maxSubLines - 1] =
        last.length > maxChars - 1
          ? last.slice(0, Math.max(1, maxChars - 1)) + "…"
          : last + "…";
      adjustments.push({
        field: "sub",
        severity: "warning",
        message: `sub truncated to ${m.maxSubLines} lines`,
        before,
        after: kept.join(" "),
      });
      subLines = kept;
      out.sub = kept.join(" ");
    }
    sub = { sizePx: subPx, basePx: m.baseSubPx, lines: subLines, height: subLines.length * subPx * 1.25 };
  }

  // --- CTA pill: shrink font, then truncate label if still wider than canvas.
  let cta: LayoutPlan["cta"] = null;
  if (out.ctaLabel) {
    const baseFs = 24;
    let fs = baseFs;
    const padX = 30,
      padY = 18,
      arrowW = 32;
    const widthAt = (label: string, size: number) =>
      Math.max(220, label.length * (size * 0.56)) + padX * 2 + arrowW;
    while (widthAt(out.ctaLabel, fs) > innerW && fs > 16) fs -= 2;
    if (fs < baseFs) {
      adjustments.push({
        field: "ctaLabel",
        severity: "info",
        message: "cta font auto-shrunk to fit",
        before: baseFs,
        after: fs,
      });
    }
    if (widthAt(out.ctaLabel, fs) > innerW) {
      const before = out.ctaLabel;
      const usableForLabel = innerW - padX * 2 - arrowW - 8;
      const trim = truncateEllipsis(out.ctaLabel, fs, usableForLabel, "bold");
      adjustments.push({
        field: "ctaLabel",
        severity: "warning",
        message: "cta label truncated to fit pill",
        before,
        after: trim.text,
      });
      out.ctaLabel = trim.text;
    }
    cta = {
      label: out.ctaLabel,
      sizePx: fs,
      basePx: baseFs,
      width: widthAt(out.ctaLabel, fs),
      height: fs + padY * 2,
    };
  }

  // --- Footer URL: truncate if wider than canvas.
  let footer: LayoutPlan["footer"] = null;
  if (out.footerUrl) {
    const f = truncateEllipsis(out.footerUrl, 18, innerW);
    if (f.truncated) {
      adjustments.push({
        field: "footerUrl",
        severity: "warning",
        message: "footer URL truncated to fit",
        before: out.footerUrl,
        after: f.text,
      });
      out.footerUrl = f.text;
    }
    footer = { text: f.text, truncated: f.truncated };
  }

  // --- Vertical bleed check. Brand + eyebrow + headline + sub + cta + footer
  // must fit inside `h`. The composer's fixed offsets for header (brand at
  // pad+22, eyebrow ~60px below, headline ~70–80px below that) are reused
  // here so the prediction matches what actually renders.
  const isStory = template === "story_dark" || template === "story_light";
  const headTopY = m.pad + 22 + 60 + (isStory ? 80 : 70);
  const subH = sub?.height ?? 0;
  const ctaH = cta ? cta.height + 24 : 0; // 24px gap above CTA
  const footerH = footer ? 60 : 0; // pinned ~60px above bottom
  const totalUsedHeight = headTopY + headHeight + subH + ctaH + footerH + 24; // 24 = trailing breathing
  if (totalUsedHeight > h) {
    bleed.push({
      field: "layout",
      severity: "error",
      message: `vertical text stack ≈ ${Math.round(totalUsedHeight)}px exceeds canvas height ${h}px — text will bleed past the frame. Shorten sub/headline.`,
      before: totalUsedHeight,
      after: h,
    });
  }

  // Horizontal bleed: catch anything wrap+truncate somehow missed.
  const longest = headLines.reduce((acc, l) => Math.max(acc, l.length * headPx * 0.56), 0);
  if (longest > innerW + 4) {
    bleed.push({
      field: "headline",
      severity: "warning",
      message: `headline line ${Math.round(longest)}px wider than canvas innerW ${innerW}px`,
    });
  }

  const plan: LayoutPlan = {
    template,
    aspect,
    canvas: { w, h, pad: m.pad, innerW },
    headline: { sizePx: headPx, basePx: m.baseHeadPx, lines: headLines, height: headHeight },
    sub,
    eyebrow,
    cta,
    footer,
    totalUsedHeight,
    verticalSlack: h - totalUsedHeight,
    bleed,
  };

  return { adjustedCopy: out, plan, adjustments };
}

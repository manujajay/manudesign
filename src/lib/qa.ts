// Structural QA for composer output. Pure / deterministic — no network.
// Verifies the rendered SVG contains embedded font @font-face data URIs
// (so text always renders correctly via the public API regardless of the
// caller's system fonts) and that headline copy fits the canvas without
// downsizing past the comfort threshold.
import { z } from "zod";
import {
  ASPECT_DIM,
  COMPOSE_TEMPLATES,
  ComposeCopySchema,
  renderCompositionSvg,
  type ComposeTemplate,
  type ComposeCopy,
} from "./composers";
import { planAndFit } from "./layout-fit";
import { EMBEDDED_FONT_CSS } from "./fonts";
import type { AspectRatio } from "./slide-types";

export const QaInputSchema = z.object({
  template: z.enum(COMPOSE_TEMPLATES),
  copy: ComposeCopySchema,
  aspect: z.enum(["4:5", "1:1", "16:9", "9:16", "3:4"]).default("4:5"),
  // Compare the rendered headline width against this fraction of canvas
  // width. 0.96 is "comfortable" — drop to 0.99 for tighter checks.
  maxWidthRatio: z.number().min(0.5).max(1).default(0.96),
});
export type QaInput = z.infer<typeof QaInputSchema>;

// Same heuristic as composers.fitHeadlineSize — Inter 700 ≈ 0.55em char.
const CHAR_W_RATIO = 0.55;

function estimateLineWidth(line: string, sizePx: number): number {
  return line.length * sizePx * CHAR_W_RATIO;
}

function basePxForTemplate(t: ComposeTemplate): number {
  return t === "story_dark" || t === "story_light" ? 86 : 92;
}

function fittedPx(headline: string, sizePx: number, maxWidth: number): number {
  const longest = headline.split("\n").reduce((m, l) => Math.max(m, l.length), 0);
  if (longest === 0) return sizePx;
  const approx = (maxWidth / longest) / CHAR_W_RATIO;
  return Math.max(48, Math.min(sizePx, Math.floor(approx)));
}

export function analyzeComposition(input: QaInput) {
  const { template, copy, aspect, maxWidthRatio } = input;
  const { w, h } = ASPECT_DIM[aspect];
  const PAD = template === "story_dark" || template === "story_light" ? 64 : 70;
  const maxWidth = w - PAD * 2;

  const basePx = basePxForTemplate(template);
  const actualPx = fittedPx(copy.headline, basePx, maxWidth);

  const lines = copy.headline.split("\n");
  const lineWidths = lines.map((l) => estimateLineWidth(l, actualPx));
  const maxLineWidth = Math.max(0, ...lineWidths);
  const headlineWidthRatio = maxLineWidth / maxWidth;

  const warnings: string[] = [];
  const errors: string[] = [];

  // Fonts embedded?
  const fontsEmbedded = EMBEDDED_FONT_CSS.includes("data:font/woff2;base64,");
  if (!fontsEmbedded) errors.push("Font @font-face is missing embedded woff2 data URI.");

  // Accent must appear in headline (case-insensitive) — otherwise the
  // italic-serif word silently disappears.
  let accentMatches = true;
  if (copy.accent) {
    accentMatches = copy.headline.toLowerCase().includes(copy.accent.toLowerCase());
    if (!accentMatches)
      errors.push(`accent "${copy.accent}" not found in headline — italic serif word will not render.`);
  }

  // Per-template required copy fields.
  if (template === "cta_light" && !copy.ctaLabel)
    warnings.push("cta_light template usually needs ctaLabel.");
  if (template === "modules_grid" && (!copy.steps || copy.steps.length === 0))
    warnings.push("modules_grid template needs 1–4 steps in copy.steps.");
  if (!copy.eyebrow)
    warnings.push("eyebrow is empty — slide will skip the small uppercase tag.");
  if (!copy.footerUrl)
    warnings.push("footerUrl is empty — slide will skip the footer line.");

  // Headline fit.
  const headlineFitsAtBase = actualPx >= basePx;
  const headlineComfortable = headlineWidthRatio <= maxWidthRatio;
  if (!headlineFitsAtBase)
    warnings.push(
      `headline auto-shrunk from ${basePx}px → ${actualPx}px to fit. Tighten copy for full impact.`,
    );
  if (!headlineComfortable)
    warnings.push(
      `headline width is ${(headlineWidthRatio * 100).toFixed(1)}% of canvas (target ≤ ${(maxWidthRatio * 100).toFixed(0)}%).`,
    );
  if (lines.length > 4)
    warnings.push(`${lines.length} headline lines — composer is optimised for ≤ 3.`);

  // Sub length.
  if (copy.sub && copy.sub.length > 180)
    warnings.push(`sub is ${copy.sub.length} chars — keep under 180 for clean wrap.`);

  // Run the real layout-fit pass so QA reports exactly what the composer
  // will render (auto-shrinks, truncations, vertical bleed).
  const fit = planAndFit(template, copy, aspect);
  for (const v of fit.plan.bleed) {
    if (v.severity === "error") errors.push(`bleed: ${v.message}`);
    else warnings.push(`bleed: ${v.message}`);
  }
  for (const a of fit.adjustments) {
    warnings.push(`auto-fit ${a.field}: ${a.message}`);
  }

  return {
    ok: errors.length === 0,
    fontsEmbedded,
    accent: { provided: copy.accent ?? null, matchesHeadline: accentMatches },
    headline: {
      basePx,
      autoSizedTo: actualPx,
      fitsAtBase: headlineFitsAtBase,
      lines: lines.length,
      widthRatio: Number(headlineWidthRatio.toFixed(3)),
      comfortable: headlineComfortable,
    },
    canvas: { w, h, padPx: PAD, maxTextWidth: maxWidth },
    // Full structured layout-fit report — used by the Compose Editor's
    // bleed panel and by /api/public/qa consumers to know exactly which
    // fields the renderer modified vs. the input copy.
    layoutFit: {
      plan: fit.plan,
      adjustments: fit.adjustments,
      adjustedCopy: fit.adjustedCopy,
    },
    warnings,
    errors,
  };
}

// Optional: render the SVG (no network) for spot-checking. Background is a
// neutral placeholder so QA does not need a real image URL. Pair with
// rasterize.server.ts if you want a PNG.
export function renderQaSvg(input: QaInput, bgDataUrl?: string): string {
  const placeholder =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="#1a1a2e"/></svg>',
    );
  return renderCompositionSvg(
    input.template,
    input.copy as ComposeCopy,
    input.aspect as AspectRatio,
    bgDataUrl ?? placeholder,
  );
}

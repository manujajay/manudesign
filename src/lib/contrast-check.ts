// Browser-side contrast / readability checker.
//
// Loads the background image (the one the composer is about to paint text on
// top of), samples the average colour under each text zone, and computes the
// WCAG contrast ratio against the current theme's text colour. Returns a
// report per region with status (PASS / AA / FAIL) plus concrete suggestions:
//   - flip to the other theme (light <-> dark) if it would clear AA
//   - apply a black or white scrim at a recommended opacity to lift the ratio
//
// Pure utility — no React, no server access. The Compose Editor calls
// analyzeContrast(bgImageUrl, template, aspect) after each render and shows
// the result before the user previews.

import type { ComposeTemplate } from "./composers";
import type { AspectRatio } from "./slide-types";

export type ContrastStatus = "PASS" | "AA" | "FAIL";

export type ZoneReport = {
  name: string;
  /** Logical role (headline, sub, brand, footer). */
  role: "headline" | "sub" | "brand" | "footer";
  /** WCAG ratio of current theme text colour vs sampled bg. */
  ratio: number;
  status: ContrastStatus;
  /** Average sampled bg colour as #rrggbb. */
  bgAvg: string;
  /** Current theme text colour. */
  currentColor: string;
  /** Text colour that would maximise contrast on this zone (#fff or theme dark). */
  recommendedColor: string;
  /** If recommendedColor differs from currentColor, suggest the matching theme. */
  recommendedTheme?: "light" | "dark";
  /**
   * Suggested scrim to reach AA (4.5). Same hue as recommendedColor's opposite
   * (dark text → white scrim, light text → black scrim). 0 means no scrim needed.
   */
  suggestedScrim?: { color: "black" | "white"; opacity: number };
  /** Plain-language summary the UI can show as a tooltip. */
  message: string;
};

export type ContrastReport = {
  ok: boolean;
  /** Worst (lowest) ratio across zones — drives the global badge. */
  worst: ZoneReport | null;
  zones: ZoneReport[];
  /** If swapping to the opposite theme would make every zone pass AA. */
  themeFlipWouldFix: boolean;
  /** Error message if sampling failed (CORS, fetch, decode). */
  error?: string;
};

// WCAG thresholds. We treat the headline as "large text" (≥ 24px bold) so
// 3.0 is enough, but use 4.5 as PASS to keep the bar honest.
const AA_NORMAL = 4.5;
const AA_LARGE = 3.0;

const LIGHT_TEXT = "#0B1230"; // matches THEMES.light.text in composers.ts
const DARK_TEXT = "#FFFFFF"; // matches THEMES.dark.text

export type AspectDim = { w: number; h: number };
const ASPECT_DIM: Record<AspectRatio, AspectDim> = {
  "4:5": { w: 1080, h: 1350 },
  "1:1": { w: 1080, h: 1080 },
  "16:9": { w: 1920, h: 1080 },
  "9:16": { w: 1080, h: 1920 },
  "3:4": { w: 1080, h: 1440 },
};

// Zones expressed as fractions of the canvas. Loosely aligned with the
// composer layout (see composers.ts: PAD ≈ 6%, headline at ~12–55% Y, sub
// near the footer). They're intentionally a bit larger than the rendered
// text so the average is robust to small wrap-changes.
type ZoneRect = { x: number; y: number; w: number; h: number };

function zonesFor(template: ComposeTemplate): Array<{
  name: string;
  role: ZoneReport["role"];
  rect: ZoneRect;
}> {
  // Most templates share the same top→bottom rhythm. story_* and
  // linkedin_wide tweak the headline band.
  const isStory = template === "story_dark" || template === "story_light";
  const isWide = template === "linkedin_wide";
  const isQuote = template === "quote_card";

  if (isWide) {
    return [
      { name: "Brand mark", role: "brand", rect: { x: 0.04, y: 0.05, w: 0.4, h: 0.12 } },
      { name: "Headline", role: "headline", rect: { x: 0.04, y: 0.2, w: 0.6, h: 0.45 } },
      { name: "Sub / CTA", role: "sub", rect: { x: 0.04, y: 0.7, w: 0.5, h: 0.2 } },
    ];
  }

  return [
    { name: "Brand mark", role: "brand", rect: { x: 0.06, y: 0.04, w: 0.5, h: 0.07 } },
    {
      name: "Headline",
      role: "headline",
      rect: isStory
        ? { x: 0.06, y: 0.25, w: 0.88, h: 0.4 }
        : isQuote
          ? { x: 0.08, y: 0.25, w: 0.84, h: 0.4 }
          : { x: 0.06, y: 0.14, w: 0.88, h: 0.4 },
    },
    {
      name: "Sub / footer",
      role: "sub",
      rect: { x: 0.06, y: 0.78, w: 0.88, h: 0.18 },
    },
  ];
}

export async function analyzeContrast(
  bgImageUrl: string,
  template: ComposeTemplate,
  aspect: AspectRatio,
): Promise<ContrastReport> {
  const dim = ASPECT_DIM[aspect];
  const isDarkTheme =
    template === "quote_card" || template.endsWith("_dark");
  const currentColor = isDarkTheme ? DARK_TEXT : LIGHT_TEXT;
  const otherColor = isDarkTheme ? LIGHT_TEXT : DARK_TEXT;

  let img: HTMLImageElement;
  try {
    img = await loadImage(bgImageUrl);
  } catch (e) {
    return {
      ok: false,
      worst: null,
      zones: [],
      themeFlipWouldFix: false,
      error: e instanceof Error ? e.message : "Failed to load image",
    };
  }

  const canvas = document.createElement("canvas");
  // Down-sample to keep getImageData cheap. We only need average colour.
  const scale = Math.min(1, 320 / Math.max(img.naturalWidth, img.naturalHeight));
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return {
      ok: false,
      worst: null,
      zones: [],
      themeFlipWouldFix: false,
      error: "Canvas 2D context unavailable",
    };
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const zoneDefs = zonesFor(template);
  const zones: ZoneReport[] = [];
  let zoneData: ImageData;
  try {
    zoneData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } catch (e) {
    return {
      ok: false,
      worst: null,
      zones: [],
      themeFlipWouldFix: false,
      error:
        "Couldn't read pixels (likely CORS — host must allow cross-origin access).",
    };
  }

  let themeFlipWouldFix = true;
  for (const z of zoneDefs) {
    const avg = sampleAverage(zoneData, canvas.width, canvas.height, z.rect, dim);
    const bgHex = rgbToHex(avg);

    const ratioCurrent = contrastRatio(hexToRgb(currentColor), avg);
    const ratioOther = contrastRatio(hexToRgb(otherColor), avg);
    const threshold = z.role === "headline" ? AA_LARGE : AA_NORMAL;
    const status: ContrastStatus =
      ratioCurrent >= AA_NORMAL
        ? "PASS"
        : ratioCurrent >= threshold
          ? "AA"
          : "FAIL";

    const recommendedColor = ratioOther > ratioCurrent ? otherColor : currentColor;
    const flipsTheme = recommendedColor !== currentColor;

    let suggestedScrim: ZoneReport["suggestedScrim"] | undefined;
    if (status === "FAIL") {
      // Pick scrim hue that pushes the bg away from the *current* text colour.
      const textLum = relLuminance(hexToRgb(currentColor));
      const scrimColor: "black" | "white" = textLum > 0.5 ? "black" : "white";
      const opacity = solveScrimOpacity(avg, hexToRgb(currentColor), scrimColor, AA_NORMAL);
      if (opacity !== null) suggestedScrim = { color: scrimColor, opacity };
    }

    if (ratioOther < AA_NORMAL) themeFlipWouldFix = false;

    let message: string;
    if (status === "PASS") {
      message = `Reads cleanly (${ratioCurrent.toFixed(1)}:1).`;
    } else if (status === "AA") {
      message = `OK for large text only (${ratioCurrent.toFixed(1)}:1). Body copy may be hard to read.`;
    } else {
      const parts = [
        `Low contrast — ${ratioCurrent.toFixed(1)}:1, need ≥ ${threshold}.`,
      ];
      if (flipsTheme)
        parts.push(
          `Switch to ${isDarkTheme ? "light" : "dark"} theme (${ratioOther.toFixed(1)}:1).`,
        );
      if (suggestedScrim)
        parts.push(
          `Or add a ${suggestedScrim.color} scrim at ${Math.round(suggestedScrim.opacity * 100)}%.`,
        );
      message = parts.join(" ");
    }

    zones.push({
      name: z.name,
      role: z.role,
      ratio: ratioCurrent,
      status,
      bgAvg: bgHex,
      currentColor,
      recommendedColor,
      recommendedTheme: flipsTheme ? (isDarkTheme ? "light" : "dark") : undefined,
      suggestedScrim,
      message,
    });
  }

  const worst = zones.reduce<ZoneReport | null>(
    (acc, z) => (!acc || z.ratio < acc.ratio ? z : acc),
    null,
  );
  return {
    ok: !zones.some((z) => z.status === "FAIL"),
    worst,
    zones,
    themeFlipWouldFix,
  };
}

// --- math ---------------------------------------------------------------

type RGB = { r: number; g: number; b: number };

function sampleAverage(
  data: ImageData,
  cw: number,
  ch: number,
  rect: ZoneRect,
  // dim unused, kept for future per-aspect tweaks
  _dim: AspectDim,
): RGB {
  const x0 = Math.max(0, Math.floor(rect.x * cw));
  const y0 = Math.max(0, Math.floor(rect.y * ch));
  const x1 = Math.min(cw, Math.ceil((rect.x + rect.w) * cw));
  const y1 = Math.min(ch, Math.ceil((rect.y + rect.h) * ch));
  let r = 0,
    g = 0,
    b = 0,
    n = 0;
  // Stride to keep this cheap on 320px canvas (typically ~4-8 px step).
  const step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0) * (y1 - y0)) / 800)));
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      const i = (y * cw + x) * 4;
      r += data.data[i];
      g += data.data[i + 1];
      b += data.data[i + 2];
      n++;
    }
  }
  if (n === 0) return { r: 128, g: 128, b: 128 };
  return { r: r / n, g: g / n, b: b / n };
}

function srgbChannel(c: number): number {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function relLuminance(rgb: RGB): number {
  return (
    0.2126 * srgbChannel(rgb.r) +
    0.7152 * srgbChannel(rgb.g) +
    0.0722 * srgbChannel(rgb.b)
  );
}

export function contrastRatio(a: RGB, b: RGB): number {
  const la = relLuminance(a);
  const lb = relLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "");
  const n = parseInt(
    h.length === 3
      ? h.split("").map((c) => c + c).join("")
      : h,
    16,
  );
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex({ r, g, b }: RGB): string {
  const c = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

// Solve for the smallest opacity α in [0, 0.9] such that compositing
// scrimColor over bg at α produces a colour with target contrast against
// textColor. Linear search at 5% granularity is plenty for a UI hint.
function solveScrimOpacity(
  bg: RGB,
  textColor: RGB,
  scrim: "black" | "white",
  target: number,
): number | null {
  const s: RGB = scrim === "black" ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 };
  for (let alpha = 0.1; alpha <= 0.9; alpha += 0.05) {
    const mixed: RGB = {
      r: bg.r * (1 - alpha) + s.r * alpha,
      g: bg.g * (1 - alpha) + s.g * alpha,
      b: bg.b * (1 - alpha) + s.b * alpha,
    };
    if (contrastRatio(mixed, textColor) >= target) {
      return Math.round(alpha * 100) / 100;
    }
  }
  return null;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Image failed to load: ${url}`));
    img.src = url;
  });
}

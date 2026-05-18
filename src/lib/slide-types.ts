import type { MarketingStyleId } from "./marketing-styles";

export type StylePresetId =
  | "editorial"
  | "brutalist"
  | "vapor"
  | "analog"
  | "neon"
  | "studio";

export type AspectRatio = "4:5" | "1:1" | "16:9" | "9:16" | "3:4";

export type ProviderId = "fal-seedream" | "lovable-gemini" | "replicate";

export type MediaType = "image" | "video";

export type SlideRole =
  | "Hero"
  | "Stat card"
  | "Call to action"
  | "Social square"
  | "Hook"
  | "Body"
  | "Outro";

export const SLIDE_ROLES: { id: SlideRole; description: string }[] = [
  { id: "Hero", description: "wide hero banner with empty right side for headline" },
  { id: "Stat card", description: "abstract backdrop for a stat number, empty center" },
  { id: "Call to action", description: "atmospheric closer, low-contrast bottom third" },
  { id: "Social square", description: "balanced square, subject off-center" },
  { id: "Hook", description: "punchy opening frame, attention-grabbing subject" },
  { id: "Body", description: "informative middle frame, balanced composition" },
  { id: "Outro", description: "closing frame, calm, room for sign-off" },
];

export type OverlayPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "middle-left"
  | "middle-center"
  | "middle-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export type Overlay = {
  enabled: boolean;
  text: string;
  fontFamily: string;
  weight: 400 | 600 | 800 | 900;
  italic: boolean;
  sizePct: number; // % of image height (e.g. 6 = 6vh)
  color: string;
  bgColor: string; // "transparent" or hex
  position: OverlayPosition;
  paddingPct: number; // % of image height
  letterSpacing: number; // em
  uppercase: boolean;
  align: "left" | "center" | "right";
  maxWidthPct: number; // 0-100
};

export const DEFAULT_OVERLAY: Overlay = {
  enabled: false,
  text: "Your headline here",
  fontFamily: "Inter",
  weight: 800,
  italic: false,
  sizePct: 7,
  color: "#ffffff",
  bgColor: "transparent",
  position: "bottom-left",
  paddingPct: 4,
  letterSpacing: -0.02,
  uppercase: false,
  align: "left",
  maxWidthPct: 70,
};

export const FONT_OPTIONS = [
  "Inter",
  "Inter Tight",
  "Instrument Serif",
  "Space Grotesk",
  "DM Serif Display",
  "Bebas Neue",
  "Archivo Black",
  "JetBrains Mono",
  "Playfair Display",
];

export type SlideSpec = {
  id: string;
  role: SlideRole;
  prompt: string; // user-editable subject / extra direction
  marketingStyle: MarketingStyleId;
  stylePreset: StylePresetId;
  aspect: AspectRatio;
  provider: ProviderId;
  model: string;
  mediaType: MediaType;
  videoModel?: string;
  bestOf?: number; // 1-4, generate N candidates and keep best
  referenceImages?: string[]; // image URLs to guide composition / subject
  bgImageUrl?: string; // skip AI and overlay text on this image
  overlay: Overlay;
  // runtime
  status: "idle" | "loading" | "done" | "error";
  media?: string;
  kind?: "image" | "video";
  composedPrompt?: string;
  error?: string;
  generatedAt?: number;
};

export const DEFAULT_VIDEO_MODEL = "fal-ai/kling-video/v2.5-turbo/pro/text-to-video";

export function newSlideSpec(partial?: Partial<SlideSpec>): SlideSpec {
  return {
    id: crypto.randomUUID(),
    role: "Hero",
    prompt: "",
    marketingStyle: "editorial-chromatic",
    stylePreset: "editorial",
    aspect: "4:5",
    provider: "fal-seedream",
    model: "fal-ai/bytedance/seedream/v4/text-to-image",
    mediaType: "image",
    videoModel: DEFAULT_VIDEO_MODEL,
    overlay: { ...DEFAULT_OVERLAY },
    status: "idle",
    ...partial,
  };
}

export const POSITION_TO_FLEX: Record<OverlayPosition, { justify: string; align: string }> = {
  "top-left": { justify: "flex-start", align: "flex-start" },
  "top-center": { justify: "center", align: "flex-start" },
  "top-right": { justify: "flex-end", align: "flex-start" },
  "middle-left": { justify: "flex-start", align: "center" },
  "middle-center": { justify: "center", align: "center" },
  "middle-right": { justify: "flex-end", align: "center" },
  "bottom-left": { justify: "flex-start", align: "flex-end" },
  "bottom-center": { justify: "center", align: "flex-end" },
  "bottom-right": { justify: "flex-end", align: "flex-end" },
};

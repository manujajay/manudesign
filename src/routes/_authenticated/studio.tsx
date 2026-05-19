import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

type PrefillDetail = {
  prompt: string;
  styleId: MarketingStyleId;
  aspect: AspectRatio;
};
const PREFILL_EVENT = "studio:prefill";
function dispatchPrefill(detail: PrefillDetail) {
  window.dispatchEvent(new CustomEvent<PrefillDetail>(PREFILL_EVENT, { detail }));
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function deriveAspect(w: number, h: number): AspectRatio {
  const r = w / h;
  const opts: [AspectRatio, number][] = [
    ["1:1", 1], ["4:5", 0.8], ["3:4", 0.75], ["9:16", 0.5625], ["16:9", 16/9],
  ];
  return opts.reduce((best, cur) =>
    Math.abs(cur[1] - r) < Math.abs(best[1] - r) ? cur : best
  )[0];
}
function batchIdToStyleId(id: string): MarketingStyleId {
  const dashed = id.replace(/_/g, "-") as MarketingStyleId;
  return MARKETING_STYLES.some((s) => s.id === dashed) ? dashed : "editorial-chromatic";
}

import data from "@/data/assets.json";
import { generateSlide } from "@/lib/generate.functions";
import { editImage } from "@/lib/edit-image.functions";
import { generatePromptVariants } from "@/lib/prompt-variants.functions";
import { PROMPT_STARTERS } from "@/lib/prompt-starters";
import {
  MARKETING_STYLES,
  type MarketingStyleId,
} from "@/lib/marketing-styles";
import { StyleGrid, StyleThumb, HelpTip } from "@/components/studio/StyleThumb";
import { HistoryPanel } from "@/components/studio/HistoryPanel";
import {
  appendGeneration,
  downloadMedia,
  getAutoDownload,
  setAutoDownload,
} from "@/lib/generation-history";
import {
  DEFAULT_OVERLAY,
  FONT_OPTIONS,
  POSITION_TO_FLEX,
  SLIDE_ROLES,
  newSlideSpec,
  type AspectRatio,
  type Overlay,
  type OverlayPosition,
  type ProviderId,
  type SlideRole,
  type SlideSpec,
  type StylePresetId,
} from "@/lib/slide-types";
import { composeImageWithOverlay, downloadBlob } from "@/lib/overlay-render";

export const Route = createFileRoute("/_authenticated/studio")({
  component: Page,
  head: () => ({
    meta: [
      { title: "The AI Internship — Generation Studio" },
      {
        name: "description",
        content:
          "Per-slide style + prompt + overlay editor. Generate, regenerate, reorder, export.",
      },
    ],
  }),
});

type Batch = (typeof data.batches)[number];
type Asset = Batch["assets"][number];

const STYLE_OPTIONS: { id: StylePresetId; name: string; hint: string }[] = [
  { id: "editorial", name: "Editorial", hint: "Cinematic" },
  { id: "brutalist", name: "Brutalist", hint: "B&W" },
  { id: "vapor", name: "Vapor", hint: "Y2K chrome" },
  { id: "analog", name: "Analog", hint: "Portra" },
  { id: "neon", name: "Neon", hint: "Noir" },
  { id: "studio", name: "Studio", hint: "Seamless" },
];

const ASPECT_OPTIONS: AspectRatio[] = ["4:5", "1:1", "16:9", "9:16", "3:4"];

const PROVIDER_OPTIONS: { id: ProviderId; name: string; hint?: string; recommended?: boolean }[] = [
  { id: "fal-seedream", name: "fal · Seedream", hint: "Photoreal", recommended: true },
  { id: "replicate", name: "Replicate · Flux", hint: "Wide model catalog" },
  { id: "lovable-gemini", name: "Lovable · Gemini", hint: "Nano Banana" },
];

const MODELS_BY_PROVIDER: Record<
  ProviderId,
  { id: string; name: string; hint?: string; recommended?: boolean }[]
> = {
  "fal-seedream": [
    { id: "fal-ai/bytedance/seedream/v4/text-to-image", name: "Seedream v4", hint: "Photoreal", recommended: true },
    { id: "fal-ai/flux-pro/v1.1-ultra", name: "Flux Pro 1.1 Ultra", hint: "Ultra detail" },
    { id: "fal-ai/flux/dev", name: "Flux Dev", hint: "Fast" },
    { id: "fal-ai/recraft-v3", name: "Recraft v3", hint: "Design / vector" },
    { id: "fal-ai/ideogram/v2", name: "Ideogram v2", hint: "Text in image" },
  ],
  "replicate": [
    { id: "black-forest-labs/flux-1.1-pro", name: "Flux 1.1 Pro", hint: "Photoreal · default", recommended: true },
    { id: "black-forest-labs/flux-1.1-pro-ultra", name: "Flux 1.1 Pro Ultra", hint: "Max detail" },
    { id: "black-forest-labs/flux-schnell", name: "Flux Schnell", hint: "Cheapest + fastest" },
    { id: "ideogram-ai/ideogram-v2", name: "Ideogram v2", hint: "Text-in-image" },
  ],
  "lovable-gemini": [
    { id: "google/gemini-3.1-flash-image-preview", name: "Nano Banana 2", hint: "Fast + best edits", recommended: true },
    { id: "google/gemini-3-pro-image-preview", name: "Gemini 3 Pro", hint: "Highest quality" },
    { id: "google/gemini-2.5-flash-image", name: "Nano Banana", hint: "Legacy" },
  ],
};

const VIDEO_MODELS: { id: string; name: string; hint?: string; recommended?: boolean }[] = [
  { id: "fal-ai/kling-video/v2.5-turbo/pro/text-to-video", name: "Kling 2.5 Turbo Pro", hint: "Best motion", recommended: true },
  { id: "fal-ai/bytedance/seedance/v1/pro/text-to-video", name: "Seedance v1 Pro", hint: "Cinematic" },
  { id: "fal-ai/veo3/fast", name: "Veo 3 Fast", hint: "Google · fastest" },
  { id: "fal-ai/minimax/hailuo-02/standard/text-to-video", name: "Hailuo 02", hint: "Stylized" },
];

const OVERLAY_POSITIONS: OverlayPosition[] = [
  "top-left",
  "top-center",
  "top-right",
  "middle-left",
  "middle-center",
  "middle-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
];

function Page() {
  return (
    <div className="min-h-screen bg-[#0d0a1f] text-[#f1eef8]">
      <Studio />
      <HistoryPanel />
      <Gallery />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Studio: dead-simple create flow — prompt → mode → style → generate
// ─────────────────────────────────────────────────────────────────────────────

type Mode = "single" | "carousel" | "video";

const MODE_OPTIONS: {
  id: Mode;
  label: string;
  hint: string;
  icon: string;
}[] = [
  { id: "single", label: "Single image", hint: "One still", icon: "▢" },
  { id: "carousel", label: "Carousel", hint: "3-slide story", icon: "▢▢▢" },
  { id: "video", label: "Video clip", hint: "5s motion", icon: "▶" },
];

const FEATURED_STYLE_IDS: MarketingStyleId[] = [
  "editorial-chromatic",
  "warm-analog-film",
];

function Studio() {
  // create form state
  const [prompt, setPrompt] = useState("founder portrait, golden hour, soft cream backdrop");
  const [mode, setMode] = useState<Mode>("single");
  const [styleId, setStyleId] = useState<MarketingStyleId>("editorial-chromatic");
  const [aspect, setAspect] = useState<AspectRatio>("4:5");
  const [showMoreStyles, setShowMoreStyles] = useState(false);
  const [advancedOpenId, setAdvancedOpenId] = useState<string | null>(null);

  // generated slides (the only persistent state)
  const [slides, setSlides] = useState<SlideSpec[]>([]);
  const generate = useServerFn(generateSlide);

  // prompt variants
  const variantsFn = useServerFn(generatePromptVariants);
  const [variants, setVariants] = useState<string[]>([]);
  const [variantsLoading, setVariantsLoading] = useState(false);
  const [variantsError, setVariantsError] = useState<string | null>(null);

  // advanced create-time settings
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [bestOf, setBestOf] = useState<number>(1);
  const [referenceImagesText, setReferenceImagesText] = useState("");
  const [bgImageUrl, setBgImageUrl] = useState("");
  const [provider, setProvider] = useState<ProviderId>("fal-seedream");
  const [model, setModel] = useState<string>(MODELS_BY_PROVIDER["fal-seedream"][0].id);
  const [videoModel, setVideoModel] = useState<string>(VIDEO_MODELS[0].id);
  const [autoDownload, setAutoDownloadState] = useState(false);
  useEffect(() => {
    setAutoDownloadState(getAutoDownload());
  }, []);

  async function suggestVariants() {
    if (!prompt.trim()) return;
    setVariantsLoading(true);
    setVariantsError(null);
    try {
      const r = await variantsFn({ data: { prompt: prompt.trim(), count: 4 } });
      setVariants(r.variants);
    } catch (e) {
      setVariantsError(e instanceof Error ? e.message : "Failed");
    } finally {
      setVariantsLoading(false);
    }
  }

  useEffect(() => {
    function onPrefill(e: Event) {
      const d = (e as CustomEvent<PrefillDetail>).detail;
      setPrompt(d.prompt);
      setStyleId(d.styleId);
      setAspect(d.aspect);
      setMode("single");
    }
    window.addEventListener(PREFILL_EVENT, onPrefill);
    return () => window.removeEventListener(PREFILL_EVENT, onPrefill);
  }, []);

  function update(id: string, patch: Partial<SlideSpec>) {
    setSlides((arr) => arr.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }
  function patchOverlay(id: string, patch: Partial<Overlay>) {
    setSlides((arr) =>
      arr.map((s) => (s.id === id ? { ...s, overlay: { ...s.overlay, ...patch } } : s)),
    );
  }
  function removeSlide(id: string) {
    setSlides((arr) => arr.filter((s) => s.id !== id));
    if (advancedOpenId === id) setAdvancedOpenId(null);
  }

  async function runOne(spec: SlideSpec) {
    update(spec.id, { status: "loading", error: undefined });
    const started = Date.now();
    try {
      const r = await generate({
        data: {
          prompt: spec.prompt,
          role: spec.role,
          roleDescription:
            SLIDE_ROLES.find((x) => x.id === spec.role)?.description ?? spec.role,
          stylePreset: spec.stylePreset,
          marketingStyle: spec.marketingStyle,
          aspect: spec.aspect,
          provider: spec.provider,
          model: spec.model,
          mediaType: spec.mediaType,
          videoModel: spec.videoModel,
          bestOf: spec.bestOf ?? 1,
          referenceImages: spec.referenceImages?.filter((u) => u.trim()),
          bgImageUrl: spec.bgImageUrl?.trim() || undefined,
        },
      });
      update(spec.id, {
        status: "done",
        media: r.media,
        kind: r.kind,
        composedPrompt: r.composedPrompt,
        generatedAt: r.generatedAt,
      });
      const logged = appendGeneration({
        prompt: spec.prompt,
        style_preset: spec.stylePreset ?? null,
        marketing_style: spec.marketingStyle ?? null,
        aspect: spec.aspect,
        provider: r.settings?.provider ?? spec.provider ?? null,
        model: r.settings?.model ?? spec.model ?? null,
        media_type: spec.mediaType,
        status: "ok",
        error: null,
        total_ms: r.timing?.totalMs ?? Date.now() - started,
        media_url: r.media,
      });
      window.dispatchEvent(new CustomEvent("studio:generated"));
      if (getAutoDownload()) {
        void downloadMedia(logged);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Generation failed";
      update(spec.id, { status: "error", error: msg });
      appendGeneration({
        prompt: spec.prompt,
        style_preset: spec.stylePreset ?? null,
        marketing_style: spec.marketingStyle ?? null,
        aspect: spec.aspect,
        provider: spec.provider ?? null,
        model: spec.model ?? null,
        media_type: spec.mediaType,
        status: "error",
        error: msg,
        total_ms: Date.now() - started,
        media_url: null,
      });
      window.dispatchEvent(new CustomEvent("studio:generated"));
    }
  }

  async function handleGenerate() {
    if (!prompt.trim() && !bgImageUrl.trim()) return;
    const refs = referenceImagesText
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter((s) => /^https?:\/\//i.test(s));
    const baseAdv = {
      prompt: prompt.trim(),
      marketingStyle: styleId,
      aspect,
      bestOf,
      referenceImages: refs.length ? refs : undefined,
      bgImageUrl: bgImageUrl.trim() || undefined,
      provider,
      model,
      videoModel,
    };
    let toAdd: SlideSpec[] = [];
    if (mode === "single") {
      toAdd = [newSlideSpec({ ...baseAdv, role: "Hero", mediaType: "image" })];
    } else if (mode === "carousel") {
      toAdd = [
        newSlideSpec({ ...baseAdv, role: "Hook", mediaType: "image" }),
        newSlideSpec({ ...baseAdv, role: "Body", mediaType: "image" }),
        newSlideSpec({ ...baseAdv, role: "Call to action", mediaType: "image" }),
      ];
    } else {
      toAdd = [newSlideSpec({ ...baseAdv, role: "Hero", mediaType: "video", aspect: aspect === "1:1" ? "16:9" : aspect })];
    }
    setSlides((arr) => [...toAdd, ...arr]);
    await Promise.all(toAdd.map(runOne));
  }

  const featuredStyles = MARKETING_STYLES.filter((s) =>
    FEATURED_STYLE_IDS.includes(s.id),
  );
  const otherStyles = MARKETING_STYLES.filter(
    (s) => s.id !== "none" && !FEATURED_STYLE_IDS.includes(s.id),
  );

  const aspectsForMode: AspectRatio[] =
    mode === "video" ? ["16:9", "9:16", "1:1"] : ["4:5", "1:1", "16:9", "9:16", "3:4"];

  const anyLoading = slides.some((s) => s.status === "loading");

  return (
    <section className="bg-gradient-to-b from-[#1a1340] via-[#15102e] to-[#0d0a1f]">
      <div className="mx-auto max-w-[1100px] px-4 md:px-6 pt-10 pb-12">
        <header className="mb-8">
          <p className="text-[11px] tracking-[0.22em] uppercase text-[#ff5a3d]">
            — Make something
          </p>
          <h1 className="mt-2 text-3xl md:text-4xl font-medium tracking-[-0.025em]">
            Type it. Pick a style. <span className="italic font-serif text-[#ff5a3d]">Done.</span>
          </h1>
        </header>

        {/* ───── ONE CARD: prompt + mode + style + aspect + generate ───── */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 md:p-6 space-y-5">
          {/* 1 — Prompt */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-[0.22em] text-white/50">
                1 · What's in the shot?
              </span>
              <button
                onClick={suggestVariants}
                disabled={!prompt.trim() || variantsLoading}
                className="text-[10px] uppercase tracking-[0.18em] px-2 py-1 rounded border border-[#c9b8ff]/40 text-[#c9b8ff] hover:bg-[#c9b8ff]/10 disabled:opacity-40 transition-colors"
                title="Use AI to rewrite your prompt into 4 better variants"
              >
                {variantsLoading ? "✦ Thinking…" : "✦ AI variants"}
              </button>
            </div>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={2}
              placeholder="Type a rough idea, or pick a starter below — then hit AI variants to get 4 polished versions."
              className="mt-2 w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-base text-white placeholder:text-white/30 focus:outline-none focus:border-[#ff5a3d] resize-none"
            />

            {/* Starter chips */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="text-[9px] uppercase tracking-[0.18em] text-white/35 self-center mr-1">
                Starters:
              </span>
              {PROMPT_STARTERS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setPrompt(s.prompt)}
                  className="text-[10px] px-2 py-1 rounded-full border border-white/10 text-white/70 hover:border-[#ff5a3d]/60 hover:text-white transition-colors"
                  title={s.prompt}
                >
                  {s.emoji} {s.label}
                </button>
              ))}
            </div>

            {/* Variants results */}
            {variantsError && (
              <p className="mt-2 text-[11px] text-red-300/80">{variantsError}</p>
            )}
            {variants.length > 0 && (
              <div className="mt-3 rounded-lg border border-[#c9b8ff]/20 bg-[#c9b8ff]/[0.04] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.18em] text-[#c9b8ff]">
                    ✦ AI variants — tap one to use
                  </span>
                  <button
                    onClick={() => setVariants([])}
                    className="text-[10px] text-white/40 hover:text-white"
                  >
                    Clear
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {variants.map((v, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setPrompt(v);
                        setVariants([]);
                      }}
                      className="text-left text-[11px] leading-relaxed p-2.5 rounded border border-white/10 bg-black/30 hover:border-[#c9b8ff] hover:bg-black/50 transition-colors text-white/80"
                    >
                      <span className="text-[9px] uppercase tracking-[0.18em] text-[#c9b8ff]/70 block mb-1">
                        Variant {i + 1}
                      </span>
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 2 — Mode */}
          <div>
            <span className="text-[10px] uppercase tracking-[0.22em] text-white/50">
              2 · What do you want?
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {MODE_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    mode === m.id
                      ? "border-[#ff5a3d] bg-[#ff5a3d]/10"
                      : "border-white/10 bg-black/20 hover:border-white/30"
                  }`}
                >
                  <div className="text-base font-mono mb-1">{m.icon}</div>
                  <div className="text-sm font-medium text-white">{m.label}</div>
                  <div className="text-[10px] text-white/50">{m.hint}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 3 — Style */}
          <div>
            <span className="text-[10px] uppercase tracking-[0.22em] text-white/50">
              3 · Style
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {featuredStyles.map((s) => (
                <StyleThumb
                  key={s.id}
                  id={s.id}
                  active={styleId === s.id}
                  onClick={() => setStyleId(s.id)}
                  size="md"
                />
              ))}
            </div>
            <button
              onClick={() => setShowMoreStyles((v) => !v)}
              className="mt-2 text-[10px] uppercase tracking-[0.18em] text-white/50 hover:text-white"
            >
              {showMoreStyles ? "− Hide" : "+ More styles (creator presets)"}
            </button>
            {showMoreStyles && (
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {otherStyles.map((s) => (
                  <StyleThumb
                    key={s.id}
                    id={s.id}
                    active={styleId === s.id}
                    onClick={() => setStyleId(s.id)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* 4 — Aspect */}
          <div>
            <span className="text-[10px] uppercase tracking-[0.22em] text-white/50">
              4 · Shape
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {aspectsForMode.map((a) => (
                <Pill key={a} active={aspect === a} onClick={() => setAspect(a)}>
                  {a} {a === "9:16" && "· Reels"} {a === "1:1" && "· Square"} {a === "16:9" && "· YT"}
                </Pill>
              ))}
            </div>
          </div>

          {/* Advanced (collapsed by default — keeps the form clean) */}
          <div className="rounded-lg border border-white/5 bg-black/20">
            <button
              onClick={() => setShowAdvanced((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-2 text-[10px] uppercase tracking-[0.2em] text-white/50 hover:text-white"
            >
              <span>⚙ Advanced — quality, references, model</span>
              <span>{showAdvanced ? "−" : "+"}</span>
            </button>
            {showAdvanced && (
              <div className="px-3 pb-3 space-y-3 border-t border-white/5 pt-3">
                {/* Quality / bestOf */}
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-[0.18em] text-white/50">Quality</span>
                    <HelpTip text="Generate N candidates in parallel and auto-pick the sharpest, most on-prompt one. Higher = better but slower + more cost." />
                  </div>
                  <div className="mt-1.5 flex gap-1.5">
                    {[1, 2, 3, 4].map((n) => (
                      <Pill key={n} active={bestOf === n} onClick={() => setBestOf(n)}>
                        {n === 1 ? "Fast (×1)" : `Best of ${n}`}
                      </Pill>
                    ))}
                  </div>
                </div>

                {/* Model / provider */}
                {mode === "video" ? (
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase tracking-[0.18em] text-white/50">Video model</span>
                      <HelpTip text="Which text-to-video model. Kling 2.5 = best motion. Seedance / Veo / Hailuo are alternative looks." />
                    </div>
                    <div className="mt-1.5">
                      <PillRow items={VIDEO_MODELS} activeId={videoModel} onSelect={setVideoModel} />
                    </div>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-[0.18em] text-white/50">Provider</span>
                        <HelpTip text="fal · Seedream = photoreal. Lovable · Gemini = Nano Banana, best for in-image text + edits." />
                      </div>
                      <div className="mt-1.5">
                        <PillRow
                          items={PROVIDER_OPTIONS}
                          activeId={provider}
                          onSelect={(id) => {
                            const p = id as ProviderId;
                            setProvider(p);
                            setModel(MODELS_BY_PROVIDER[p][0].id);
                          }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-[0.18em] text-white/50">Model</span>
                        <HelpTip text="Specific model within the provider. Defaults marked 'Rec' are tuned for this app." />
                      </div>
                      <div className="mt-1.5">
                        <PillRow items={MODELS_BY_PROVIDER[provider]} activeId={model} onSelect={setModel} />
                      </div>
                    </div>
                  </div>
                )}

                {/* Reference images */}
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-[0.18em] text-white/50">Reference images</span>
                    <HelpTip text="Paste image URLs (one per line) — the model uses them as style/subject reference. Up to 6. Drop a previous generation URL here to keep the look." />
                  </div>
                  <textarea
                    value={referenceImagesText}
                    onChange={(e) => setReferenceImagesText(e.target.value)}
                    rows={2}
                    placeholder="https://… (one URL per line)"
                    className="mt-1.5 w-full bg-black/30 border border-white/10 rounded-md px-3 py-2 text-xs font-mono text-white/85 focus:outline-none focus:border-[#c9b8ff] resize-none"
                  />
                </div>

                {/* Background passthrough */}
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-[0.18em] text-white/50">Background image (text-only)</span>
                    <HelpTip text="Skip AI generation entirely. Renders your text overlay on top of this image. Cheapest, fastest path for re-captioning existing photos." />
                  </div>
                  <input
                    value={bgImageUrl}
                    onChange={(e) => setBgImageUrl(e.target.value)}
                    placeholder="https://… (optional — overrides AI generation)"
                    className="mt-1.5 w-full bg-black/30 border border-white/10 rounded-md px-3 py-2 text-xs font-mono text-white/85 focus:outline-none focus:border-[#c9b8ff]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Auto-download toggle — keeps assets on disk, since generated
              URLs at fal.ai / replicate expire eventually. */}
          <label className="flex items-center gap-2 text-[11px] text-white/60 select-none cursor-pointer">
            <input
              type="checkbox"
              checked={autoDownload}
              onChange={(e) => {
                setAutoDownloadState(e.target.checked);
                setAutoDownload(e.target.checked);
              }}
              className="h-3.5 w-3.5 accent-[#ff5a3d]"
            />
            Auto-download every generation to my computer
            <span className="ml-1 text-white/30">(URLs expire over time — this keeps assets permanent)</span>
          </label>

          {/* Generate */}
          <button
            onClick={handleGenerate}
            disabled={(!prompt.trim() && !bgImageUrl.trim()) || anyLoading}
            className="w-full py-4 rounded-xl bg-[#ff5a3d] text-[#0d0a1f] text-base font-semibold hover:bg-[#ff7a5d] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {anyLoading
              ? "Generating…"
              : mode === "carousel"
              ? "✦ Generate 3-slide carousel"
              : mode === "video"
              ? "✦ Generate 5s video"
              : bgImageUrl.trim()
              ? "✦ Render text on image"
              : bestOf > 1
              ? `✦ Generate image · best of ${bestOf}`
              : "✦ Generate image"}
          </button>
        </div>

        {/* ───── Results ───── */}
        {slides.length > 0 && (
          <div className="mt-10">
            <div className="flex items-end justify-between mb-4">
              <div>
                <p className="text-[11px] tracking-[0.22em] uppercase text-[#ff5a3d]">
                  — Your results
                </p>
                <h2 className="mt-1 text-2xl font-medium">{slides.length} {slides.length === 1 ? "slide" : "slides"}</h2>
              </div>
              <button
                onClick={() => setSlides([])}
                className="text-[10px] uppercase tracking-[0.18em] text-white/40 hover:text-red-300"
              >
                Clear all
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {slides.map((s) => (
                <ResultCard
                  key={s.id}
                  spec={s}
                  expanded={advancedOpenId === s.id}
                  onToggleEdit={() =>
                    setAdvancedOpenId((cur) => (cur === s.id ? null : s.id))
                  }
                  onUpdate={(patch) => update(s.id, patch)}
                  onPatchOverlay={(patch) => patchOverlay(s.id, patch)}
                  onRun={() => runOne(s)}
                  onRemove={() => removeSlide(s.id)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// One result card: thumb + Regenerate / Edit / Remove. Edit expands inline.
function ResultCard({
  spec,
  expanded,
  onToggleEdit,
  onUpdate,
  onPatchOverlay,
  onRun,
  onRemove,
}: {
  spec: SlideSpec;
  expanded: boolean;
  onToggleEdit: () => void;
  onUpdate: (patch: Partial<SlideSpec>) => void;
  onPatchOverlay: (patch: Partial<Overlay>) => void;
  onRun: () => void;
  onRemove: () => void;
}) {
  const style = MARKETING_STYLES.find((m) => m.id === spec.marketingStyle);
  const [aiEditOpen, setAiEditOpen] = useState(false);
  return (
    <div
      className={`rounded-xl border bg-black/30 overflow-hidden transition-colors ${
        expanded ? "border-[#ff5a3d] sm:col-span-2 lg:col-span-3" : "border-white/10 hover:border-white/30"
      }`}
    >
      <div className={expanded ? "lg:grid lg:grid-cols-[1fr_1fr] gap-4 p-4" : ""}>
        <div className={expanded ? "" : ""}>
          <SlideCanvas spec={spec} />
        </div>
        <div className={`${expanded ? "" : "p-3"} space-y-2`}>
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.15em] text-white/45">
            <StatusDot status={spec.status} />
            <span className="text-white/70">{spec.role}</span>
            <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: style?.accent }} />
            <span className="truncate">{style?.label}</span>
            <span className="ml-auto">{spec.aspect}</span>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-[0.18em] text-white/35 mb-0.5">Prompt</div>
            <p className="text-xs text-white/85 line-clamp-3">{spec.prompt}</p>
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] pt-1 border-t border-white/5">
            <MetaRow label="Provider" value={PROVIDER_OPTIONS.find((p) => p.id === spec.provider)?.name ?? spec.provider} />
            <MetaRow label="Model" value={MODELS_BY_PROVIDER[spec.provider]?.find((m) => m.id === spec.model)?.name ?? spec.model.split("/").pop() ?? spec.model} />
            <MetaRow label="Media" value={spec.mediaType} />
            <MetaRow label="Aspect" value={spec.aspect} />
          </div>
          <div className="flex gap-1.5 pt-1">
            <button
              onClick={onRun}
              disabled={spec.status === "loading"}
              className="flex-1 text-[10px] uppercase tracking-[0.15em] px-2 py-1.5 rounded border border-white/15 hover:border-[#ff5a3d] hover:text-[#ff5a3d] disabled:opacity-40 transition-colors"
            >
              ↻ Regen
            </button>
            <button
              onClick={() => setAiEditOpen((v) => !v)}
              disabled={!spec.media || spec.kind === "video"}
              className={`flex-1 text-[10px] uppercase tracking-[0.15em] px-2 py-1.5 rounded border transition-colors ${
                aiEditOpen
                  ? "border-[#c9b8ff] text-[#c9b8ff] bg-[#c9b8ff]/10"
                  : "border-white/15 hover:border-[#c9b8ff] hover:text-[#c9b8ff]"
              } disabled:opacity-40`}
              title="Edit this image with AI — 'remove the logo', 'make it sunset', 'add neon sign'"
            >
              ✦ AI edit
            </button>
            <button
              onClick={onToggleEdit}
              className={`flex-1 text-[10px] uppercase tracking-[0.15em] px-2 py-1.5 rounded border transition-colors ${
                expanded
                  ? "border-[#ff5a3d] text-[#ff5a3d] bg-[#ff5a3d]/10"
                  : "border-white/15 hover:border-white/40"
              }`}
            >
              ⚙ {expanded ? "Close" : "Edit"}
            </button>
            <button
              onClick={onRemove}
              className="text-[10px] px-2 py-1.5 rounded border border-white/15 hover:border-red-400/50 hover:text-red-300 transition-colors"
              aria-label="Remove"
            >
              ✕
            </button>
          </div>
          {aiEditOpen && spec.media && spec.kind !== "video" && (
            <AiEditPanel
              imageUrl={spec.media}
              onApply={(newUrl) => {
                onUpdate({ media: newUrl, generatedAt: Date.now() });
                setAiEditOpen(false);
              }}
            />
          )}
          {expanded && (
            <div className="pt-3 space-y-3">
              <SlideToolbar spec={spec} onRun={onRun} />
              <SettingsEditor spec={spec} onUpdate={onUpdate} />
              <OverlayEditor overlay={spec.overlay} onChange={onPatchOverlay} />
              {spec.composedPrompt && (
                <details className="rounded-lg border border-white/10 bg-black/30 p-3">
                  <summary className="text-[10px] uppercase tracking-[0.18em] text-[#a99fc6] cursor-pointer">
                    Composed prompt
                  </summary>
                  <pre className="mt-2 text-[11px] font-mono text-white/65 whitespace-pre-wrap leading-relaxed">
                    {spec.composedPrompt}
                  </pre>
                </details>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusDot({ status }: { status: SlideSpec["status"] }) {
  const color =
    status === "done"
      ? "bg-emerald-400"
      : status === "loading"
      ? "bg-amber-400 animate-pulse"
      : status === "error"
      ? "bg-red-400"
      : "bg-white/20";
  return <span className={`inline-block w-1.5 h-1.5 rounded-full ${color}`} />;
}

const EDIT_QUICK_PROMPTS = [
  "Remove text + logos",
  "Make it golden hour",
  "Brighter, more contrast",
  "Cinematic teal & orange grade",
  "Add subtle film grain",
  "Replace background with seamless studio gradient",
];

function AiEditPanel({
  imageUrl,
  onApply,
}: {
  imageUrl: string;
  onApply: (newUrl: string) => void;
}) {
  const edit = useServerFn(editImage);
  const [editPrompt, setEditPrompt] = useState("");
  const [editProvider, setEditProvider] = useState<"lovable-gemini" | "fal-seedream">("lovable-gemini");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function run() {
    if (!editPrompt.trim()) return;
    setLoading(true);
    setErr(null);
    try {
      const r = await edit({
        data: { imageUrl, prompt: editPrompt.trim(), provider: editProvider },
      });
      const url = (r as { imageUrl?: string }).imageUrl;
      if (!url) throw new Error("No image returned");
      onApply(url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Edit failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-2 rounded-lg border border-[#c9b8ff]/30 bg-[#c9b8ff]/[0.05] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[10px] uppercase tracking-[0.18em] text-[#c9b8ff]">✦ AI edit this image</span>
        <PillRow
          items={[
            { id: "lovable-gemini", name: "Nano Banana", hint: "Text + small edits", recommended: true },
            { id: "fal-seedream", name: "Seedream", hint: "Photoreal compositing" },
          ]}
          activeId={editProvider}
          onSelect={(id) => setEditProvider(id as "lovable-gemini" | "fal-seedream")}
        />
      </div>
      <textarea
        value={editPrompt}
        onChange={(e) => setEditPrompt(e.target.value)}
        rows={2}
        placeholder="What should change? e.g. 'remove the text in the corner', 'change shirt to red', 'sunset lighting'"
        className="w-full bg-black/40 border border-white/10 rounded-md px-3 py-2 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-[#c9b8ff] resize-none"
      />
      <div className="flex flex-wrap gap-1">
        {EDIT_QUICK_PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => setEditPrompt(p)}
            className="text-[9px] px-1.5 py-0.5 rounded-full border border-white/10 text-white/60 hover:border-[#c9b8ff]/60 hover:text-white"
          >
            {p}
          </button>
        ))}
      </div>
      {err && <p className="text-[10px] text-red-300">{err}</p>}
      <button
        onClick={run}
        disabled={!editPrompt.trim() || loading}
        className="w-full py-2 rounded-md bg-[#c9b8ff] text-[#0d0a1f] text-xs font-semibold hover:bg-white disabled:opacity-40 transition-colors"
      >
        {loading ? "Editing…" : "Apply AI edit"}
      </button>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-1 min-w-0">
      <span className="text-white/35 uppercase tracking-[0.12em] text-[9px]">{label}</span>
      <span className="text-white/75 truncate font-mono text-[10px]">{value}</span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Canvas pane (center): selected slide preview + overlay editor + settings
// ─────────────────────────────────────────────────────────────────────────────

function CanvasPane({
  spec,
  onUpdate,
  onPatchOverlay,
  onRun,
}: {
  spec: SlideSpec | null;
  onUpdate: (patch: Partial<SlideSpec>) => void;
  onPatchOverlay: (patch: Partial<Overlay>) => void;
  onRun: () => void;
}) {
  if (!spec) {
    return (
      <div className="rounded-xl border border-dashed border-white/10 p-12 text-center text-white/40 text-sm">
        Add a slide on the left to start.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SlideCanvas spec={spec} />
      <SlideToolbar spec={spec} onRun={onRun} />
      <SettingsEditor spec={spec} onUpdate={onUpdate} />
      <OverlayEditor overlay={spec.overlay} onChange={onPatchOverlay} />
      {spec.composedPrompt && (
        <details className="rounded-lg border border-white/10 bg-black/30 p-3">
          <summary className="text-[10px] uppercase tracking-[0.18em] text-[#a99fc6] cursor-pointer">
            Composed prompt
          </summary>
          <pre className="mt-2 text-[11px] font-mono text-white/65 whitespace-pre-wrap leading-relaxed">
            {spec.composedPrompt}
          </pre>
        </details>
      )}
    </div>
  );
}

function aspectClass(a: AspectRatio): string {
  return {
    "1:1": "aspect-square",
    "4:5": "aspect-[4/5]",
    "3:4": "aspect-[3/4]",
    "16:9": "aspect-video",
    "9:16": "aspect-[9/16]",
  }[a];
}

function SlideCanvas({ spec }: { spec: SlideSpec }) {
  const containerClass = `relative w-full mx-auto ${aspectClass(spec.aspect)} max-h-[70vh] rounded-xl overflow-hidden border border-white/10 bg-black`;
  const o = spec.overlay;
  const flex = POSITION_TO_FLEX[o.position];

  return (
    <div className={containerClass} style={{ maxWidth: spec.aspect === "9:16" || spec.aspect === "3:4" ? "min(100%, 480px)" : undefined }}>
      {spec.media ? (
        spec.kind === "video" ? (
          <video src={spec.media} autoPlay muted loop playsInline className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <img src={spec.media} alt={spec.prompt} className="absolute inset-0 w-full h-full object-cover" />
        )
      ) : (
        <div className="absolute inset-0 grid place-items-center text-white/30 text-xs uppercase tracking-[0.2em]">
          {spec.status === "loading" ? "Generating…" : spec.status === "error" ? "Failed" : "Not generated"}
        </div>
      )}

      {o.enabled && o.text.trim() && (
        <div
          className="absolute inset-0 flex pointer-events-none"
          style={{
            padding: `${o.paddingPct}%`,
            justifyContent: flex.justify,
            alignItems: flex.align,
          }}
        >
          <div
            style={{
              maxWidth: `${o.maxWidthPct}%`,
              fontFamily: `"${o.fontFamily}", system-ui, sans-serif`,
              fontWeight: o.weight,
              fontStyle: o.italic ? "italic" : "normal",
              fontSize: `${o.sizePct}cqh`,
              color: o.color,
              backgroundColor: o.bgColor === "transparent" ? undefined : o.bgColor,
              padding: o.bgColor !== "transparent" ? "0.25em 0.5em" : undefined,
              letterSpacing: `${o.letterSpacing}em`,
              textTransform: o.uppercase ? "uppercase" : undefined,
              textAlign: o.align,
              lineHeight: 1.1,
              containerType: "size",
            }}
          >
            {o.text}
          </div>
        </div>
      )}

      {spec.status === "loading" && (
        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm grid place-items-center">
          <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-[#c9b8ff] animate-spin" />
        </div>
      )}

      {spec.error && (
        <div className="absolute bottom-0 left-0 right-0 bg-red-900/80 text-red-100 text-xs p-2">
          {spec.error}
        </div>
      )}
    </div>
  );
}

function SlideToolbar({ spec, onRun }: { spec: SlideSpec; onRun: () => void }) {
  const [exporting, setExporting] = useState(false);

  async function exportPng() {
    if (!spec.media || spec.kind === "video") return;
    setExporting(true);
    try {
      const blob = await composeImageWithOverlay(spec.media, spec.overlay);
      downloadBlob(blob, `${spec.role.toLowerCase().replace(/\s+/g, "-")}-${spec.id.slice(0, 6)}.png`);
    } catch (e) {
      console.error(e);
      alert(`Export failed: ${e instanceof Error ? e.message : "unknown"}`);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        onClick={onRun}
        disabled={spec.status === "loading"}
        className="px-4 py-2 text-sm rounded-lg bg-[#c9b8ff] text-[#0d0a1f] font-medium hover:bg-white disabled:opacity-50 transition-colors"
      >
        {spec.status === "loading" ? "Generating…" : spec.media ? "Regenerate" : "Generate"}
      </button>
      <button
        onClick={exportPng}
        disabled={!spec.media || spec.kind === "video" || exporting}
        className="px-3 py-2 text-xs rounded-lg border border-white/15 hover:border-[#c9b8ff] hover:text-[#c9b8ff] disabled:opacity-40 transition-colors"
      >
        {exporting ? "Exporting…" : "Export PNG with overlay"}
      </button>
      {spec.media && (
        <a
          href={spec.media}
          target="_blank"
          rel="noopener noreferrer"
          download
          className="px-3 py-2 text-xs rounded-lg border border-white/15 hover:border-white/40 transition-colors"
        >
          Raw download
        </a>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Settings editor (per-slide)
// ─────────────────────────────────────────────────────────────────────────────

function SettingsEditor({
  spec,
  onUpdate,
}: {
  spec: SlideSpec;
  onUpdate: (patch: Partial<SlideSpec>) => void;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-4">
      <SectionLabel>Subject & role</SectionLabel>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field
          label="Subject / prompt"
          tip="What the image is OF. A short description — 'founder portrait', 'product hero', 'community event'. Gets combined with the style + role automatically."
        >
          <textarea
            value={spec.prompt}
            onChange={(e) => onUpdate({ prompt: e.target.value })}
            rows={2}
            placeholder="e.g. founder portrait, golden hour"
            className="w-full bg-black/30 border border-white/10 rounded-md px-3 py-2 text-sm text-[#f1eef8] focus:outline-none focus:border-[#c9b8ff] resize-none"
          />
        </Field>
        <Field
          label="Slide role"
          tip="Where this slide sits in the workflow. Hero = wide opener, Hook = punchy first frame, Call to action = closer. Controls composition only."
        >
          <select
            value={spec.role}
            onChange={(e) => onUpdate({ role: e.target.value as SlideRole })}
            className="w-full bg-black/30 border border-white/10 rounded-md px-3 py-2 text-sm text-[#f1eef8] focus:outline-none focus:border-[#c9b8ff]"
          >
            {SLIDE_ROLES.map((r) => (
              <option key={r.id} value={r.id} className="bg-[#15102e]">
                {r.id} — {r.description.slice(0, 40)}…
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="flex items-center justify-between">
        <SectionLabel>Marketing style</SectionLabel>
        <HelpTip text="The visual + copy tone. Pick a creator/brand vibe — Hormozi yellow caption, Apple minimal, MrBeast thumbnail, etc. Sets fonts, colors, mood." />
      </div>
      <StyleGrid
        activeId={spec.marketingStyle}
        onSelect={(id: MarketingStyleId) => onUpdate({ marketingStyle: id })}
      />

      <div className="flex items-center justify-between">
        <SectionLabel>Tone preset</SectionLabel>
        <HelpTip text="Extra lighting/finish layered on top of the marketing style. Editorial = cinematic, Studio = clean white, Neon = noir wet streets." />
      </div>
      <PillRow
        items={STYLE_OPTIONS}
        activeId={spec.stylePreset}
        onSelect={(id) => onUpdate({ stylePreset: id as StylePresetId })}
      />

      <div className="grid sm:grid-cols-2 gap-3">
        <Field
          label="Aspect"
          tip="Image shape. 9:16 = TikTok/Reels, 1:1 = Instagram square, 16:9 = YouTube, 4:5 = Insta feed portrait."
        >
          <div className="flex flex-wrap gap-1.5">
            {ASPECT_OPTIONS.map((a) => (
              <Pill key={a} active={spec.aspect === a} onClick={() => onUpdate({ aspect: a })}>
                {a}
              </Pill>
            ))}
          </div>
        </Field>
        <Field
          label="Media"
          tip="Image = single still (fast, 1-4 stills). Video = 5-second clip via fal Kling (~30s wait)."
        >
          <div className="flex flex-wrap gap-1.5">
            <Pill active={spec.mediaType === "image"} onClick={() => onUpdate({ mediaType: "image" })}>
              Image
            </Pill>
            <Pill active={spec.mediaType === "video"} onClick={() => onUpdate({ mediaType: "video" })}>
              Video
            </Pill>
          </div>
        </Field>
      </div>

      {spec.mediaType === "video" ? (
        <Field
          label="Video model"
          tip="Which text-to-video model to use. Kling 2.5 Turbo Pro gives the best motion + adherence. Seedance / Veo / Hailuo are alternative looks."
        >
          <PillRow
            items={VIDEO_MODELS}
            activeId={spec.videoModel ?? VIDEO_MODELS[0].id}
            onSelect={(id) => onUpdate({ videoModel: id })}
          />
        </Field>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          <Field
            label="Provider"
            tip="Which AI service generates the image. fal · Seedream matches the gallery look. Lovable · Gemini is Google's Nano Banana."
          >
            <PillRow
              items={PROVIDER_OPTIONS}
              activeId={spec.provider}
              onSelect={(id) =>
                onUpdate({ provider: id as ProviderId, model: MODELS_BY_PROVIDER[id as ProviderId][0].id })
              }
            />
          </Field>
          <Field
            label="Model"
            tip="The specific model from the provider. Defaults are usually best — try others if results look off."
          >
            <PillRow
              items={MODELS_BY_PROVIDER[spec.provider]}
              activeId={spec.model}
              onSelect={(id) => onUpdate({ model: id })}
            />
          </Field>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Overlay editor (per-slide text)
// ─────────────────────────────────────────────────────────────────────────────

function OverlayEditor({
  overlay,
  onChange,
}: {
  overlay: Overlay;
  onChange: (patch: Partial<Overlay>) => void;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-4">
      <div className="flex items-center justify-between">
        <SectionLabel>Text overlay</SectionLabel>
        <label className="flex items-center gap-2 text-xs text-white/70 cursor-pointer">
          <input
            type="checkbox"
            checked={overlay.enabled}
            onChange={(e) => onChange({ enabled: e.target.checked })}
            className="accent-[#c9b8ff]"
          />
          Enabled
        </label>
      </div>

      <textarea
        value={overlay.text}
        onChange={(e) => onChange({ text: e.target.value })}
        rows={2}
        placeholder="Headline / caption"
        className="w-full bg-black/30 border border-white/10 rounded-md px-3 py-2 text-sm text-[#f1eef8] focus:outline-none focus:border-[#c9b8ff] resize-none"
      />

      <Field label="Position">
        <div className="grid grid-cols-3 gap-1 max-w-[200px]">
          {OVERLAY_POSITIONS.map((p) => (
            <button
              key={p}
              onClick={() => onChange({ position: p })}
              className={`h-8 rounded border text-[9px] ${
                overlay.position === p
                  ? "border-[#c9b8ff] bg-[#c9b8ff]/10 text-[#c9b8ff]"
                  : "border-white/10 text-white/40 hover:border-white/30"
              }`}
              aria-label={p}
            >
              ●
            </button>
          ))}
        </div>
      </Field>

      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Font">
          <select
            value={overlay.fontFamily}
            onChange={(e) => onChange({ fontFamily: e.target.value })}
            className="w-full bg-black/30 border border-white/10 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-[#c9b8ff]"
          >
            {FONT_OPTIONS.map((f) => (
              <option key={f} value={f} className="bg-[#15102e]">
                {f}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Weight">
          <div className="flex gap-1">
            {[400, 600, 800, 900].map((w) => (
              <Pill key={w} active={overlay.weight === w} onClick={() => onChange({ weight: w as Overlay["weight"] })}>
                {w}
              </Pill>
            ))}
          </div>
        </Field>
        <Field label={`Size · ${overlay.sizePct}%`}>
          <input
            type="range"
            min={2}
            max={20}
            step={0.5}
            value={overlay.sizePct}
            onChange={(e) => onChange({ sizePct: Number(e.target.value) })}
            className="w-full accent-[#c9b8ff]"
          />
        </Field>
        <Field label={`Max width · ${overlay.maxWidthPct}%`}>
          <input
            type="range"
            min={20}
            max={100}
            value={overlay.maxWidthPct}
            onChange={(e) => onChange({ maxWidthPct: Number(e.target.value) })}
            className="w-full accent-[#c9b8ff]"
          />
        </Field>
        <Field label="Color">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={overlay.color}
              onChange={(e) => onChange({ color: e.target.value })}
              className="h-8 w-12 bg-transparent border border-white/10 rounded cursor-pointer"
            />
            <input
              type="text"
              value={overlay.color}
              onChange={(e) => onChange({ color: e.target.value })}
              className="flex-1 bg-black/30 border border-white/10 rounded-md px-2 py-1.5 text-xs font-mono focus:outline-none focus:border-[#c9b8ff]"
            />
          </div>
        </Field>
        <Field label="Background">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={overlay.bgColor === "transparent" ? "#000000" : overlay.bgColor}
              onChange={(e) => onChange({ bgColor: e.target.value })}
              className="h-8 w-12 bg-transparent border border-white/10 rounded cursor-pointer"
              disabled={overlay.bgColor === "transparent"}
            />
            <button
              onClick={() => onChange({ bgColor: overlay.bgColor === "transparent" ? "#000000" : "transparent" })}
              className="text-[10px] px-2 py-1.5 rounded border border-white/15 hover:border-white/40 transition-colors"
            >
              {overlay.bgColor === "transparent" ? "Add bg" : "Clear"}
            </button>
          </div>
        </Field>
        <Field label="Align">
          <div className="flex gap-1">
            {(["left", "center", "right"] as const).map((a) => (
              <Pill key={a} active={overlay.align === a} onClick={() => onChange({ align: a })}>
                {a}
              </Pill>
            ))}
          </div>
        </Field>
        <Field label={`Padding · ${overlay.paddingPct}%`}>
          <input
            type="range"
            min={0}
            max={15}
            step={0.5}
            value={overlay.paddingPct}
            onChange={(e) => onChange({ paddingPct: Number(e.target.value) })}
            className="w-full accent-[#c9b8ff]"
          />
        </Field>
      </div>

      <div className="flex gap-4 text-xs">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={overlay.italic}
            onChange={(e) => onChange({ italic: e.target.checked })}
            className="accent-[#c9b8ff]"
          />
          Italic
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={overlay.uppercase}
            onChange={(e) => onChange({ uppercase: e.target.checked })}
            className="accent-[#c9b8ff]"
          />
          UPPERCASE
        </label>
        <button
          onClick={() => onChange({ ...DEFAULT_OVERLAY })}
          className="ml-auto text-[10px] uppercase tracking-[0.15em] text-white/40 hover:text-white"
        >
          Reset
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared bits
// ─────────────────────────────────────────────────────────────────────────────

function Field({
  label,
  tip,
  children,
}: {
  label: string;
  tip?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-[10px] tracking-[0.18em] uppercase text-white/40 mb-1.5 flex items-center">
        {label}
        {tip && <HelpTip text={tip} />}
      </p>
      {children}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] tracking-[0.2em] uppercase text-[#c9b8ff]">{children}</p>
  );
}

function Pill({
  active,
  onClick,
  children,
  disabled,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`text-[11px] px-2.5 py-1 rounded-full border transition-colors disabled:opacity-40 ${
        active
          ? "border-[#c9b8ff] bg-[#c9b8ff]/10 text-[#c9b8ff]"
          : "border-white/10 text-white/70 hover:border-white/30"
      }`}
    >
      {children}
    </button>
  );
}

function PillRow<T extends { id: string; name: string; hint?: string; recommended?: boolean }>({
  items,
  activeId,
  onSelect,
}: {
  items: readonly T[];
  activeId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((it) => (
        <Pill key={it.id} active={activeId === it.id} onClick={() => onSelect(it.id)}>
          <span className="inline-flex items-center gap-1.5">
            {it.name}
            {it.hint ? <span className="opacity-50">{it.hint}</span> : null}
            {it.recommended ? (
              <span className="ml-0.5 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-1.5 py-[1px] text-[9px] uppercase tracking-wider text-emerald-300">
                Rec
              </span>
            ) : null}
          </span>
        </Pill>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Existing gallery (below the studio)
// ─────────────────────────────────────────────────────────────────────────────

function Gallery() {
  const total = data.batches.reduce((n, b) => n + b.assets.length, 0);
  return (
    <>
      <header className="border-b border-white/5">
        <div className="mx-auto max-w-6xl px-6 pt-20 pb-12">
          <p className="text-[11px] tracking-[0.22em] uppercase text-[#a99fc6]">
            — Archive · {total} images · {data.batches.length} style batches
          </p>
          <h2 className="mt-3 text-4xl md:text-5xl font-medium tracking-[-0.025em]">
            Past batches{" "}
            <span className="italic font-serif text-[#c9b8ff]">archive</span>.
          </h2>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-16 space-y-24">
        {data.batches.map((b) => (
          <BatchSection key={b.id} b={b as Batch} />
        ))}
      </main>
      <footer className="border-t border-white/5">
        <div className="mx-auto max-w-6xl px-6 py-10 text-xs text-white/40 leading-relaxed">
          Composed with a custom Pillow + Inter Tight / Instrument Serif type system.
        </div>
      </footer>
    </>
  );
}

function BatchSection({ b }: { b: Batch }) {
  const styleId = batchIdToStyleId(b.id);
  return (
    <section id={b.id} className="scroll-mt-12">
      <div className="mb-8 border-b border-white/10 pb-5">
        <p className="text-[11px] tracking-[0.22em] uppercase text-[#a99fc6]">
          — Batch · {b.assets.length} slides
        </p>
        <h3 className="mt-2 text-3xl font-medium tracking-[-0.02em]">{b.name}</h3>
        <p className="mt-2 text-white/60 max-w-xl text-sm">{b.tagline}</p>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[10px] uppercase tracking-[0.15em] text-white/50">
          <span><span className="text-white/30">Provider</span> <span className="font-mono normal-case tracking-normal text-white/80">{b.provider}</span></span>
          <span><span className="text-white/30">Model</span> <span className="font-mono normal-case tracking-normal text-white/80">{b.model.split("/").pop()}</span></span>
        </div>
        <details className="mt-3 group">
          <summary className="cursor-pointer text-[10px] uppercase tracking-[0.18em] text-[#c9b8ff]/70 hover:text-[#c9b8ff]">
            Base prompt ▾
          </summary>
          <pre className="mt-2 text-[11px] font-mono text-white/60 whitespace-pre-wrap leading-relaxed max-w-3xl">
            {b.base_prompt}
          </pre>
        </details>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {b.assets.map((a) => (
          <AssetCard key={a.id} a={a as Asset} batch={b} styleId={styleId} />
        ))}
      </div>
    </section>
  );
}

function AssetCard({ a, batch, styleId }: { a: Asset; batch: Batch; styleId: MarketingStyleId }) {
  const aspect = deriveAspect(a.width, a.height);
  const copy = (a as Asset & { copy?: { eyebrow?: string; headline?: string; sub?: string } }).copy;
  const [copied, setCopied] = useState(false);
  const [filled, setFilled] = useState(false);

  async function handleCopy() {
    const text = a.prompt ?? "";
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* ignore */
    }
  }

  function handleUse() {
    dispatchPrefill({ prompt: a.prompt ?? "", styleId, aspect });
    setFilled(true);
    setTimeout(() => setFilled(false), 1400);
  }

  return (
    <div className="rounded-lg overflow-hidden ring-1 ring-white/5 bg-black/30 flex flex-col">
      <a href={a.image} download className="block group relative">
        <img src={a.image} alt={a.title} loading="lazy" className="w-full h-auto block group-hover:opacity-90 transition" />
        <div className="absolute top-2 right-2 text-[9px] uppercase tracking-[0.15em] font-mono bg-black/60 backdrop-blur px-1.5 py-0.5 rounded text-white/80">
          {a.format}
        </div>
      </a>
      <div className="p-3 space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <h4 className="font-medium text-white/90 truncate flex-1">{a.title}</h4>
          <span className="text-[9px] font-mono text-white/40">{aspect}</span>
        </div>
        {(a as Asset & { composer?: string }).composer && (
          <span className="inline-block text-[9px] uppercase tracking-[0.15em] px-1.5 py-0.5 rounded bg-white/5 text-[#c9b8ff]/80 font-mono normal-case tracking-normal">
            {(a as Asset & { composer?: string }).composer}
          </span>
        )}
        {copy && (copy.headline || copy.eyebrow || copy.sub) && (
          <div className="rounded border border-white/5 bg-black/40 p-2 space-y-0.5">
            {copy.eyebrow && <p className="text-[9px] uppercase tracking-[0.18em] text-[#ff5a3d]/80">{copy.eyebrow}</p>}
            {copy.headline && <p className="text-[11px] text-white/90 leading-snug">{copy.headline}</p>}
            {copy.sub && <p className="text-[10px] text-white/50 leading-snug">{copy.sub}</p>}
          </div>
        )}
        <details>
          <summary className="text-[9px] uppercase tracking-[0.18em] text-white/40 cursor-pointer hover:text-white/70">Prompt ▾</summary>
          <p className="mt-1.5 text-[10px] font-mono text-white/60 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">{a.prompt}</p>
        </details>
        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[9px] uppercase tracking-[0.12em] text-white/35 pt-1 border-t border-white/5">
          <div><span>Prov</span> <span className="font-mono normal-case tracking-normal text-white/65">{batch.provider}</span></div>
          <div className="truncate"><span>Model</span> <span className="font-mono normal-case tracking-normal text-white/65">{batch.model.split("/").pop()}</span></div>
        </div>
        <div className="flex flex-wrap gap-1.5 pt-1">
          <button
            type="button"
            onClick={handleCopy}
            className={`flex-1 min-w-[100px] text-[10px] uppercase tracking-[0.15em] px-2 py-1.5 rounded border transition-colors ${copied ? "border-emerald-400/60 text-emerald-300 bg-emerald-400/10" : "border-white/15 hover:border-white/40"}`}
          >
            {copied ? "✓ Copied" : "⧉ Copy prompt"}
          </button>
          <button
            type="button"
            onClick={handleUse}
            className={`flex-1 min-w-[100px] text-[10px] uppercase tracking-[0.15em] px-2 py-1.5 rounded border transition-colors ${filled ? "border-emerald-400/60 text-emerald-300 bg-emerald-400/10" : "border-[#ff5a3d]/40 text-[#ff5a3d] hover:bg-[#ff5a3d]/10"}`}
          >
            {filled ? "✓ Filled" : "↑ Use in Studio"}
          </button>
          <a
            href={`/compose-editor?bg=${encodeURIComponent(a.image)}&aspect=${encodeURIComponent(aspect)}`}
            className="flex-1 min-w-[100px] text-center text-[10px] uppercase tracking-[0.15em] px-2 py-1.5 rounded border border-[#c9b8ff]/40 text-[#c9b8ff] hover:bg-[#c9b8ff]/10 transition-colors"
          >
            ✎ Edit text
          </a>
          <a
            href={`/canvas?bg=${encodeURIComponent(a.image)}&aspect=${encodeURIComponent(aspect)}`}
            className="flex-1 min-w-[100px] text-center text-[10px] uppercase tracking-[0.15em] px-2 py-1.5 rounded border border-[#a78bfa]/40 text-[#a78bfa] hover:bg-[#a78bfa]/10 transition-colors"
          >
            ✦ Canvas
          </a>
          <a
            href={a.image}
            download
            className="text-[10px] px-2 py-1.5 rounded border border-white/15 hover:border-white/40 transition-colors"
            aria-label="Download"
          >
            ↓
          </a>
        </div>
      </div>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import data from "@/data/assets.json";
import { generateSlide } from "@/lib/generate.functions";
import {
  MARKETING_STYLES,
  type MarketingStyleId,
} from "@/lib/marketing-styles";
import { StyleGrid, HelpTip } from "@/components/studio/StyleThumb";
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

export const Route = createFileRoute("/")({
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

const PROVIDER_OPTIONS: { id: ProviderId; name: string; hint: string }[] = [
  { id: "fal-seedream", name: "fal · Seedream", hint: "Default" },
  { id: "lovable-gemini", name: "Lovable · Gemini", hint: "Nano Banana" },
];

const MODELS_BY_PROVIDER: Record<ProviderId, { id: string; name: string }[]> = {
  "fal-seedream": [
    { id: "fal-ai/bytedance/seedream/v4/text-to-image", name: "Seedream v4" },
    { id: "fal-ai/flux-pro/v1.1-ultra", name: "Flux Pro 1.1 Ultra" },
  ],
  "lovable-gemini": [
    { id: "google/gemini-3.1-flash-image-preview", name: "Nano Banana 2" },
    { id: "google/gemini-3-pro-image-preview", name: "Gemini 3 Pro" },
    { id: "google/gemini-2.5-flash-image", name: "Nano Banana" },
  ],
};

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
      <Gallery />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Studio: 3-pane on desktop, tab switcher on mobile
// ─────────────────────────────────────────────────────────────────────────────

type Tab = "composer" | "canvas" | "history";

function Walkthrough() {
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("studio-walkthrough-dismissed") === "1";
  });
  if (dismissed) return null;
  const steps = [
    {
      n: 1,
      title: "Pick a slide on the left",
      body: "Each row is one image. Drag to reorder, click to edit.",
    },
    {
      n: 2,
      title: "Write your subject + pick a style",
      body: "Subject = what's in the shot. Style = the visual vibe (Hormozi, Apple, MrBeast…). Click a thumbnail to see the look.",
    },
    {
      n: 3,
      title: "Generate + add overlay text",
      body: "Hit Generate. Then turn on Text overlay below the canvas to bake in a headline. Export PNG when done.",
    },
  ];
  return (
    <div className="mb-5 rounded-xl border border-[#c9b8ff]/30 bg-[#c9b8ff]/[0.04] p-4 relative">
      <button
        onClick={() => {
          localStorage.setItem("studio-walkthrough-dismissed", "1");
          setDismissed(true);
        }}
        className="absolute top-2 right-2 text-white/40 hover:text-white text-sm w-6 h-6 grid place-items-center rounded hover:bg-white/10"
        aria-label="Dismiss"
      >
        ✕
      </button>
      <p className="text-[10px] uppercase tracking-[0.22em] text-[#c9b8ff] mb-3">
        How this works
      </p>
      <div className="grid sm:grid-cols-3 gap-4">
        {steps.map((s) => (
          <div key={s.n} className="flex gap-3">
            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[#c9b8ff] text-[#0d0a1f] text-xs font-bold grid place-items-center">
              {s.n}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white">{s.title}</p>
              <p className="text-xs text-white/55 leading-relaxed mt-0.5">{s.body}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Studio() {
  const [slides, setSlides] = useState<SlideSpec[]>(() => [
    newSlideSpec({
      role: "Hero",
      prompt: "mobile editing club kickoff",
      marketingStyle: "editorial-chromatic",
      aspect: "4:5",
    }),
    newSlideSpec({
      role: "Hook",
      prompt: "mobile editing club kickoff",
      marketingStyle: "warm-analog-film",
      aspect: "1:1",
    }),
    newSlideSpec({
      role: "Call to action",
      prompt: "mobile editing club kickoff",
      marketingStyle: "editorial-chromatic",
      aspect: "4:5",
    }),
  ]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedId && slides[0]) setSelectedId(slides[0].id);
    if (selectedId && !slides.some((s) => s.id === selectedId)) {
      setSelectedId(slides[0]?.id ?? null);
    }
  }, [slides, selectedId]);

  const selected = slides.find((s) => s.id === selectedId) ?? null;
  const generate = useServerFn(generateSlide);

  function update(id: string, patch: Partial<SlideSpec>) {
    setSlides((arr) => arr.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function patchOverlay(id: string, patch: Partial<Overlay>) {
    setSlides((arr) =>
      arr.map((s) => (s.id === id ? { ...s, overlay: { ...s.overlay, ...patch } } : s)),
    );
  }

  function addSlide() {
    const last = slides[slides.length - 1];
    const spec = newSlideSpec(
      last
        ? {
            prompt: last.prompt,
            marketingStyle: last.marketingStyle,
            stylePreset: last.stylePreset,
            aspect: last.aspect,
            provider: last.provider,
            model: last.model,
          }
        : undefined,
    );
    setSlides((arr) => [...arr, spec]);
    setSelectedId(spec.id);
  }

  function duplicateSlide(id: string) {
    const original = slides.find((s) => s.id === id);
    if (!original) return;
    const copy: SlideSpec = {
      ...original,
      id: crypto.randomUUID(),
      status: "idle",
      media: undefined,
    };
    setSlides((arr) => {
      const idx = arr.findIndex((s) => s.id === id);
      return [...arr.slice(0, idx + 1), copy, ...arr.slice(idx + 1)];
    });
    setSelectedId(copy.id);
  }

  function removeSlide(id: string) {
    setSlides((arr) => arr.filter((s) => s.id !== id));
  }

  function reorder(activeId: string, overId: string) {
    setSlides((arr) => {
      const from = arr.findIndex((s) => s.id === activeId);
      const to = arr.findIndex((s) => s.id === overId);
      if (from < 0 || to < 0) return arr;
      return arrayMove(arr, from, to);
    });
  }

  async function runOne(spec: SlideSpec) {
    update(spec.id, { status: "loading", error: undefined });
    try {
      const r = await generate({
        data: {
          prompt: spec.prompt,
          role: spec.role,
          roleDescription:
            SLIDE_ROLES.find((r) => r.id === spec.role)?.description ?? spec.role,
          stylePreset: spec.stylePreset,
          marketingStyle: spec.marketingStyle,
          aspect: spec.aspect,
          provider: spec.provider,
          model: spec.model,
          mediaType: spec.mediaType,
        },
      });
      update(spec.id, {
        status: "done",
        media: r.media,
        kind: r.kind,
        composedPrompt: r.composedPrompt,
        generatedAt: r.generatedAt,
      });
    } catch (e) {
      update(spec.id, {
        status: "error",
        error: e instanceof Error ? e.message : "Generation failed",
      });
    }
  }

  async function runAll() {
    const pending = slides.filter((s) => s.status !== "loading");
    await Promise.all(pending.map(runOne));
  }

  return (
    <section className="bg-gradient-to-b from-[#1a1340] via-[#15102e] to-[#0d0a1f]">
      <div className="mx-auto max-w-[1200px] px-4 md:px-6 pt-10 pb-12">
        <header className="mb-6">
          <p className="text-[11px] tracking-[0.22em] uppercase text-[#ff5a3d]">
            — Generation studio
          </p>
          <h1 className="mt-2 text-3xl md:text-4xl font-medium tracking-[-0.025em]">
            Editorial Chromatic <span className="italic font-serif text-[#ff5a3d]">×</span>{" "}
            Warm Analog Film
          </h1>
          <p className="mt-2 text-sm text-white/55 max-w-2xl">
            Two house styles, simple flow: pick a slide → write your subject → generate.
            Drag thumbnails to reorder. Click any slide to edit it.
          </p>
        </header>

        <Walkthrough />

        {/* STEP 1 — slide strip */}
        <StepHeader n={1} title="Your slides" hint="Click to select · drag to reorder">
          <button
            onClick={addSlide}
            className="text-[11px] uppercase tracking-[0.15em] px-3 py-1.5 rounded-md border border-white/15 hover:border-[#ff5a3d] hover:text-[#ff5a3d] transition-colors"
          >
            + Add slide
          </button>
          <button
            onClick={runAll}
            className="text-[11px] uppercase tracking-[0.15em] px-3 py-1.5 rounded-md bg-[#ff5a3d] text-[#0d0a1f] font-semibold hover:bg-[#ff7a5d] transition-colors"
          >
            Generate all
          </button>
        </StepHeader>
        <SlideStrip
          slides={slides}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onReorder={reorder}
          onAdd={addSlide}
          onDuplicate={duplicateSlide}
          onRemove={removeSlide}
        />

        {/* STEP 2 — preview canvas */}
        <StepHeader n={2} title="Preview" hint={selected ? `Slide ${slides.findIndex(s => s.id === selectedId) + 1} of ${slides.length}` : ""} />
        {selected ? (
          <div className="grid lg:grid-cols-[1fr_320px] gap-5">
            <div className="min-w-0 space-y-3">
              <SlideCanvas spec={selected} />
              <SlideToolbar spec={selected} onRun={() => runOne(selected)} />
            </div>
            <aside className="space-y-3">
              <CompactStatus spec={selected} />
              {selected.composedPrompt && (
                <details className="rounded-lg border border-white/10 bg-black/30 p-3">
                  <summary className="text-[10px] uppercase tracking-[0.18em] text-[#a99fc6] cursor-pointer">
                    Composed prompt
                  </summary>
                  <pre className="mt-2 text-[11px] font-mono text-white/65 whitespace-pre-wrap leading-relaxed">
                    {selected.composedPrompt}
                  </pre>
                </details>
              )}
            </aside>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-white/10 p-12 text-center text-white/40 text-sm">
            Add a slide above to start.
          </div>
        )}

        {/* STEP 3 — edit */}
        {selected && (
          <>
            <StepHeader n={3} title="Edit this slide" hint="Style, prompt, overlay" />
            <div className="grid lg:grid-cols-2 gap-4">
              <SettingsEditor spec={selected} onUpdate={(patch) => update(selected.id, patch)} />
              <OverlayEditor
                overlay={selected.overlay}
                onChange={(patch) => patchOverlay(selected.id, patch)}
              />
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function StepHeader({
  n,
  title,
  hint,
  children,
}: {
  n: number;
  title: string;
  hint?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-3 mt-8 mb-3">
      <div className="flex items-center gap-3">
        <span className="w-7 h-7 rounded-full bg-[#ff5a3d] text-[#0d0a1f] text-xs font-bold grid place-items-center">
          {n}
        </span>
        <div>
          <h2 className="text-lg font-medium tracking-tight">{title}</h2>
          {hint && <p className="text-[11px] text-white/45">{hint}</p>}
        </div>
      </div>
      {children && <div className="flex gap-2">{children}</div>}
    </div>
  );
}

function CompactStatus({ spec }: { spec: SlideSpec }) {
  const style = MARKETING_STYLES.find((m) => m.id === spec.marketingStyle);
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2 text-xs">
      <div className="flex items-center gap-2">
        <StatusDot status={spec.status} />
        <span className="text-white/80 capitalize">{spec.status}</span>
        <span className="ml-auto text-white/40">{spec.aspect}</span>
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-[0.15em] text-white/40">Role</p>
        <p className="text-white/85">{spec.role}</p>
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-[0.15em] text-white/40">Style</p>
        <p className="text-white/85 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full" style={{ background: style?.accent }} />
          {style?.label}
        </p>
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-[0.15em] text-white/40">Subject</p>
        <p className="text-white/85 line-clamp-2">{spec.prompt || "(empty)"}</p>
      </div>
    </div>
  );
}

// Horizontal slide strip — drag, click to select, hover actions
function SlideStrip({
  slides,
  selectedId,
  onSelect,
  onReorder,
  onAdd,
  onDuplicate,
  onRemove,
}: {
  slides: SlideSpec[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onReorder: (active: string, over: string) => void;
  onAdd: () => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  function handleEnd(e: DragEndEvent) {
    if (e.over && e.active.id !== e.over.id) {
      onReorder(String(e.active.id), String(e.over.id));
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 overflow-x-auto">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleEnd}>
        <SortableContext items={slides.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <ul className="flex gap-3 min-w-min">
            {slides.map((s, i) => (
              <SlideStripCard
                key={s.id}
                index={i}
                spec={s}
                active={s.id === selectedId}
                onSelect={() => onSelect(s.id)}
                onDuplicate={() => onDuplicate(s.id)}
                onRemove={() => onRemove(s.id)}
              />
            ))}
            <li>
              <button
                onClick={onAdd}
                className="h-full min-h-[140px] w-24 rounded-lg border-2 border-dashed border-white/15 hover:border-[#ff5a3d] hover:text-[#ff5a3d] text-white/40 text-xs grid place-items-center transition-colors"
              >
                + Add
              </button>
            </li>
          </ul>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function SlideStripCard({
  index,
  spec,
  active,
  onSelect,
  onDuplicate,
  onRemove,
}: {
  index: number;
  spec: SlideSpec;
  active: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: spec.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  const accent = MARKETING_STYLES.find((m) => m.id === spec.marketingStyle)?.accent ?? "#888";

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`relative w-32 flex-shrink-0 rounded-lg overflow-hidden border transition-all ${
        active
          ? "border-[#ff5a3d] ring-2 ring-[#ff5a3d]/40"
          : "border-white/10 hover:border-white/40"
      }`}
    >
      <button
        {...attributes}
        {...listeners}
        className="absolute top-1 left-1 z-10 w-5 h-5 rounded bg-black/50 text-white/60 hover:text-white text-[10px] cursor-grab active:cursor-grabbing grid place-items-center"
        aria-label="Drag"
      >
        ⋮⋮
      </button>
      <button onClick={onSelect} className="block w-full text-left">
        <div className={`relative ${aspectClass(spec.aspect)} bg-black`}>
          {spec.media ? (
            spec.kind === "video" ? (
              <video src={spec.media} muted loop playsInline className="absolute inset-0 w-full h-full object-cover" />
            ) : (
              <img src={spec.media} alt={spec.prompt} className="absolute inset-0 w-full h-full object-cover" />
            )
          ) : (
            <div className="absolute inset-0 grid place-items-center text-white/30 text-[10px] uppercase tracking-[0.18em]">
              {spec.status === "loading" ? "…" : "empty"}
            </div>
          )}
          <span className="absolute top-1 right-1 inline-block w-2 h-2 rounded-full" style={{ background: accent, boxShadow: `0 0 4px ${accent}` }} />
        </div>
        <div className="p-1.5 bg-black/40">
          <p className="text-[9px] uppercase tracking-[0.15em] text-white/45 flex items-center gap-1">
            <span>#{index + 1}</span>
            <StatusDot status={spec.status} />
            <span className="ml-auto">{spec.aspect}</span>
          </p>
          <p className="text-[11px] text-white/85 truncate">{spec.role}</p>
        </div>
      </button>
      <div className="flex border-t border-white/10">
        <button
          onClick={onDuplicate}
          className="flex-1 text-[9px] py-1 text-white/50 hover:text-white hover:bg-white/5 transition-colors"
          aria-label="Duplicate"
        >
          ⧉ Dup
        </button>
        <button
          onClick={onRemove}
          className="flex-1 text-[9px] py-1 text-white/50 hover:text-red-300 hover:bg-red-500/10 transition-colors border-l border-white/10"
          aria-label="Remove"
        >
          ✕
        </button>
      </div>
    </li>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Composer pane (left): sortable slide list with quick controls
// ─────────────────────────────────────────────────────────────────────────────

function Composer({
  slides,
  selectedId,
  onSelect,
  onReorder,
  onAdd,
  onDuplicate,
  onRemove,
  onRunOne,
}: {
  slides: SlideSpec[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onReorder: (active: string, over: string) => void;
  onAdd: () => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
  onRunOne: (spec: SlideSpec) => void;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  function handleEnd(e: DragEndEvent) {
    if (e.over && e.active.id !== e.over.id) {
      onReorder(String(e.active.id), String(e.over.id));
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] overflow-y-auto">
      <div className="flex items-center justify-between mb-3 px-1">
        <p className="text-[10px] uppercase tracking-[0.18em] text-[#c9b8ff]">
          Slides · {slides.length}
        </p>
        <button
          onClick={onAdd}
          className="text-[10px] uppercase tracking-[0.15em] px-2 py-1 rounded border border-white/15 hover:border-[#c9b8ff] hover:text-[#c9b8ff] transition-colors"
        >
          + Add
        </button>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleEnd}>
        <SortableContext items={slides.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {slides.map((s, i) => (
              <SortableSlideRow
                key={s.id}
                index={i}
                spec={s}
                active={s.id === selectedId}
                onSelect={() => onSelect(s.id)}
                onDuplicate={() => onDuplicate(s.id)}
                onRemove={() => onRemove(s.id)}
                onRun={() => onRunOne(s)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function SortableSlideRow({
  index,
  spec,
  active,
  onSelect,
  onDuplicate,
  onRemove,
  onRun,
}: {
  index: number;
  spec: SlideSpec;
  active: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onRun: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: spec.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const accent = MARKETING_STYLES.find((m) => m.id === spec.marketingStyle)?.accent ?? "#888";

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`rounded-lg border transition-colors ${
        active ? "border-[#c9b8ff] bg-[#c9b8ff]/5" : "border-white/10 bg-black/20 hover:border-white/25"
      }`}
    >
      <div className="flex items-stretch">
        <button
          {...attributes}
          {...listeners}
          className="px-2 text-white/30 hover:text-white/70 cursor-grab active:cursor-grabbing text-sm"
          aria-label="Drag"
        >
          ⋮⋮
        </button>
        <button onClick={onSelect} className="flex-1 text-left py-2.5 pr-2 min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.15em] text-white/40">
            <span>#{index + 1}</span>
            <span
              className="inline-block w-1.5 h-1.5 rounded-full"
              style={{ background: accent }}
            />
            <span className="truncate">{spec.role}</span>
            <span className="ml-auto">{spec.aspect}</span>
          </div>
          <p className="mt-0.5 text-sm text-white/90 truncate">{spec.prompt || "(no subject)"}</p>
          <div className="mt-1 flex items-center gap-2 text-[10px] text-white/40">
            <StatusDot status={spec.status} />
            <span className="truncate">
              {MARKETING_STYLES.find((m) => m.id === spec.marketingStyle)?.label}
            </span>
          </div>
        </button>
      </div>
      <div className="flex gap-1 px-2 pb-2">
        <button
          onClick={onRun}
          disabled={spec.status === "loading"}
          className="flex-1 text-[10px] py-1 rounded border border-white/10 hover:border-[#c9b8ff] hover:text-[#c9b8ff] disabled:opacity-40 transition-colors"
        >
          {spec.status === "loading" ? "…" : spec.media ? "Regen" : "Gen"}
        </button>
        <button
          onClick={onDuplicate}
          className="px-2 text-[10px] py-1 rounded border border-white/10 hover:border-white/40 transition-colors"
          aria-label="Duplicate"
        >
          ⧉
        </button>
        <button
          onClick={onRemove}
          className="px-2 text-[10px] py-1 rounded border border-white/10 hover:border-red-400/50 hover:text-red-300 transition-colors"
          aria-label="Remove"
        >
          ✕
        </button>
      </div>
    </li>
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
          tip="What the image is OF. A short description — 'mobile editing club kickoff', 'cohort welcome banner'. Gets combined with the style + role automatically."
        >
          <textarea
            value={spec.prompt}
            onChange={(e) => onUpdate({ prompt: e.target.value })}
            rows={2}
            placeholder="e.g. mobile editing club kickoff"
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
// History pane (right): all generated slides as a strip
// ─────────────────────────────────────────────────────────────────────────────

function HistoryPane({
  slides,
  onSelect,
}: {
  slides: SlideSpec[];
  onSelect: (id: string) => void;
}) {
  const done = useMemo(() => slides.filter((s) => s.media), [slides]);
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] overflow-y-auto">
      <p className="text-[10px] uppercase tracking-[0.18em] text-[#c9b8ff] mb-3 px-1">
        Generated · {done.length}
      </p>
      {done.length === 0 ? (
        <p className="text-xs text-white/40 px-1">No generations yet. Run a slide.</p>
      ) : (
        <ul className="space-y-2">
          {done.map((s) => (
            <li key={s.id}>
              <button
                onClick={() => onSelect(s.id)}
                className="w-full text-left rounded-lg overflow-hidden border border-white/10 hover:border-[#c9b8ff] transition-colors"
              >
                <div className={`relative ${aspectClass(s.aspect)} bg-black`}>
                  {s.kind === "video" ? (
                    <video src={s.media} muted loop playsInline className="absolute inset-0 w-full h-full object-cover" />
                  ) : (
                    <img src={s.media} alt={s.prompt} className="absolute inset-0 w-full h-full object-cover" />
                  )}
                </div>
                <div className="p-2">
                  <p className="text-[10px] uppercase tracking-[0.15em] text-white/40">
                    {s.role} · {s.aspect}
                  </p>
                  <p className="text-xs text-white/80 truncate">{s.prompt}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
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

function PillRow<T extends { id: string; name: string; hint?: string }>({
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
          {it.name}
          {it.hint ? <span className="opacity-50 ml-1.5">{it.hint}</span> : null}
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
  return (
    <section id={b.id} className="scroll-mt-12">
      <div className="mb-8 border-b border-white/10 pb-5">
        <p className="text-[11px] tracking-[0.22em] uppercase text-[#a99fc6]">
          — Batch · {b.assets.length} slides
        </p>
        <h3 className="mt-2 text-3xl font-medium tracking-[-0.02em]">{b.name}</h3>
        <p className="mt-2 text-white/60 max-w-xl text-sm">{b.tagline}</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {b.assets.map((a) => (
          <AssetThumb key={a.id} a={a as Asset} />
        ))}
      </div>
    </section>
  );
}

function AssetThumb({ a }: { a: Asset }) {
  return (
    <a
      href={a.image}
      download
      className="block rounded-lg overflow-hidden ring-1 ring-white/5 hover:ring-[#c9b8ff]/40 transition"
    >
      <img src={a.image} alt={a.title} loading="lazy" className="w-full h-auto block" />
    </a>
  );
}

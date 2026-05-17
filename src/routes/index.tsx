import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import data from "@/data/assets.json";
import { generateWorkflowAssets } from "@/lib/generate.functions";
import { MARKETING_STYLES, STYLE_NICHES, type MarketingStyleId } from "@/lib/marketing-styles";

export const Route = createFileRoute("/")({
  component: Gallery,
  head: () => ({
    meta: [
      { title: "The AI Internship — Generation Lab" },
      { name: "description", content: "Every marketing image, every prompt, every setting. 4 style batches, 25 generations." },
    ],
  }),
});

type Batch = (typeof data.batches)[number];
type Asset = Batch["assets"][number];

function Gallery() {
  const total = data.batches.reduce((n, b) => n + b.assets.length, 0);
  return (
    <div className="min-h-screen bg-[#0d0a1f] text-[#f1eef8]">
      <WorkflowGenerator />

      {/* hero */}
      <header className="border-b border-white/5">
        <div className="mx-auto max-w-6xl px-6 pt-24 pb-16">
          <p className="text-[11px] tracking-[0.22em] uppercase text-[#a99fc6]">
            — Generation lab · {total} images · {data.batches.length} style batches
          </p>
          <h1 className="mt-4 text-5xl md:text-7xl font-medium tracking-[-0.025em] leading-[0.98]">
            Every image,{" "}
            <span className="italic font-serif text-[#c9b8ff]">every prompt</span>,
            <br />every setting.
          </h1>
          <p className="mt-6 max-w-2xl text-base text-white/60 leading-relaxed">
            A working archive of marketing assets generated for theaiinternship.com.
            Each batch is a different visual language — same brand, different camera.
            Click any prompt to copy. Click any image to download.
          </p>
          <nav className="mt-10 flex flex-wrap gap-2 text-xs">
            {data.batches.map((b) => (
              <a
                key={b.id}
                href={`#${b.id}`}
                className="px-3 py-1.5 rounded-full border border-white/10 hover:border-[#c9b8ff] hover:text-[#c9b8ff] transition-colors uppercase tracking-[0.15em]"
              >
                {b.name} · {b.assets.length}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-20 space-y-32">
        {data.batches.map((b) => (
          <BatchSection key={b.id} b={b as Batch} />
        ))}
      </main>

      <footer className="border-t border-white/5">
        <div className="mx-auto max-w-6xl px-6 py-12 text-xs text-white/40 leading-relaxed">
          Composed with a custom Pillow + Inter Tight / Instrument Serif type system.
          Backgrounds generated via Lovable AI Gateway + fal.ai. Brand:
          theaiinternship.com.
        </div>
      </footer>
    </div>
  );
}

function BatchSection({ b }: { b: Batch }) {
  return (
    <section id={b.id} className="scroll-mt-12">
      <div className="mb-10 flex items-end justify-between gap-6 border-b border-white/10 pb-6">
        <div>
          <p className="text-[11px] tracking-[0.22em] uppercase text-[#a99fc6]">
            — Batch · {b.assets.length} slides
          </p>
          <h2 className="mt-2 text-4xl md:text-5xl font-medium tracking-[-0.02em]">
            {b.name}
          </h2>
          <p className="mt-2 text-white/60 max-w-xl">{b.tagline}</p>
        </div>
        <div className="hidden md:block text-right text-xs text-white/40 max-w-xs">
          <p className="uppercase tracking-[0.15em] text-white/30">Model</p>
          <p className="mt-1 font-mono text-[11px]">{b.model}</p>
        </div>
      </div>

      {"style_clause" in b && b.style_clause ? (
        <details className="mb-12 rounded-lg bg-white/[0.03] border border-white/5 p-4">
          <summary className="text-xs uppercase tracking-[0.15em] text-[#a99fc6] cursor-pointer">
            Style clause (prefixed to every prompt in this batch)
          </summary>
          <p className="mt-3 text-sm text-white/70 leading-relaxed font-mono">
            {b.style_clause}
          </p>
        </details>
      ) : null}

      <div className="grid gap-12">
        {b.assets.map((a) => (
          <AssetCard key={a.id} a={a as Asset} />
        ))}
      </div>
    </section>
  );
}

function AssetCard({ a }: { a: Asset }) {
  return (
    <article className="grid md:grid-cols-[1.05fr_1fr] gap-8 items-start">
      <a
        href={a.image}
        download
        className="group relative bg-black rounded-xl overflow-hidden ring-1 ring-white/5 hover:ring-[#c9b8ff]/40 transition"
      >
        <img
          src={a.image}
          alt={a.title}
          width={a.width}
          height={a.height}
          loading="lazy"
          className="w-full h-auto block"
        />
        <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded bg-black/70 backdrop-blur text-[10px] uppercase tracking-[0.15em] opacity-0 group-hover:opacity-100 transition">
          ↓ Download PNG
        </span>
      </a>

      <div className="space-y-6">
        <div>
          <p className="text-[10px] tracking-[0.18em] uppercase text-[#a99fc6] font-mono">
            {a.id}
          </p>
          <h3 className="mt-1.5 text-2xl font-medium tracking-tight">{a.title}</h3>
        </div>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm border-y border-white/10 py-5">
          <Meta label="Format" value={a.format} />
          <Meta label="Composer" value={a.composer} />
          <Meta label="Width" value={`${a.width}px`} />
          <Meta label="Height" value={`${a.height}px`} />
        </dl>

        {a.prompt ? (
          <CopyBlock label="Prompt" value={a.prompt} />
        ) : (
          <p className="text-xs text-white/40 italic">
            No prompt — composed entirely from real client logos + brand type.
          </p>
        )}

        <div className="space-y-2 text-sm">
          <p className="text-[10px] uppercase tracking-[0.18em] text-[#a99fc6]">
            Composed copy
          </p>
          <div className="rounded-lg bg-white/[0.03] border border-white/5 p-4 space-y-2 text-white/80">
            <p className="text-[11px] uppercase tracking-[0.15em] text-white/40">
              {a.copy.eyebrow}
            </p>
            <p className="text-base font-medium leading-tight">{a.copy.headline}</p>
            <p className="text-xs text-white/50">{a.copy.sub}</p>
          </div>
        </div>
      </div>
    </article>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-[0.18em] text-white/40">{label}</dt>
      <dd className="mt-1 font-mono text-xs text-white/85">{value}</dd>
    </div>
  );
}

function CopyBlock({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[10px] uppercase tracking-[0.18em] text-[#a99fc6]">
          {label}
        </p>
        <button
          onClick={copy}
          className="text-[10px] uppercase tracking-[0.15em] px-2.5 py-1 rounded border border-white/15 hover:border-[#c9b8ff] hover:text-[#c9b8ff] transition"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="text-xs leading-relaxed font-mono text-white/70 bg-white/[0.03] border border-white/5 rounded-lg p-4 whitespace-pre-wrap break-words max-h-64 overflow-y-auto">
        {value}
      </pre>
    </div>
  );
}

type GenResult = Awaited<ReturnType<typeof generateWorkflowAssets>>;

const SUGGESTIONS = [
  "mobile editing club",
  "weekend prompt jam",
  "cohort kickoff",
  "career switcher track",
  "AI portfolio review",
];

const STYLE_OPTIONS = [
  { id: "editorial", name: "Editorial", hint: "Cinematic, magazine" },
  { id: "brutalist", name: "Brutalist", hint: "B&W, hard shadows" },
  { id: "vapor", name: "Vapor chrome", hint: "Y2K iridescent" },
  { id: "analog", name: "Warm analog", hint: "Kodak Portra 400" },
  { id: "neon", name: "Neon noir", hint: "Wet streets, magenta" },
  { id: "studio", name: "Studio", hint: "Seamless backdrop" },
] as const;

const ASPECT_OPTIONS = ["4:5", "1:1", "16:9", "9:16", "3:4"] as const;

const PROVIDER_OPTIONS = [
  { id: "fal-seedream", name: "fal · Seedream", hint: "Matches gallery" },
  { id: "lovable-gemini", name: "Lovable · Gemini", hint: "Nano Banana" },
] as const;

const MODELS_BY_PROVIDER = {
  "fal-seedream": [
    { id: "fal-ai/bytedance/seedream/v4/text-to-image", name: "Seedream v4", hint: "Default" },
    { id: "fal-ai/flux-pro/v1.1-ultra", name: "Flux Pro 1.1 Ultra", hint: "Photoreal" },
  ],
  "lovable-gemini": [
    { id: "google/gemini-3.1-flash-image-preview", name: "Nano Banana 2", hint: "Fast" },
    { id: "google/gemini-3-pro-image-preview", name: "Gemini 3 Pro", hint: "Higher fidelity" },
    { id: "google/gemini-2.5-flash-image", name: "Nano Banana", hint: "Classic" },
  ],
} as const;

const MEDIA_OPTIONS = [
  { id: "image", name: "Image", hint: "1-4 stills" },
  { id: "video", name: "Video", hint: "1 clip · fal Kling · ~30s" },
] as const;

type Settings = {
  stylePreset: (typeof STYLE_OPTIONS)[number]["id"];
  aspectRatio: (typeof ASPECT_OPTIONS)[number];
  provider: (typeof PROVIDER_OPTIONS)[number]["id"];
  model: string;
  slotCount: number;
  mediaType: (typeof MEDIA_OPTIONS)[number]["id"];
  marketingStyle: MarketingStyleId;
};


function WorkflowGenerator() {
  const generate = useServerFn(generateWorkflowAssets);
  const [workflow, setWorkflow] = useState("mobile editing club");
  const [settings, setSettings] = useState<Settings>({
    stylePreset: "editorial",
    aspectRatio: "4:5",
    provider: "fal-seedream",
    model: "fal-ai/bytedance/seedream/v4/text-to-image",
    slotCount: 3,
    mediaType: "image",
    marketingStyle: "mobile-editing-club",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<GenResult[]>([]);

  async function run(value: string) {
    if (!value.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const r = await generate({ data: { workflow: value.trim(), ...settings } });
      setHistory((h) => [r, ...h]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setLoading(false);
    }
  }

  function deleteRun(id: string) {
    setHistory((h) => h.filter((r) => r.id !== id));
  }

  function deleteSlide(runId: string, label: string) {
    setHistory((h) =>
      h
        .map((r) =>
          r.id === runId ? { ...r, slides: r.slides.filter((s) => s.label !== label) } : r,
        )
        .filter((r) => r.slides.length > 0),
    );
  }

  return (
    <section className="bg-gradient-to-b from-[#1a1340] via-[#15102e] to-[#0d0a1f] border-b border-white/5">
      <div className="mx-auto max-w-6xl px-6 pt-16 pb-20">
        <div className="mb-8">
          <p className="text-[11px] tracking-[0.22em] uppercase text-[#c9b8ff]">
            — Marketing asset generator
          </p>
          <h1 className="mt-3 text-4xl md:text-5xl font-medium tracking-[-0.025em] leading-[1.05]">
            Spin up a full workflow of assets.
          </h1>
          <p className="mt-2 text-white/55 max-w-2xl text-sm">
            Workflow name + style + aspect + model. Every generation keeps its full
            prompt, settings, and outputs below — delete anything you don't want.
          </p>
        </div>

        {/* Form */}
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5 space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(workflow);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              value={workflow}
              onChange={(e) => setWorkflow(e.target.value)}
              placeholder="Workflow name — e.g. mobile editing club"
              className="flex-1 bg-black/30 border border-white/10 rounded-lg px-4 py-3 text-[#f1eef8] placeholder:text-white/30 focus:outline-none focus:border-[#c9b8ff] transition-colors"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !workflow.trim()}
              className="px-6 py-3 rounded-lg bg-[#c9b8ff] text-[#0d0a1f] font-medium tracking-tight hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? `Generating ${settings.slotCount}…` : "Generate workflow"}
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setWorkflow(s)}
                disabled={loading}
                className="text-[11px] px-2.5 py-1 rounded-full border border-white/10 text-white/60 hover:border-[#c9b8ff] hover:text-[#c9b8ff] transition-colors disabled:opacity-40"
              >
                {s}
              </button>
            ))}
          </div>

          <Field label="Marketing style">
            <div className="space-y-2">
              {STYLE_NICHES.map((niche) => {
                const items = MARKETING_STYLES.filter((s) => s.niche === niche);
                return (
                  <div key={niche} className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[9px] uppercase tracking-[0.18em] text-white/35 mr-1 w-14">
                      {niche}
                    </span>
                    {items.map((s) => (
                      <Pill
                        key={s.id}
                        active={settings.marketingStyle === s.id}
                        onClick={() => setSettings((st) => ({ ...st, marketingStyle: s.id }))}
                        disabled={loading}
                      >
                        <span
                          className="inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle"
                          style={{ background: s.accent }}
                        />
                        {s.label}
                        <span className="opacity-50 ml-1.5">{s.hint}</span>
                      </Pill>
                    ))}
                  </div>
                );
              })}
              {settings.marketingStyle !== "none" && (
                <p className="text-[11px] text-white/45 leading-relaxed pt-1">
                  Caption font hint:{" "}
                  <span className="font-mono text-white/70">
                    {MARKETING_STYLES.find((s) => s.id === settings.marketingStyle)?.captionFont}
                  </span>{" "}
                  · merges with slot composition.
                </p>
              )}
            </div>
          </Field>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            <Field label="Style preset">
              <div className="flex flex-wrap gap-1.5">
                {STYLE_OPTIONS.map((o) => (
                  <Pill
                    key={o.id}
                    active={settings.stylePreset === o.id}
                    onClick={() => setSettings((s) => ({ ...s, stylePreset: o.id }))}
                    disabled={loading}
                  >
                    {o.name}
                    <span className="opacity-50 ml-1.5">{o.hint}</span>
                  </Pill>
                ))}
              </div>
            </Field>

            <Field label="Aspect ratio">
              <div className="flex flex-wrap gap-1.5">
                {ASPECT_OPTIONS.map((a) => (
                  <Pill
                    key={a}
                    active={settings.aspectRatio === a}
                    onClick={() => setSettings((s) => ({ ...s, aspectRatio: a }))}
                    disabled={loading}
                  >
                    {a}
                  </Pill>
                ))}
              </div>
            </Field>

            <Field label="Provider">
              <div className="flex flex-wrap gap-1.5">
                {PROVIDER_OPTIONS.map((p) => (
                  <Pill
                    key={p.id}
                    active={settings.provider === p.id}
                    onClick={() =>
                      setSettings((s) => ({
                        ...s,
                        provider: p.id,
                        model: MODELS_BY_PROVIDER[p.id][0].id,
                      }))
                    }
                    disabled={loading}
                  >
                    {p.name}
                    <span className="opacity-50 ml-1.5">{p.hint}</span>
                  </Pill>
                ))}
              </div>
            </Field>

            <Field label="Model">
              <div className="flex flex-wrap gap-1.5">
                {MODELS_BY_PROVIDER[settings.provider].map((m) => (
                  <Pill
                    key={m.id}
                    active={settings.model === m.id}
                    onClick={() => setSettings((s) => ({ ...s, model: m.id }))}
                    disabled={loading}
                  >
                    {m.name}
                    <span className="opacity-50 ml-1.5">{m.hint}</span>
                  </Pill>
                ))}
              </div>
            </Field>

            <Field label="Media">
              <div className="flex flex-wrap gap-1.5">
                {MEDIA_OPTIONS.map((m) => (
                  <Pill
                    key={m.id}
                    active={settings.mediaType === m.id}
                    onClick={() => setSettings((s) => ({ ...s, mediaType: m.id }))}
                    disabled={loading}
                  >
                    {m.name}
                    <span className="opacity-50 ml-1.5">{m.hint}</span>
                  </Pill>
                ))}
              </div>
            </Field>

            {settings.mediaType === "image" && (
              <Field label={`Slots (${settings.slotCount})`}>
                <div className="flex flex-wrap gap-1.5">
                  {[1, 2, 3, 4].map((n) => (
                    <Pill
                      key={n}
                      active={settings.slotCount === n}
                      onClick={() => setSettings((s) => ({ ...s, slotCount: n }))}
                      disabled={loading}
                    >
                      {n}
                    </Pill>
                  ))}
                </div>
              </Field>
            )}
          </div>
        </div>


        {error && (
          <div className="mt-6 rounded-lg border border-red-400/30 bg-red-400/5 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {loading && (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
            {Array.from({ length: settings.slotCount }).map((_, i) => (
              <div
                key={i}
                className="aspect-[4/5] rounded-lg bg-white/5 border border-white/10 animate-pulse"
              />
            ))}
          </div>
        )}

        {/* History */}
        {history.length > 0 && (
          <div className="mt-10 space-y-12">
            <div className="flex items-center justify-between">
              <p className="text-[11px] tracking-[0.22em] uppercase text-[#a99fc6]">
                — Your workflow runs · {history.length}
              </p>
              <button
                onClick={() => setHistory([])}
                className="text-[11px] uppercase tracking-[0.15em] text-white/40 hover:text-red-300 transition-colors"
              >
                Clear all
              </button>
            </div>
            {history.map((r) => (
              <RunCard
                key={r.id}
                run={r}
                onDeleteRun={() => deleteRun(r.id)}
                onDeleteSlide={(label) => deleteSlide(r.id, label)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] tracking-[0.2em] uppercase text-white/40 mb-2">{label}</p>
      {children}
    </div>
  );
}

function Pill({
  active,
  onClick,
  disabled,
  children,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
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

function RunCard({
  run,
  onDeleteRun,
  onDeleteSlide,
}: {
  run: GenResult;
  onDeleteRun: () => void;
  onDeleteSlide: (label: string) => void;
}) {
  const modelShort = run.model.split("/").pop();
  return (
    <article className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
      <header className="flex items-start justify-between gap-4 p-5 border-b border-white/5 flex-wrap">
        <div>
          <h3 className="text-2xl font-medium tracking-[-0.02em]">
            {run.workflow}
          </h3>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] uppercase tracking-[0.15em]">
            <Tag>{run.stylePreset}</Tag>
            <Tag>{run.aspectRatio}</Tag>
            <Tag>{run.provider}</Tag>
            <Tag>{modelShort}</Tag>
            <Tag>{run.mediaType}</Tag>
            <Tag>{run.slides.length} slot{run.slides.length === 1 ? "" : "s"}</Tag>
            <Tag>{new Date(run.createdAt).toLocaleTimeString()}</Tag>
          </div>
        </div>
        <button
          onClick={onDeleteRun}
          className="text-[11px] uppercase tracking-[0.15em] text-white/40 hover:text-red-300 transition-colors"
        >
          Delete run
        </button>
      </header>

      <div className="p-5 border-b border-white/5">
        <p className="text-[10px] tracking-[0.2em] uppercase text-white/40 mb-2">
          Style clause
        </p>
        <p className="text-xs text-white/65 leading-relaxed italic">"{run.styleClause}"</p>
      </div>

      <div className={`grid grid-cols-1 gap-4 p-5 ${run.slides.length > 1 ? "md:grid-cols-3" : ""}`}>
        {run.slides.map((s) => (
          <figure
            key={s.label}
            className="rounded-lg overflow-hidden border border-white/10 bg-black/30 flex flex-col"
          >
            {s.kind === "video" ? (
              <video
                src={s.media}
                controls
                autoPlay
                muted
                loop
                playsInline
                className="w-full aspect-video object-cover bg-black"
              />
            ) : (
              <img
                src={s.media}
                alt={`${s.label} for ${run.workflow}`}
                className="w-full aspect-[4/5] object-cover"
              />
            )}
            <figcaption className="p-4 space-y-3 flex-1 flex flex-col">
              <div className="flex items-center justify-between">
                <span className="text-[10px] tracking-[0.2em] uppercase text-[#c9b8ff]">
                  {s.label}
                </span>
                <div className="flex items-center gap-3">
                  <a
                    href={s.media}
                    target="_blank"
                    rel="noreferrer"
                    download={`${run.workflow.replace(/\s+/g, "-")}-${s.label.toLowerCase().replace(/\s+/g, "-")}.${s.kind === "video" ? "mp4" : "png"}`}
                    className="text-[10px] uppercase tracking-[0.15em] text-white/50 hover:text-[#c9b8ff]"
                  >
                    Download
                  </a>
                  <button
                    onClick={() => onDeleteSlide(s.label)}
                    className="text-[10px] uppercase tracking-[0.15em] text-white/40 hover:text-red-300"
                  >
                    Delete
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-white/55 leading-relaxed flex-1">
                {s.prompt}
              </p>
              <button
                onClick={() => navigator.clipboard.writeText(s.prompt)}
                className="text-[10px] uppercase tracking-[0.15em] text-white/40 hover:text-[#c9b8ff] text-left"
              >
                Copy prompt
              </button>
            </figcaption>
          </figure>
        ))}
      </div>
    </article>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="px-2 py-0.5 rounded-full border border-white/10 text-white/60">
      {children}
    </span>
  );
}

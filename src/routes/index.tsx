import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import data from "@/data/assets.json";
import { generateWorkflowAssets } from "@/lib/generate.functions";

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

      <WorkflowGenerator />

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

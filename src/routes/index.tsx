import { createFileRoute } from "@tanstack/react-router";
import data from "@/data/assets.json";

export const Route = createFileRoute("/")({
  component: Gallery,
  head: () => ({
    meta: [
      { title: "The AI Internship — Marketing Asset Gallery" },
      { name: "description", content: "10 generated marketing assets with full prompts, models, and copy provenance." },
    ],
  }),
});

type Asset = (typeof data.assets)[number];

function Gallery() {
  return (
    <div className="min-h-screen bg-[#f7f5fb] text-[#1D134D]">
      <header className="mx-auto max-w-6xl px-6 pt-20 pb-12">
        <p className="text-xs tracking-[0.2em] uppercase text-[#a99fc6]">— Generated assets</p>
        <h1 className="mt-3 text-5xl md:text-6xl font-medium tracking-tight leading-[1.02]">
          The AI Internship <span className="italic font-serif text-[#a99fc6]">marketing kit</span>
        </h1>
        <p className="mt-5 max-w-2xl text-base text-[#3c326e]/80 leading-relaxed">
          10 assets — backgrounds generated with <code className="px-1.5 py-0.5 rounded bg-white/70">{data.assets[0].model}</code> via {data.provider},
          composed with a custom Pillow + Inter Tight / Instrument Serif type system. Every prompt, model,
          dimension and copy block used to produce each image is shown below.
        </p>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-32 space-y-16">
        {data.assets.map((a) => (
          <AssetCard key={a.id} a={a as Asset} />
        ))}
      </main>

      <footer className="border-t border-[#e6e2f0] bg-white">
        <div className="mx-auto max-w-6xl px-6 py-10 text-sm text-[#3c326e]/70">
          <p className="font-medium text-[#1D134D]">Base prompt suffix applied to all images</p>
          <p className="mt-2 leading-relaxed">{data.base_prompt_suffix}</p>
        </div>
      </footer>
    </div>
  );
}

function AssetCard({ a }: { a: Asset }) {
  return (
    <article className="grid md:grid-cols-[1.1fr_1fr] gap-8 items-start">
      <div className="bg-white rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(29,19,77,0.06),0_24px_48px_-24px_rgba(29,19,77,0.18)] ring-1 ring-[#ece8f5]">
        <img src={a.image} alt={a.title} className="w-full h-auto block" loading="lazy" />
      </div>
      <div className="space-y-5">
        <div>
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#a99fc6]">— {a.id.replace("_", " · ")}</p>
          <h2 className="mt-1 text-2xl font-medium tracking-tight">{a.title}</h2>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <Meta label="Format" value={a.format} />
          <Meta label="Composer" value={a.composer} />
          <Meta label="Model" value={a.model} />
          <Meta label="Provider" value={data.provider} />
        </dl>

        <section className="bg-white rounded-xl p-4 ring-1 ring-[#ece8f5]">
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#a99fc6] mb-2">Copy</p>
          <p className="text-xs uppercase tracking-wider text-[#3c326e]/70">{a.copy.eyebrow}</p>
          <p className="mt-1.5 text-lg leading-snug font-medium text-[#1D134D]">{a.copy.headline}</p>
          <p className="mt-2 text-sm text-[#3c326e]/80">{a.copy.sub}</p>
        </section>

        {a.prompt && (
          <section className="bg-[#1D134D] text-[#e6e2f0] rounded-xl p-4">
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#a99fc6] mb-2">Prompt</p>
            <p className="text-[13px] leading-relaxed font-mono whitespace-pre-wrap">{a.prompt}</p>
          </section>
        )}
      </div>
    </article>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] tracking-[0.18em] uppercase text-[#a99fc6]">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-[#1D134D]">{value}</dd>
    </div>
  );
}

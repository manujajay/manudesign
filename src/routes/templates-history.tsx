// /templates-history — visual provenance browser. Groups every archive asset
// by composer template so you can see at a glance which settings shipped for
// each version and copy a ready-to-POST body to reproduce it.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import assets from "@/data/assets.json";
import {
  COMPOSE_TEMPLATES,
  COMPOSE_TEMPLATE_DESCRIPTIONS,
  type ComposeTemplate,
} from "@/lib/composers";

export const Route = createFileRoute("/templates-history")({
  component: TemplateHistoryPage,
  head: () => ({
    meta: [
      { title: "Template history · the/ AI Internship" },
      {
        name: "description",
        content:
          "Versioning view: every archive asset grouped by composer template, with the exact prompt, copy and replicate body for each version.",
      },
    ],
  }),
});

type Version = {
  archiveId: string;
  title: string;
  batch: string;
  batchName: string;
  format: string;
  composer: ComposeTemplate;
  provider: string;
  model: string;
  prompt: string | null;
  copy: any;
  image: string;
};

function flatten(): Version[] {
  const out: Version[] = [];
  for (const batch of (assets as any).batches) {
    for (const a of batch.assets) {
      out.push({
        archiveId: a.id,
        title: a.title,
        batch: batch.id,
        batchName: batch.name,
        format: a.format,
        composer: a.composer,
        provider: batch.provider,
        model: batch.model,
        prompt: a.prompt,
        copy: a.copy,
        image: a.image,
      });
    }
  }
  return out;
}

function TemplateHistoryPage() {
  const all = useMemo(flatten, []);
  const [active, setActive] = useState<ComposeTemplate | "all">("all");

  const groups = COMPOSE_TEMPLATES.map((t) => ({
    template: t,
    versions: all.filter((v) => v.composer === t),
  })).filter((g) => active === "all" || g.template === active);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/40">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
              — Template history
            </p>
            <h1 className="mt-1 text-xl font-semibold">Composer versions &amp; provenance</h1>
          </div>
          <div className="flex gap-3 text-xs">
            <Link to="/docs" className="text-muted-foreground hover:text-foreground">
              Docs
            </Link>
            <a
              href="/api/public/templates/history"
              className="text-muted-foreground hover:text-foreground"
            >
              JSON
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <p className="max-w-3xl text-sm text-muted-foreground">
          Every archive asset, grouped by the composer template it shipped with. Each card
          shows the exact prompt, copy and model used — copy the JSON to POST to{" "}
          <code className="rounded bg-muted px-1 py-0.5">/api/public/generate</code> and
          reproduce that version 1:1.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          <button
            onClick={() => setActive("all")}
            className={`rounded-full border px-3 py-1 text-xs ${
              active === "all"
                ? "border-foreground bg-foreground text-background"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            All ({all.length})
          </button>
          {COMPOSE_TEMPLATES.map((t) => {
            const count = all.filter((v) => v.composer === t).length;
            return (
              <button
                key={t}
                onClick={() => setActive(t)}
                className={`rounded-full border px-3 py-1 text-xs font-mono ${
                  active === t
                    ? "border-foreground bg-foreground text-background"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {t} ({count})
              </button>
            );
          })}
        </div>

        <div className="mt-10 space-y-12">
          {groups.map((g) => (
            <section key={g.template}>
              <div className="mb-4 flex items-baseline justify-between gap-4">
                <div>
                  <h2 className="font-mono text-base font-semibold">{g.template}</h2>
                  <p className="text-xs text-muted-foreground">
                    {COMPOSE_TEMPLATE_DESCRIPTIONS[g.template]}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {g.versions.length} version{g.versions.length === 1 ? "" : "s"}
                </span>
              </div>

              {g.versions.length === 0 ? (
                <p className="rounded border border-dashed border-border/60 p-4 text-xs text-muted-foreground">
                  No archive versions recorded yet. POST to{" "}
                  <code>/api/public/generate</code> with{" "}
                  <code>compose.template: "{g.template}"</code> to create the first one.
                </p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {g.versions.map((v) => (
                    <article
                      key={v.archiveId}
                      className="rounded-lg border border-border/60 bg-card p-4 text-sm"
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="font-medium">{v.title}</h3>
                        <code className="text-[10px] text-muted-foreground">
                          {v.archiveId}
                        </code>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <dt>Batch</dt>
                        <dd className="text-foreground">{v.batchName}</dd>
                        <dt>Format</dt>
                        <dd className="text-foreground">{v.format}</dd>
                        <dt>Provider</dt>
                        <dd className="text-foreground">{v.provider}</dd>
                        <dt>Model</dt>
                        <dd className="font-mono text-[11px] text-foreground">{v.model}</dd>
                      </dl>

                      {v.copy && (
                        <div className="mt-3 space-y-1 text-xs">
                          {v.copy.eyebrow && (
                            <p className="uppercase tracking-wider text-muted-foreground">
                              {v.copy.eyebrow}
                            </p>
                          )}
                          <p className="font-medium">{v.copy.headline}</p>
                          {v.copy.sub && (
                            <p className="text-muted-foreground">{v.copy.sub}</p>
                          )}
                        </div>
                      )}

                      {v.prompt && (
                        <details className="mt-3 text-xs">
                          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                            Prompt
                          </summary>
                          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded bg-muted p-2 text-[11px] text-foreground">
                            {v.prompt}
                          </pre>
                        </details>
                      )}

                      <div className="mt-3 flex items-center gap-3 text-xs">
                        <a
                          className="text-muted-foreground underline hover:text-foreground"
                          href={`/api/public/templates/history?id=${v.archiveId}`}
                        >
                          Replicate body →
                        </a>
                        <a
                          className="text-muted-foreground underline hover:text-foreground"
                          href={`/api/public/archive?id=${v.archiveId}`}
                        >
                          Archive entry →
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}

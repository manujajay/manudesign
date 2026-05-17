import { createFileRoute, Link } from "@tanstack/react-router";
import { ASPECTS, MARKETING_STYLE_IDS, STYLE_PRESETS } from "@/lib/generate.core";

export const Route = createFileRoute("/docs")({
  component: DocsPage,
  head: () => ({
    meta: [
      { title: "API Docs — Manu Design" },
      { name: "description", content: "REST API reference for Manu Design generation." },
    ],
  }),
});

const BASE = "https://taicreative.lovable.app";

function DocsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-6 py-6">
        <Link to="/" className="font-semibold tracking-tight">
          Manu Design
        </Link>
        <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← Home
        </Link>
      </header>

      <main className="mx-auto max-w-3xl space-y-12 px-6 py-12">
        <section>
          <h1 className="text-4xl font-semibold tracking-tight">API Documentation</h1>
          <p className="mt-3 text-muted-foreground">
            Public REST endpoints for generating brand assets. Designed for agent callers
            (e.g. Mavey). Schemas update automatically with the codebase.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Authentication</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            All <code>/api/public/*</code> endpoints require a bearer token.
          </p>
          <Pre>{`Authorization: Bearer $MAVEY_API_KEY
Content-Type: application/json`}</Pre>
        </section>

        <Endpoint
          method="POST"
          path="/api/public/generate"
          summary="Generate a single image or video."
          body={{
            prompt: "string (1–500) — the visual concept",
            role: "string (default: 'Hero')",
            roleDescription: "string (default: 'Primary marketing asset')",
            stylePreset: `enum: ${STYLE_PRESETS.join(" | ")}`,
            marketingStyle: `enum: ${MARKETING_STYLE_IDS.join(" | ")}`,
            aspect: `enum: ${ASPECTS.join(" | ")}`,
            provider: "enum: fal-seedream | lovable-gemini (default)",
            model: "string (default: google/gemini-2.5-flash-image)",
            mediaType: "enum: image (default) | video",
          }}
          response={{
            ok: "true",
            media: "string — URL to generated asset",
            kind: "'image' | 'video'",
            composedPrompt: "string — base prompt before motion hints",
            finalPrompt: "string — exact prompt sent to the model",
            aspect: "string — actual aspect used (may differ if marketingStyle overrides)",
            settings: "object — { input, resolved: {styleClause, marketingClause, negativePrompt, motionHint, aspect, aspectOverridden}, provider, model }",
            timing: "object — { startedAt, finishedAt, totalMs, providerMs }",
            logs: "array — [{ t: ms-since-start, level: 'info'|'warn'|'error', msg }]",
            generatedAt: "number — unix ms",
          }}
          curl={`curl -X POST ${BASE}/api/public/generate \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "prompt": "Founder portrait against soft window light, holding notebook",
    "stylePreset": "editorial",
    "marketingStyle": "bartlett-editorial",
    "aspect": "4:5",
    "mediaType": "image"
  }'`}
        />

        <Endpoint
          method="POST"
          path="/api/public/variants"
          summary="Expand a seed prompt into N distinct creative variants."
          body={{
            prompt: "string (2–500) — seed concept",
            count: "number (1–6, default: 4)",
          }}
          response={{
            ok: "true",
            variants: "string[] — N distinct prompt variants",
          }}
          curl={`curl -X POST ${BASE}/api/public/variants \\
  -H "Authorization: Bearer $MAVEY_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "prompt": "A founder shipping their first product", "count": 4 }'`}
        />

        <section>
          <h2 className="text-xl font-semibold">Mavey quick-start</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Store <code>MAVEY_API_KEY</code> in Mavey's secret store.</li>
            <li>Call <code>/api/public/variants</code> to brainstorm prompts.</li>
            <li>Pick one and call <code>/api/public/generate</code>.</li>
            <li>Download <code>media</code> URL; it's a temporary signed link, persist if needed.</li>
          </ol>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Errors</h2>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            <li><code>401</code> — missing or invalid bearer token</li>
            <li><code>400</code> — input failed Zod validation (see <code>error</code> field)</li>
            <li><code>402</code> — AI credits exhausted</li>
            <li><code>429</code> — rate limited upstream</li>
            <li><code>500</code> — upstream provider failure</li>
          </ul>
        </section>
      </main>
    </div>
  );
}

function Pre({ children }: { children: string }) {
  return (
    <pre className="mt-3 overflow-x-auto rounded-md border border-border bg-muted/40 p-4 text-xs leading-relaxed">
      <code>{children}</code>
    </pre>
  );
}

function Endpoint({
  method,
  path,
  summary,
  body,
  response,
  curl,
}: {
  method: string;
  path: string;
  summary: string;
  body: Record<string, string>;
  response: Record<string, string>;
  curl: string;
}) {
  return (
    <section className="space-y-3 border-t border-border pt-8">
      <div className="flex items-center gap-3">
        <span className="rounded-md bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground">
          {method}
        </span>
        <code className="text-sm">{path}</code>
      </div>
      <p className="text-sm text-muted-foreground">{summary}</p>

      <h3 className="mt-4 text-sm font-semibold">Request body</h3>
      <div className="rounded-md border border-border bg-muted/30 p-3 text-xs">
        {Object.entries(body).map(([k, v]) => (
          <div key={k} className="py-0.5">
            <code className="text-foreground">{k}</code>
            <span className="text-muted-foreground"> — {v}</span>
          </div>
        ))}
      </div>

      <h3 className="text-sm font-semibold">Response</h3>
      <div className="rounded-md border border-border bg-muted/30 p-3 text-xs">
        {Object.entries(response).map(([k, v]) => (
          <div key={k} className="py-0.5">
            <code className="text-foreground">{k}</code>
            <span className="text-muted-foreground"> — {v}</span>
          </div>
        ))}
      </div>

      <h3 className="text-sm font-semibold">Example</h3>
      <Pre>{curl}</Pre>
    </section>
  );
}

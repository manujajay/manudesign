// Compose Editor — paste a background image URL, edit the text overlay copy,
// pick a template + aspect, and live-preview the composed PNG. Re-renders
// without re-running any AI image model.
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import {
  COMPOSE_TEMPLATES,
  COMPOSE_TEMPLATE_DESCRIPTIONS,
  type ComposeCopy,
  type ComposeTemplate,
} from "@/lib/composers";
import { previewCompose } from "@/lib/compose-preview.functions";
import { analyzeContrast, type ContrastReport, type ZoneReport } from "@/lib/contrast-check";

// Suggested template to flip to when contrast against the current theme fails.
const THEME_FLIP: Record<ComposeTemplate, ComposeTemplate> = {
  hero_light: "problem_dark",
  problem_dark: "hero_light",
  modules_grid: "problem_dark",
  cta_light: "problem_dark",
  story_light: "story_dark",
  story_dark: "story_light",
  stat_card: "problem_dark",
  trusted_by: "problem_dark",
  quote_card: "hero_light",
  linkedin_wide: "problem_dark",
};

export const Route = createFileRoute("/_authenticated/compose-editor")({
  component: ComposeEditorPage,
  validateSearch: (s: Record<string, unknown>) => ({
    bg: typeof s.bg === "string" ? s.bg : undefined,
    aspect: typeof s.aspect === "string" ? (s.aspect as Aspect) : undefined,
    template: typeof s.template === "string" ? (s.template as ComposeTemplate) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Compose Editor — Edit text overlays" },
      {
        name: "description",
        content:
          "Edit the text overlay on an existing image. Live preview, no AI re-runs.",
      },
    ],
  }),
});

const ASPECTS = ["4:5", "1:1", "16:9", "9:16", "3:4"] as const;
type Aspect = (typeof ASPECTS)[number];

const EMPTY_COPY: ComposeCopy = {
  brandLead: "your/",
  brandLabel: "BRAND",
  eyebrow: "",
  headline: "Your headline here.\nKeep it short.",
  accent: "",
  sub: "",
  footerUrl: "",
  ctaLabel: "",
  steps: undefined,
};

function ComposeEditorPage() {
  const preview = useServerFn(previewCompose);
  const search = Route.useSearch();

  const [bgImageUrl, setBgImageUrl] = useState(search.bg ?? "");
  const [aspect, setAspect] = useState<Aspect>(search.aspect ?? "4:5");
  const [template, setTemplate] = useState<ComposeTemplate>(search.template ?? "hero_light");
  const [copy, setCopy] = useState<ComposeCopy>(EMPTY_COPY);
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [autoRender, setAutoRender] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [contrast, setContrast] = useState<ContrastReport | null>(null);
  const [contrastLoading, setContrastLoading] = useState(false);

  useEffect(() => {
    if (!bgImageUrl) {
      setContrast(null);
      return;
    }
    let cancelled = false;
    setContrastLoading(true);
    void analyzeContrast(bgImageUrl, template, aspect).then((report) => {
      if (cancelled) return;
      setContrast(report);
      setContrastLoading(false);
    });
    return () => {
      cancelled = true;
      setContrastLoading(false);
    };
  }, [bgImageUrl, template, aspect]);

  const theme: "light" | "dark" =
    template === "quote_card" || template.endsWith("_dark") ? "dark" : "light";

  useEffect(() => {
    if (!autoRender) return;
    if (!bgImageUrl) return;
    const id = setTimeout(() => {
      void runRender();
    }, 400);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, autoRender]);

  function markDirty() {
    setTick((n) => n + 1);
  }

  function updateCopy<K extends keyof ComposeCopy>(key: K, value: ComposeCopy[K]) {
    setCopy((c) => ({ ...c, [key]: value }));
    markDirty();
  }

  async function runRender() {
    if (!bgImageUrl) {
      setError("bgImageUrl required");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await preview({
        data: {
          bgImageUrl,
          aspect,
          compose: { template, copy },
          renderPng: true,
        },
      });
      setPngUrl(res.composed.pngDataUrl);
      setSvg(res.composed.svg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Render failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Compose Editor</h1>
            <p className="text-xs text-muted-foreground">
              Edit the text overlay on an existing image. Re-renders SVG/PNG without
              touching the AI image.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={autoRender}
              onChange={(e) => setAutoRender(e.target.checked)}
            />
            Auto-render on edit
          </label>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-[420px_1fr]">
        <aside className="space-y-6">
          <Card title="Background & layout">
            <Field label="bgImageUrl">
              <input
                value={bgImageUrl}
                onChange={(e) => {
                  setBgImageUrl(e.target.value);
                  markDirty();
                }}
                placeholder="https://..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="aspect">
                <select
                  value={aspect}
                  onChange={(e) => {
                    setAspect(e.target.value as Aspect);
                    markDirty();
                  }}
                  className="w-full rounded-md border border-input bg-background px-2 py-2 text-sm"
                >
                  {ASPECTS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="template">
                <select
                  value={template}
                  onChange={(e) => {
                    setTemplate(e.target.value as ComposeTemplate);
                    markDirty();
                  }}
                  className="w-full rounded-md border border-input bg-background px-2 py-2 text-sm"
                >
                  {COMPOSE_TEMPLATES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <p className="text-xs text-muted-foreground">
              <span className="rounded bg-muted px-1.5 py-0.5 uppercase tracking-wider">
                theme: {theme}
              </span>{" "}
              · {COMPOSE_TEMPLATE_DESCRIPTIONS[template]}
            </p>
          </Card>

          <Card title="compose.copy">
            <div className="grid grid-cols-2 gap-3">
              <Field label="brandLead">
                <TextInput value={copy.brandLead} onChange={(v) => updateCopy("brandLead", v)} />
              </Field>
              <Field label="brandLabel">
                <TextInput value={copy.brandLabel} onChange={(v) => updateCopy("brandLabel", v)} />
              </Field>
            </div>
            <Field label="eyebrow">
              <TextInput value={copy.eyebrow ?? ""} onChange={(v) => updateCopy("eyebrow", v || undefined)} />
            </Field>
            <Field label="headline">
              <textarea
                value={copy.headline}
                onChange={(e) => updateCopy("headline", e.target.value)}
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm"
              />
            </Field>
            <Field label="accent (substring of headline rendered in italic serif)">
              <TextInput value={copy.accent ?? ""} onChange={(v) => updateCopy("accent", v || undefined)} />
            </Field>
            <Field label="sub">
              <textarea
                value={copy.sub ?? ""}
                onChange={(e) => updateCopy("sub", e.target.value || undefined)}
                rows={2}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="ctaLabel">
                <TextInput value={copy.ctaLabel ?? ""} onChange={(v) => updateCopy("ctaLabel", v || undefined)} />
              </Field>
              <Field label="footerUrl">
                <TextInput value={copy.footerUrl ?? ""} onChange={(v) => updateCopy("footerUrl", v || undefined)} />
              </Field>
            </div>
          </Card>

          <div className="flex items-center gap-3">
            <button
              onClick={runRender}
              disabled={loading || !bgImageUrl}
              className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
            >
              {loading ? "Rendering…" : "Render preview"}
            </button>
            {pngUrl && (
              <a
                href={pngUrl}
                download="compose.png"
                className="text-xs text-muted-foreground underline"
              >
                Download PNG
              </a>
            )}
          </div>
          {error && (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}
        </aside>

        <main className="space-y-4">
          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-medium">Live preview</h2>
              <span className="text-xs text-muted-foreground">
                {aspect} · {template}
              </span>
            </div>
            <div className="flex items-center justify-center rounded-lg bg-background p-4">
              {pngUrl ? (
                <img
                  src={pngUrl}
                  alt="Composed preview"
                  className="max-h-[70vh] w-auto rounded-md shadow-lg"
                />
              ) : svg ? (
                <div
                  className="max-h-[70vh] w-auto [&_svg]:max-h-[70vh] [&_svg]:w-auto"
                  dangerouslySetInnerHTML={{ __html: svg }}
                />
              ) : (
                <div className="py-20 text-sm text-muted-foreground">
                  Paste a bgImageUrl, then edit copy to preview.
                </div>
              )}
            </div>
          </div>

          <ContrastPanel
            report={contrast}
            loading={contrastLoading}
            hasBg={!!bgImageUrl}
            currentTemplate={template}
            onFlipTheme={() => {
              setTemplate(THEME_FLIP[template]);
              markDirty();
            }}
          />
        </main>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function TextInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
    />
  );
}

function ContrastPanel({
  report,
  loading,
  hasBg,
  currentTemplate,
  onFlipTheme,
}: {
  report: ContrastReport | null;
  loading: boolean;
  hasBg: boolean;
  currentTemplate: ComposeTemplate;
  onFlipTheme: () => void;
}) {
  if (!hasBg) return null;

  const flipTarget = THEME_FLIP[currentTemplate];
  const globalBadge =
    !report || loading
      ? { label: "Checking…", cls: "bg-muted text-muted-foreground" }
      : report.error
        ? { label: "Skipped", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-400" }
        : report.ok
          ? { label: "PASS", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" }
          : { label: "FAIL", cls: "bg-destructive/15 text-destructive" };

  const anyFail = !!report?.zones.some((z) => z.status === "FAIL");

  return (
    <section className="space-y-3 rounded-xl border border-border bg-muted/20 p-4 text-sm">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Readability check
          </h3>
          <span
            className={`rounded px-2 py-0.5 text-[10px] font-medium ${globalBadge.cls}`}
          >
            {globalBadge.label}
          </span>
        </div>
        {anyFail && report?.themeFlipWouldFix && (
          <button
            onClick={onFlipTheme}
            className="rounded-md border border-input px-2 py-1 text-xs hover:bg-accent"
            title={`Switch ${currentTemplate} → ${flipTarget}`}
          >
            Flip to {flipTarget}
          </button>
        )}
      </header>

      {report?.error && (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
          {report.error}
        </p>
      )}

      {report && !report.error && (
        <ul className="space-y-2">
          {report.zones.map((z) => (
            <ZoneRow key={z.name} zone={z} />
          ))}
        </ul>
      )}

      {report && !report.error && !report.ok && (
        <p className="text-xs text-muted-foreground">
          Targets: ≥ 4.5:1 for body text, ≥ 3.0:1 for large headlines (WCAG AA).
        </p>
      )}
    </section>
  );
}

function ZoneRow({ zone }: { zone: ZoneReport }) {
  const statusCls =
    zone.status === "PASS"
      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
      : zone.status === "AA"
        ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
        : "bg-destructive/15 text-destructive";
  return (
    <li className="flex items-start gap-3 rounded-md border border-border/60 bg-background/40 px-3 py-2">
      <span
        className="mt-0.5 inline-block h-5 w-5 shrink-0 rounded border border-border"
        style={{ background: zone.bgAvg }}
        title={`avg bg ${zone.bgAvg}`}
      />
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium">{zone.name}</span>
          <span className={`rounded px-1.5 py-0.5 text-[10px] ${statusCls}`}>
            {zone.status} · {zone.ratio.toFixed(1)}:1
          </span>
        </div>
        <p className="text-xs text-muted-foreground">{zone.message}</p>
      </div>
    </li>
  );
}

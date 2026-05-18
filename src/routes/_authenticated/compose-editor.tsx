// Compose Editor — inspect the auto-filled text (template/copy/theme),
// tweak every field, and live-preview the rendered SVG/PNG without
// re-running the AI image model.
//
// Two ways in:
//   - paste a prior jobId → hydrates bg, aspect, template, copy
//   - paste a raw bg image URL + pick aspect/template → manual mode
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import {
  COMPOSE_TEMPLATES,
  COMPOSE_TEMPLATE_DESCRIPTIONS,
  type ComposeCopy,
  type ComposeTemplate,
} from "@/lib/composers";
import type { AutoComposeTrace } from "@/lib/generate.core";
import { previewCompose } from "@/lib/compose-preview.functions";
import { analyzeContrast, type ContrastReport, type ZoneReport } from "@/lib/contrast-check";

// Suggested template to flip to when contrast against the current theme fails.
// Most light templates fall back to problem_dark (the only general-purpose
// dark template); story_* and quote_card have their own natural pairs.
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
      { title: "Compose Editor — Inspect & tweak slide text" },
      {
        name: "description",
        content:
          "Inspect the auto-filled compose template + copy and live-preview text edits without regenerating the background image.",
      },
    ],
  }),
});

const ASPECTS = ["4:5", "1:1", "16:9", "9:16", "3:4"] as const;
type Aspect = (typeof ASPECTS)[number];

const EMPTY_COPY: ComposeCopy = {
  brandLead: "the/",
  brandLabel: "AI INTERNSHIP",
  eyebrow: "",
  headline: "Premium AI design,\non brand, on demand.",
  accent: "",
  sub: "",
  footerUrl: "",
  ctaLabel: "",
  steps: undefined,
};

function ComposeEditorPage() {
  const preview = useServerFn(previewCompose);
  const search = Route.useSearch();

  const [jobId, setJobId] = useState("");
  const [bgImageUrl, setBgImageUrl] = useState(search.bg ?? "");
  const [aspect, setAspect] = useState<Aspect>(search.aspect ?? "4:5");
  const [template, setTemplate] = useState<ComposeTemplate>(search.template ?? "hero_light");
  const [copy, setCopy] = useState<ComposeCopy>(EMPTY_COPY);
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [hydratedSnapshot, setHydratedSnapshot] = useState<{
    aspect: string;
    template: ComposeTemplate;
    copy: ComposeCopy;
    bgImageUrl: string;
  } | null>(null);
  // autoComposeTrace is only present when the slide was auto-filled
  // (server-side) — surfaces in the Debug panel so the user can see which
  // rule fired for the template/theme and where the headline came from.
  const [autoTrace, setAutoTrace] = useState<AutoComposeTrace | null>(null);
  const [autoFilled, setAutoFilled] = useState(false);
  const [autoRender, setAutoRender] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [contrast, setContrast] = useState<ContrastReport | null>(null);
  const [contrastLoading, setContrastLoading] = useState(false);

  // Run the contrast checker whenever the bg, template, or aspect changes.
  // This is the "before I preview" guardrail: it samples the bg image under
  // each text zone and flags low-contrast regions with concrete fixes.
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

  // Debounced auto-render whenever editable fields change.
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

  async function loadFromJob() {
    if (!jobId.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await preview({
        data: { jobId: jobId.trim(), renderPng: true },
      });
      const c = res.composed.copy as ComposeCopy;
      const t = res.composed.template as ComposeTemplate;
      const a = res.aspect as Aspect;
      setBgImageUrl(res.media);
      setAspect(a);
      setTemplate(t);
      setCopy({ ...EMPTY_COPY, ...c });
      setHydratedSnapshot({
        aspect: a,
        template: t,
        copy: { ...EMPTY_COPY, ...c },
        bgImageUrl: res.media,
      });
      setPngUrl(res.composed.pngDataUrl);
      setSvg(res.composed.svg);
      setAutoTrace(res.composed.autoComposeTrace ?? null);
      setAutoFilled(!!res.composed.autoFilled);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load job");
    } finally {
      setLoading(false);
    }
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

  function resetToHydrated() {
    if (!hydratedSnapshot) return;
    setAspect(hydratedSnapshot.aspect as Aspect);
    setTemplate(hydratedSnapshot.template);
    setCopy(hydratedSnapshot.copy);
    setBgImageUrl(hydratedSnapshot.bgImageUrl);
    markDirty();
  }

  const recomposeBody = useMemo(() => {
    const body: Record<string, unknown> = jobId
      ? { jobId, copyPatch: diffCopy(hydratedSnapshot?.copy ?? EMPTY_COPY, copy), renderPng: true }
      : { bgImageUrl, aspect, compose: { template, copy }, renderPng: true };
    return JSON.stringify(body, null, 2);
  }, [jobId, hydratedSnapshot, copy, bgImageUrl, aspect, template]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Compose Editor</h1>
            <p className="text-xs text-muted-foreground">
              Inspect and tweak slide text. Re-renders SVG/PNG without touching the AI image.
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
          {/* Hydrate from prior job */}
          <Card title="Load from previous job">
            <div className="flex gap-2">
              <input
                value={jobId}
                onChange={(e) => setJobId(e.target.value)}
                placeholder="jobId (UUID)"
                className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
              <button
                onClick={loadFromJob}
                disabled={!jobId || loading}
                className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50"
              >
                Load
              </button>
            </div>
            {hydratedSnapshot && (
              <button
                onClick={resetToHydrated}
                className="mt-2 text-xs text-muted-foreground underline"
              >
                Reset to original auto-filled copy
              </button>
            )}
          </Card>

          {/* Source */}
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

          {/* Copy */}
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
                  Paste a jobId or bgImageUrl, then edit copy to preview.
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

          <DebugPanel
            autoFilled={autoFilled}
            trace={autoTrace}
            currentCopy={copy}
            currentTemplate={template}
            hydrated={hydratedSnapshot}
          />

          <details className="rounded-xl border border-border bg-muted/20 p-4 text-sm">
            <summary className="cursor-pointer font-medium">
              Equivalent <code>POST /api/public/recompose</code> body
            </summary>
            <pre className="mt-3 overflow-x-auto rounded-md bg-background p-3 text-xs">
              {recomposeBody}
            </pre>
            <button
              onClick={() => navigator.clipboard.writeText(recomposeBody)}
              className="mt-2 rounded-md border border-input px-2 py-1 text-xs hover:bg-accent"
            >
              Copy JSON
            </button>
          </details>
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

// Compute the minimal copy diff vs the hydrated baseline so the
// equivalent /recompose body is the tiniest possible copyPatch.
function diffCopy(base: ComposeCopy, edited: ComposeCopy): Partial<ComposeCopy> {
  const out: Record<string, unknown> = {};
  (Object.keys(edited) as (keyof ComposeCopy)[]).forEach((k) => {
    if (JSON.stringify(edited[k]) !== JSON.stringify(base[k])) {
      out[k as string] = edited[k];
    }
  });
  return out as Partial<ComposeCopy>;
}

// DebugPanel — surfaces server-side auto-compose decisions. Explains which
// rule fired for the template/theme and where each copy field came from, so
// it's instantly visible why a slide deviates from the archive look.
function DebugPanel({
  autoFilled,
  trace,
  currentCopy,
  currentTemplate,
  hydrated,
}: {
  autoFilled: boolean;
  trace: AutoComposeTrace | null;
  currentCopy: ComposeCopy;
  currentTemplate: ComposeTemplate;
  hydrated: { template: ComposeTemplate; copy: ComposeCopy } | null;
}) {
  if (!trace) {
    return (
      <div className="rounded-xl border border-border bg-muted/20 p-4 text-sm">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          AutoCompose debug
        </h3>
        <p className="mt-2 text-xs text-muted-foreground">
          Load a job (or generate one with <code>autoCompose:true</code> and no manual
          <code> compose</code> block) to see why each template / theme / headline source
          was picked.
        </p>
      </div>
    );
  }

  const templateChanged = hydrated && hydrated.template !== currentTemplate;
  const editedKeys: (keyof ComposeCopy)[] = hydrated
    ? (Object.keys(currentCopy) as (keyof ComposeCopy)[]).filter(
        (k) => JSON.stringify(currentCopy[k]) !== JSON.stringify(hydrated.copy[k]),
      )
    : [];

  return (
    <section className="space-y-4 rounded-xl border border-border bg-muted/20 p-4 text-sm">
      <header className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          AutoCompose debug
        </h3>
        <span
          className={`rounded px-2 py-0.5 text-xs ${
            autoFilled
              ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
          }`}
        >
          {autoFilled ? "auto-filled by server" : "caller-supplied compose"}
        </span>
      </header>

      <DebugRow
        label="Template"
        value={trace.template.value}
        rule={trace.template.rule}
        extra={
          <div className="grid grid-cols-2 gap-x-4 text-xs text-muted-foreground">
            <span>aspect = {trace.template.inputs.aspect}</span>
            <span>marketingStyle = {trace.template.inputs.marketingStyle}</span>
            <span>role = {trace.template.inputs.role || "(empty)"}</span>
            <span>themeMode = {trace.template.inputs.themeMode}</span>
          </div>
        }
        badge={
          templateChanged
            ? `you changed: ${hydrated.template} → ${currentTemplate}`
            : undefined
        }
      />

      <DebugRow
        label="Theme"
        value={trace.theme.value}
        rule={trace.theme.rule}
        extra={
          trace.theme.darkSignals.length > 0 ? (
            <ul className="list-disc pl-5 text-xs text-muted-foreground">
              {trace.theme.darkSignals.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              No dark signals matched. autoComposeTheme = {trace.theme.mode}.
            </p>
          )
        }
      />

      <DebugRow
        label="Headline source"
        value={trace.headline.source}
        rule={
          trace.headline.truncated
            ? `Truncated at 200 chars — original was longer.`
            : `Taken verbatim from input.${trace.headline.source}`
        }
        extra={
          <pre className="overflow-x-auto rounded bg-background p-2 text-xs">
            {trace.headline.value}
          </pre>
        }
        badge={
          hydrated && currentCopy.headline !== hydrated.copy.headline
            ? "you edited the headline"
            : undefined
        }
      />

      <DebugRow
        label="Eyebrow source"
        value={trace.eyebrow.source}
        rule={
          trace.eyebrow.source === "role-uppercased"
            ? "Uppercased role, capped at 60 chars."
            : trace.eyebrow.source === "omitted-hero"
              ? "Omitted because role === 'hero' (default)."
              : "Omitted because role is empty."
        }
        extra={
          <p className="text-xs text-muted-foreground">
            value: <code>{trace.eyebrow.value ?? "(none)"}</code>
          </p>
        }
        badge={
          hydrated && currentCopy.eyebrow !== hydrated.copy.eyebrow
            ? "you edited the eyebrow"
            : undefined
        }
      />

      <DebugRow
        label="Brand"
        value={`${trace.brand.brandLead} ${trace.brand.brandLabel}`}
        rule="Hard-coded brand mark — change in code or via compose.copy.brandLead/brandLabel."
      />

      <DebugRow
        label="Footer URL"
        value={trace.footerUrl.value}
        rule="Hard-coded default — override via compose.copy.footerUrl."
      />

      {editedKeys.length > 0 && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-2 text-xs">
          You have unsaved edits on:{" "}
          <span className="font-mono">{editedKeys.join(", ")}</span>. The next render
          will use your edits instead of the auto-filled values above.
        </div>
      )}

      <details>
        <summary className="cursor-pointer text-xs text-muted-foreground">
          Raw autoComposeTrace JSON
        </summary>
        <pre className="mt-2 overflow-x-auto rounded bg-background p-2 text-xs">
          {JSON.stringify(trace, null, 2)}
        </pre>
      </details>
    </section>
  );
}

function DebugRow({
  label,
  value,
  rule,
  extra,
  badge,
}: {
  label: string;
  value: string;
  rule: string;
  extra?: React.ReactNode;
  badge?: string;
}) {
  return (
    <div className="space-y-1 border-l-2 border-border pl-3">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-xs uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <code className="rounded bg-background px-1.5 py-0.5 text-xs font-medium">
          {value}
        </code>
        {badge && (
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-400">
            {badge}
          </span>
        )}
      </div>
      <p className="text-xs text-foreground/80">{rule}</p>
      {extra}
    </div>
  );
}

// ContrastPanel — surfaces the WCAG contrast checker. Runs in the browser
// against the bg image whenever bg/template/aspect change, and shows per-zone
// ratios + concrete suggestions (flip theme / apply scrim) BEFORE the user
// commits to a preview.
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

import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import {
  listGenerationLogs,
  listMyGenerationLogs,
  type GenerationLogRow,
} from "@/lib/generation-history.functions";

function fmtTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function SourceBadge({ source }: { source: GenerationLogRow["source"] }) {
  const isApi = source === "mavey-api";
  return (
    <span
      className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium ${
        isApi
          ? "bg-[#c9b8ff]/15 text-[#c9b8ff] border border-[#c9b8ff]/30"
          : "bg-white/5 text-white/70 border border-white/10"
      }`}
    >
      {isApi ? "Mavey API" : "Studio"}
    </span>
  );
}

function StatusDot({ status }: { status: GenerationLogRow["status"] }) {
  return (
    <span
      className={`inline-block h-1.5 w-1.5 rounded-full ${
        status === "ok" ? "bg-emerald-400" : "bg-red-400"
      }`}
      aria-label={status}
    />
  );
}

export function HistoryPanel({ scope = "all" }: { scope?: "all" | "mine" } = {}) {
  const list = useServerFn(scope === "mine" ? listMyGenerationLogs : listGenerationLogs);
  const [rows, setRows] = useState<GenerationLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const r = await list({ data: { limit: 30 } });
      setRows(r.rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load history");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 15_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  const title = scope === "mine" ? "Your generations" : "API requests & history";
  const subtitle =
    scope === "mine"
      ? "Every image and video you've generated. Tap any item for prompt, model and asset URL."
      : "Every generation from this studio and from Mavey via the public API. Auto-refreshes every 15s.";
  const emptyMsg =
    scope === "mine" ? "No generations yet — create your first above." : "No generations yet.";

  return (
    <section className="border-t border-white/10 bg-[#0a0818]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="mb-6 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-semibold tracking-tight">
              {title}
            </h2>
            <p className="mt-1 text-[11px] sm:text-xs text-white/50">
              {subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={refresh}
            className="shrink-0 rounded-md border border-white/15 px-3 py-1.5 text-xs text-white/80 hover:bg-white/5"
          >
            {loading ? "…" : "Refresh"}
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
            {error}
          </div>
        )}

        <div className="overflow-hidden rounded-lg border border-white/10">
          {/* Desktop header */}
          <div className="hidden md:grid grid-cols-[110px_70px_1fr_110px_90px_60px_70px] gap-3 border-b border-white/10 bg-white/[0.03] px-4 py-2 text-[10px] uppercase tracking-wider text-white/40">
            <div>When</div>
            <div>Source</div>
            <div>Prompt</div>
            <div>Style</div>
            <div>Model</div>
            <div>Time</div>
            <div>Status</div>
          </div>
          {!loading && rows.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-white/40">
              {emptyMsg}
            </div>
          )}
          {rows.map((r) => {
            const open = openId === r.id;
            return (
              <div key={r.id} className="border-b border-white/5 last:border-b-0">
                {/* Desktop row */}
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : r.id)}
                  className="hidden md:grid w-full grid-cols-[110px_70px_1fr_110px_90px_60px_70px] gap-3 px-4 py-2.5 text-left text-xs hover:bg-white/[0.03]"
                >
                  <div className="text-white/60">{fmtTime(r.created_at)}</div>
                  <div><SourceBadge source={r.source} /></div>
                  <div className="truncate text-white/90">{r.prompt}</div>
                  <div className="truncate text-white/60">
                    {r.marketing_style && r.marketing_style !== "none"
                      ? r.marketing_style
                      : (r.style_preset ?? "—")}
                  </div>
                  <div className="truncate text-white/50">{r.model ?? "—"}</div>
                  <div className="text-white/50">
                    {r.total_ms != null ? `${(r.total_ms / 1000).toFixed(1)}s` : "—"}
                  </div>
                  <div className="flex items-center gap-1.5 text-white/70">
                    <StatusDot status={r.status} />
                    {r.status === "ok" ? "ok" : "err"}
                  </div>
                </button>

                {/* Mobile row card */}
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : r.id)}
                  className="md:hidden flex w-full gap-3 px-3 py-3 text-left hover:bg-white/[0.03]"
                >
                  {r.media_url && r.media_type === "image" ? (
                    <img
                      src={r.media_url}
                      alt=""
                      loading="lazy"
                      className="h-14 w-14 shrink-0 rounded object-cover border border-white/10"
                    />
                  ) : (
                    <div className="h-14 w-14 shrink-0 rounded border border-white/10 bg-white/[0.02]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[10px] text-white/50">
                      <StatusDot status={r.status} />
                      <span>{fmtTime(r.created_at)}</span>
                      <span className="text-white/30">·</span>
                      <SourceBadge source={r.source} />
                    </div>
                    <p className="mt-1 text-xs text-white/90 line-clamp-2">{r.prompt}</p>
                    <p className="mt-0.5 text-[10px] text-white/40 truncate">
                      {(r.user_email ?? "—") + " · " + (r.model ?? "—")}
                    </p>
                  </div>
                  <div className="shrink-0 self-center text-white/40 text-xs">
                    {open ? "▴" : "▾"}
                  </div>
                </button>

                {open && (
                  <div className="grid grid-cols-1 gap-4 border-t border-white/5 bg-black/30 px-4 py-4 md:grid-cols-[200px_1fr]">
                    <div>
                      {r.media_url && r.media_type === "image" ? (
                        <img
                          src={r.media_url}
                          alt=""
                          loading="lazy"
                          className="w-full rounded-md border border-white/10"
                        />
                      ) : r.media_url && r.media_type === "video" ? (
                        <video
                          src={r.media_url}
                          controls
                          className="w-full rounded-md border border-white/10"
                        />
                      ) : (
                        <div className="flex h-32 items-center justify-center rounded-md border border-white/10 bg-white/[0.02] text-[10px] text-white/30">
                          no media
                        </div>
                      )}
                    </div>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
                      <Field k="ID" v={r.id} mono />
                      <Field k="User" v={r.user_email ?? "—"} />
                      <Field k="Provider" v={r.provider ?? "—"} />
                      <Field k="Model" v={r.model ?? "—"} />
                      <Field k="Aspect" v={r.aspect ?? "—"} />
                      <Field k="Media type" v={r.media_type ?? "—"} />
                      <Field k="Role" v={r.role ?? "—"} />
                      <Field k="Style" v={(r.marketing_style && r.marketing_style !== "none" ? r.marketing_style : r.style_preset) ?? "—"} />
                      <Field k="When" v={new Date(r.created_at).toLocaleString()} />
                      <Field k="Duration" v={r.total_ms != null ? `${(r.total_ms / 1000).toFixed(2)}s` : "—"} />
                      <div className="col-span-2">
                        <Field k="Prompt" v={r.prompt} wrap />
                      </div>
                      {r.media_url && (
                        <div className="col-span-2">
                          <Field
                            k="Asset URL"
                            v={
                              <a
                                href={r.media_url}
                                target="_blank"
                                rel="noreferrer"
                                className="break-all text-[#c9b8ff] hover:underline"
                              >
                                {r.media_url}
                              </a>
                            }
                          />
                        </div>
                      )}
                      {r.error && (
                        <div className="col-span-2">
                          <Field k="Error" v={r.error} wrap />
                        </div>
                      )}
                      <div className="col-span-2 pt-2 flex flex-wrap gap-1.5">
                        <RowActions row={r} />
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function RowActions({ row }: { row: GenerationLogRow }) {
  const [copied, setCopied] = useState(false);
  const [used, setUsed] = useState(false);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(row.prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* ignore */
    }
  }

  function useInStudio() {
    const aspect = row.aspect ?? "4:5";
    const styleId =
      (row.marketing_style && row.marketing_style !== "none" ? row.marketing_style : null) ??
      row.style_preset ??
      "editorial-chromatic";
    window.dispatchEvent(
      new CustomEvent("studio:prefill", {
        detail: { prompt: row.prompt, styleId, aspect },
      }),
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
    setUsed(true);
    setTimeout(() => setUsed(false), 1400);
  }

  const editHref = row.media_url
    ? `/compose-editor?bg=${encodeURIComponent(row.media_url)}&aspect=${encodeURIComponent(row.aspect ?? "4:5")}`
    : null;

  return (
    <>
      <button
        type="button"
        onClick={copyPrompt}
        className={`text-[10px] uppercase tracking-[0.15em] px-2 py-1.5 rounded border transition-colors ${copied ? "border-emerald-400/60 text-emerald-300 bg-emerald-400/10" : "border-white/15 text-white/80 hover:border-white/40"}`}
      >
        {copied ? "✓ Copied" : "⧉ Copy prompt"}
      </button>
      <button
        type="button"
        onClick={useInStudio}
        className={`text-[10px] uppercase tracking-[0.15em] px-2 py-1.5 rounded border transition-colors ${used ? "border-emerald-400/60 text-emerald-300 bg-emerald-400/10" : "border-[#ff5a3d]/40 text-[#ff5a3d] hover:bg-[#ff5a3d]/10"}`}
      >
        {used ? "✓ Filled" : "↑ Use in Studio"}
      </button>
      {editHref && row.media_type === "image" && (
        <a
          href={editHref}
          className="text-[10px] uppercase tracking-[0.15em] px-2 py-1.5 rounded border border-[#c9b8ff]/40 text-[#c9b8ff] hover:bg-[#c9b8ff]/10 transition-colors"
        >
          ✎ Edit text
        </a>
      )}
      {row.media_url && row.media_type === "image" && (
        <a
          href={`/canvas?bg=${encodeURIComponent(row.media_url)}&aspect=${encodeURIComponent(row.aspect ?? "4:5")}`}
          className="text-[10px] uppercase tracking-[0.15em] px-2 py-1.5 rounded border border-[#a78bfa]/40 text-[#a78bfa] hover:bg-[#a78bfa]/10 transition-colors"
        >
          ✦ Canvas
        </a>
      )}
    </>
  );
}

function Field({
  k,
  v,
  mono,
  wrap,
}: {
  k: string;
  v: React.ReactNode;
  mono?: boolean;
  wrap?: boolean;
}) {
  return (
    <>
      <dt className="text-white/40">{k}</dt>
      <dd
        className={`text-white/80 ${mono ? "font-mono text-[10px]" : ""} ${
          wrap ? "whitespace-pre-wrap" : "truncate"
        }`}
      >
        {v}
      </dd>
    </>
  );
}

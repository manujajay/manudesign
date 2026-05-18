import { useEffect, useRef, useState } from "react";
import {
  listGenerations,
  clearGenerations,
  exportHistory,
  importHistory,
  downloadMedia,
  type GenerationLogRow,
} from "@/lib/generation-history";

function fmtTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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

export function HistoryPanel() {
  const [rows, setRows] = useState<GenerationLogRow[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function refresh() {
    setRows(listGenerations(30));
  }

  useEffect(() => {
    refresh();
    const onStudioEvent = () => refresh();
    window.addEventListener("studio:generated", onStudioEvent);
    const t = setInterval(refresh, 5_000);
    return () => {
      window.removeEventListener("studio:generated", onStudioEvent);
      clearInterval(t);
    };
  }, []);

  function onClear() {
    if (!confirm("Clear all local history? This can't be undone.")) return;
    clearGenerations();
    refresh();
  }

  async function onImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const n = await importHistory(file);
      alert(`Imported ${n} rows.`);
      refresh();
    } catch (err) {
      alert(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      e.target.value = "";
    }
  }

  return (
    <section className="border-t border-white/10 bg-[#0a0818]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="mb-6 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-semibold tracking-tight">
              Your generations
            </h2>
            <p className="mt-1 text-[11px] sm:text-xs text-white/50">
              Stored locally in this browser. Tap any item for prompt, model, and asset URL.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={refresh}
              className="rounded-md border border-white/15 px-3 py-1.5 text-xs text-white/80 hover:bg-white/5"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={() => exportHistory()}
              className="rounded-md border border-white/15 px-3 py-1.5 text-xs text-white/80 hover:bg-white/5"
              title="Download all history metadata as JSON"
            >
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-md border border-white/15 px-3 py-1.5 text-xs text-white/80 hover:bg-white/5"
              title="Restore history from a previously exported JSON file"
            >
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={onImport}
            />
            {rows.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="rounded-md border border-white/10 px-3 py-1.5 text-xs text-white/50 hover:bg-white/5"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-white/10">
          <div className="hidden md:grid grid-cols-[110px_1fr_110px_90px_60px_70px] gap-3 border-b border-white/10 bg-white/[0.03] px-4 py-2 text-[10px] uppercase tracking-wider text-white/40">
            <div>When</div>
            <div>Prompt</div>
            <div>Style</div>
            <div>Model</div>
            <div>Time</div>
            <div>Status</div>
          </div>
          {rows.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-white/40">
              No generations yet — create your first above.
            </div>
          )}
          {rows.map((r) => {
            const open = openId === r.id;
            return (
              <div key={r.id} className="border-b border-white/5 last:border-b-0">
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : r.id)}
                  className="hidden md:grid w-full grid-cols-[110px_1fr_110px_90px_60px_70px] gap-3 px-4 py-2.5 text-left text-xs hover:bg-white/[0.03]"
                >
                  <div className="text-white/60">{fmtTime(r.created_at)}</div>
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
                    </div>
                    <p className="mt-1 text-xs text-white/90 line-clamp-2">{r.prompt}</p>
                    <p className="mt-0.5 text-[10px] text-white/40 truncate">{r.model ?? "—"}</p>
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
                      <Field k="Provider" v={r.provider ?? "—"} />
                      <Field k="Model" v={r.model ?? "—"} />
                      <Field k="Aspect" v={r.aspect ?? "—"} />
                      <Field k="Media type" v={r.media_type ?? "—"} />
                      <Field
                        k="Style"
                        v={(r.marketing_style && r.marketing_style !== "none"
                          ? r.marketing_style
                          : r.style_preset) ?? "—"}
                      />
                      <Field k="When" v={new Date(r.created_at).toLocaleString()} />
                      <Field
                        k="Duration"
                        v={r.total_ms != null ? `${(r.total_ms / 1000).toFixed(2)}s` : "—"}
                      />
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
      {row.media_url && (
        <button
          type="button"
          onClick={() => downloadMedia(row)}
          className="text-[10px] uppercase tracking-[0.15em] px-2 py-1.5 rounded border border-emerald-400/40 text-emerald-300 hover:bg-emerald-400/10 transition-colors"
          title="Save the asset to your Downloads folder"
        >
          ↓ Download
        </button>
      )}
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

// Local-only generation history backed by browser localStorage.
//
// The localStorage layer holds *metadata* (prompt, style, provider, model,
// timing, source URL). The actual image/video files live on the provider's
// CDN — which means URLs eventually expire. To keep assets permanently you
// can either:
//   (a) leave "auto-download" on in the Studio so every successful
//       generation triggers a browser download to ~/Downloads, or
//   (b) export the whole history index as a JSON file (button in the
//       History panel) and reimport later on the same or another browser.

const STORAGE_KEY = "manudesign.generation-history.v1";
const MAX_ROWS = 200;
const AUTO_DOWNLOAD_KEY = "manudesign.auto-download.v1";

export type GenerationLogRow = {
  id: string;
  created_at: string;
  prompt: string;
  style_preset: string | null;
  marketing_style: string | null;
  aspect: string | null;
  provider: string | null;
  model: string | null;
  media_type: "image" | "video" | null;
  status: "ok" | "error";
  error: string | null;
  total_ms: number | null;
  media_url: string | null;
};

function safeParse(raw: string | null): GenerationLogRow[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as GenerationLogRow[]) : [];
  } catch {
    return [];
  }
}

export function listGenerations(limit = 30): GenerationLogRow[] {
  if (typeof window === "undefined") return [];
  const rows = safeParse(window.localStorage.getItem(STORAGE_KEY));
  return rows.slice(0, limit);
}

export function appendGeneration(row: Omit<GenerationLogRow, "id" | "created_at">): GenerationLogRow {
  const full: GenerationLogRow = {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    ...row,
  };
  if (typeof window === "undefined") return full;
  const rows = safeParse(window.localStorage.getItem(STORAGE_KEY));
  rows.unshift(full);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rows.slice(0, MAX_ROWS)));
  return full;
}

export function clearGenerations(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

// ── Auto-download preference ───────────────────────────────────────────────

export function getAutoDownload(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(AUTO_DOWNLOAD_KEY) === "1";
}

export function setAutoDownload(value: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AUTO_DOWNLOAD_KEY, value ? "1" : "0");
}

/**
 * Trigger a browser download for the given media URL. Falls back to a
 * window.open in a new tab if the cross-origin fetch is blocked.
 */
export async function downloadMedia(row: GenerationLogRow): Promise<void> {
  if (!row.media_url) return;
  const ext = row.media_type === "video" ? "mp4" : "png";
  const slug = (row.marketing_style && row.marketing_style !== "none"
    ? row.marketing_style
    : row.style_preset ?? "asset")
    .replace(/[^a-z0-9-]/gi, "-");
  const stamp = row.created_at.replace(/[:.]/g, "-").slice(0, 19);
  const filename = `manudesign-${slug}-${stamp}.${ext}`;
  try {
    const res = await fetch(row.media_url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(blobUrl);
  } catch {
    // CORS or network — fall back to opening the original URL in a new tab.
    window.open(row.media_url, "_blank", "noopener");
  }
}

// ── Export / Import ────────────────────────────────────────────────────────

/** Trigger a JSON file download containing the full history index. */
export function exportHistory(): void {
  if (typeof window === "undefined") return;
  const rows = safeParse(window.localStorage.getItem(STORAGE_KEY));
  const payload = {
    app: "manudesign",
    exported_at: new Date().toISOString(),
    schema: 1,
    rows,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `manudesign-history-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Read a JSON history file and merge into localStorage. */
export async function importHistory(file: File): Promise<number> {
  const text = await file.text();
  const parsed = JSON.parse(text) as { rows?: GenerationLogRow[] };
  const incoming = Array.isArray(parsed.rows) ? parsed.rows : [];
  const existing = safeParse(window.localStorage.getItem(STORAGE_KEY));
  // Merge by id, preferring incoming rows when ids collide.
  const byId = new Map<string, GenerationLogRow>();
  for (const r of existing) byId.set(r.id, r);
  for (const r of incoming) byId.set(r.id, r);
  const merged = Array.from(byId.values()).sort((a, b) =>
    a.created_at < b.created_at ? 1 : -1,
  );
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged.slice(0, MAX_ROWS)));
  return incoming.length;
}

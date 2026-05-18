// Local-only generation history backed by browser localStorage.
// No server, no DB, no account — every browser keeps its own history.

const STORAGE_KEY = "manudesign.generation-history.v1";
const MAX_ROWS = 200;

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

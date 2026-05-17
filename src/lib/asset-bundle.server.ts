// Bundle composed assets (PNG + SVG + manifest) into a ZIP and upload it to the
// shared `uploads` bucket. Returns a public URL that survives WhatsApp / chat
// re-compression because consumers download the original bytes.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { buildZip, type ZipEntry } from "./zip.server";

function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; mime: string } {
  const m = /^data:([^;,]+);base64,(.*)$/s.exec(dataUrl);
  if (!m) throw new Error("Expected base64 data URL");
  const bin = typeof atob === "function" ? atob(m[2]) : Buffer.from(m[2], "base64").toString("binary");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, mime: m[1] };
}

async function fetchBytes(url: string): Promise<{ bytes: Uint8Array; mime: string }> {
  if (url.startsWith("data:")) return dataUrlToBytes(url);
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Fetch failed: ${r.status}`);
  const buf = new Uint8Array(await r.arrayBuffer());
  return { bytes: buf, mime: r.headers.get("content-type") ?? "application/octet-stream" };
}

export interface BundleAssetInput {
  /** File slug, e.g. "slide-01". Final filenames append .png/.svg/.json. */
  slug: string;
  /** Composed PNG (preferred — original quality). Either pngDataUrl or pngUrl. */
  pngDataUrl?: string | null;
  /** Raw source media (background image) when PNG isn't rasterised. */
  sourceMediaUrl?: string | null;
  /** Composed SVG markup (text overlay). */
  svg?: string | null;
  /** Per-asset metadata to emit as <slug>.json inside the zip. */
  manifest?: unknown;
}

export interface BundleResult {
  url: string;
  path: string;
  bucket: string;
  size: number;
  fileCount: number;
}

const BUCKET = "uploads";

/**
 * Bundle one or more composed assets + a top-level manifest.json into a zip and
 * upload it to public storage. Returns a public URL.
 */
export async function bundleAndUpload(
  assets: BundleAssetInput[],
  topManifest: unknown,
  opts?: { prefix?: string; filename?: string },
): Promise<BundleResult> {
  const entries: ZipEntry[] = [];

  for (const a of assets) {
    // Prefer the composed PNG. Fall back to the raw provider media if PNG
    // rasterisation didn't run (e.g. renderPng=false or compose=null).
    if (a.pngDataUrl) {
      const { bytes } = dataUrlToBytes(a.pngDataUrl);
      entries.push({ name: `${a.slug}.png`, bytes });
    } else if (a.sourceMediaUrl) {
      try {
        const { bytes, mime } = await fetchBytes(a.sourceMediaUrl);
        const ext = mime.includes("jpeg") ? "jpg" : mime.includes("webp") ? "webp" : mime.includes("png") ? "png" : "bin";
        entries.push({ name: `${a.slug}.${ext}`, bytes });
      } catch {
        // skip — manifest will still document the URL
      }
    }
    if (a.svg) {
      entries.push({ name: `${a.slug}.svg`, bytes: new TextEncoder().encode(a.svg) });
    }
    if (a.manifest !== undefined) {
      entries.push({
        name: `${a.slug}.json`,
        bytes: new TextEncoder().encode(JSON.stringify(a.manifest, null, 2)),
      });
    }
  }

  entries.push({
    name: "manifest.json",
    bytes: new TextEncoder().encode(JSON.stringify(topManifest, null, 2)),
  });
  entries.push({
    name: "README.txt",
    bytes: new TextEncoder().encode(
      "Manu Design — composed asset bundle\n" +
        "Generated: " + new Date().toISOString() + "\n" +
        "Each .png is the final composed slide at full resolution.\n" +
        "Each .svg is the editable text-overlay layer (open in any vector editor).\n" +
        "manifest.json describes the request, provider, and per-slide metadata.\n",
    ),
  });

  const zipBytes = buildZip(entries);
  const prefix = opts?.prefix ?? "bundles";
  const date = new Date().toISOString().slice(0, 10);
  const id = crypto.randomUUID();
  const filename = opts?.filename ?? "manu-design.zip";
  const safe = filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
  const path = `${prefix}/${date}/${id}-${safe}`;

  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(path, zipBytes, { contentType: "application/zip", upsert: false });
  if (error) throw new Error(`ZIP upload failed: ${error.message}`);

  const { data: pub } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(path);
  return { url: pub.publicUrl, path, bucket: BUCKET, size: zipBytes.length, fileCount: entries.length };
}

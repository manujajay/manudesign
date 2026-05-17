// POST /api/public/upload — upload a reference/background image and get back
// a public URL that can be passed as `bgImageUrl` to /generate or /recompose,
// or used anywhere an image URL is accepted.
//
// Accepts either:
//   • multipart/form-data with a `file` field (preferred for binary uploads)
//   • application/json with { dataUrl } OR { base64, mimeType, filename? }
//
// Returns: { ok, url, path, bucket, size, mimeType }
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};
const json = (s: number, b: unknown) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { "Content-Type": "application/json", ...CORS },
  });

function checkAuth(request: Request): Response | null {
  const expected = process.env.MAVEY_API_KEY;
  if (!expected) return json(401, { error: "Server missing MAVEY_API_KEY" });
  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token || token !== expected) return json(401, { error: "Invalid or missing bearer token" });
  return null;
}

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB
const ALLOWED = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

const JsonBody = z.union([
  z.object({
    dataUrl: z.string().startsWith("data:").max(MAX_BYTES * 2),
    filename: z.string().min(1).max(200).optional(),
  }),
  z.object({
    base64: z.string().min(1).max(MAX_BYTES * 2),
    mimeType: z.string().min(3).max(80),
    filename: z.string().min(1).max(200).optional(),
  }),
]);

function extFor(mime: string): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  return "bin";
}

function decodeDataUrl(dataUrl: string): { bytes: Uint8Array; mimeType: string } {
  const m = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(dataUrl);
  if (!m) throw new Error("Invalid data URL");
  const mimeType = m[1] || "application/octet-stream";
  const isB64 = !!m[2];
  const payload = m[3] ?? "";
  if (isB64) {
    const bin = typeof atob === "function" ? atob(payload) : Buffer.from(payload, "base64").toString("binary");
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes, mimeType };
  }
  const txt = decodeURIComponent(payload);
  const bytes = new TextEncoder().encode(txt);
  return { bytes, mimeType };
}

function b64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, "");
  const bin = typeof atob === "function" ? atob(clean) : Buffer.from(clean, "base64").toString("binary");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function readUpload(request: Request): Promise<{ bytes: Uint8Array; mimeType: string; filename?: string }> {
  const ct = request.headers.get("content-type") ?? "";
  if (ct.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new Error("Missing `file` field in multipart body");
    const buf = new Uint8Array(await file.arrayBuffer());
    return { bytes: buf, mimeType: file.type || "application/octet-stream", filename: file.name };
  }
  if (ct.includes("application/json")) {
    const body = await request.json();
    const parsed = JsonBody.parse(body);
    if ("dataUrl" in parsed) {
      const { bytes, mimeType } = decodeDataUrl(parsed.dataUrl);
      return { bytes, mimeType, filename: parsed.filename };
    }
    return { bytes: b64ToBytes(parsed.base64), mimeType: parsed.mimeType, filename: parsed.filename };
  }
  // raw body fallback: treat content-type as mime
  const buf = new Uint8Array(await request.arrayBuffer());
  if (!buf.length) throw new Error("Empty body");
  return { bytes: buf, mimeType: ct || "application/octet-stream" };
}

export const Route = createFileRoute("/api/public/upload")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const auth = checkAuth(request);
        if (auth) return auth;

        let bytes: Uint8Array;
        let mimeType: string;
        let filename: string | undefined;
        try {
          ({ bytes, mimeType, filename } = await readUpload(request));
        } catch (err) {
          return json(400, { error: err instanceof Error ? err.message : "Failed to read upload" });
        }

        if (bytes.byteLength > MAX_BYTES) {
          return json(413, { error: `File too large (${bytes.byteLength} > ${MAX_BYTES} bytes)` });
        }
        if (!ALLOWED.has(mimeType)) {
          return json(415, { error: `Unsupported mime type: ${mimeType}. Allowed: ${[...ALLOWED].join(", ")}` });
        }

        const ext = extFor(mimeType);
        const rand = crypto.randomUUID();
        const safeName = filename?.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) ?? `upload.${ext}`;
        const path = `mavey/${new Date().toISOString().slice(0, 10)}/${rand}-${safeName}`;

        const { error } = await supabaseAdmin.storage
          .from("uploads")
          .upload(path, bytes, { contentType: mimeType, upsert: false });
        if (error) return json(500, { error: `Upload failed: ${error.message}` });

        const { data: pub } = supabaseAdmin.storage.from("uploads").getPublicUrl(path);
        return json(200, {
          ok: true,
          url: pub.publicUrl,
          path,
          bucket: "uploads",
          size: bytes.byteLength,
          mimeType,
        });
      },
    },
  },
});

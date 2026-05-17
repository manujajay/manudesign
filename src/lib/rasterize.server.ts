// Server-side PNG rasterizer using @resvg/resvg-wasm.
// Works in Cloudflare Worker / TanStack server runtime.
// First call lazy-initialises the WASM module; subsequent calls reuse it.
import { Resvg, initWasm } from "@resvg/resvg-wasm";
// Cloudflare Workers + @cloudflare/vite-plugin: importing a .wasm file
// yields a `WebAssembly.Module` synchronously bundled into the Worker.
// This avoids the runtime `fetch(<relative-url>)` that fails in the Worker
// (no base URL) and broke every renderPng=true call.
// Vite's `?init` suffix yields a function that instantiates the WASM module.
// This works in both dev and the Cloudflare Worker production build.
// @ts-expect-error vite wasm?init import
import wasmInit from "@resvg/resvg-wasm/index_bg.wasm?init";
import { INTER_700_DATA, INSTRUMENT_SERIF_ITALIC_DATA } from "./fonts";

let initPromise: Promise<void> | null = null;

async function ensureInit() {
  if (!initPromise) {
    initPromise = (async () => {
      const instance: WebAssembly.Instance = await wasmInit({});
      await initWasm(instance.exports as any);
    })();
  }
  return initPromise;
}

function dataUrlToBuffer(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(",");
  const b64 = dataUrl.slice(comma + 1);
  if (typeof atob === "function") {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

export async function rasterizeSvgToPng(svg: string, width: number): Promise<Uint8Array> {
  await ensureInit();
  // Provide the same two fonts as raw buffers so resvg renders text even if it
  // can't parse the @font-face inside the SVG.
  const interBuf = dataUrlToBuffer(INTER_700_DATA);
  const serifBuf = dataUrlToBuffer(INSTRUMENT_SERIF_ITALIC_DATA);
  const r = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: {
      fontBuffers: [interBuf, serifBuf],
      loadSystemFonts: false,
      defaultFontFamily: "Inter",
    },
  });
  const png = r.render().asPng();
  return png;
}

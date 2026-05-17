// Server-side PNG rasterizer using @resvg/resvg-wasm.
// Works in Cloudflare Worker / TanStack server runtime.
// First call lazy-initialises the WASM module; subsequent calls reuse it.
//
// We dynamic-import everything (incl. the .wasm) so the client build never
// touches resvg-wasm or its wasm-bindgen "wbg" imports.
import { INTER_700_DATA, INSTRUMENT_SERIF_ITALIC_DATA } from "./fonts";

type ResvgCtor = new (svg: string, opts: any) => { render(): { asPng(): Uint8Array } };

let initPromise: Promise<{ Resvg: ResvgCtor }> | null = null;

async function ensureInit() {
  if (!initPromise) {
    initPromise = (async () => {
      const [{ Resvg, initWasm }, wasmMod] = await Promise.all([
        import("@resvg/resvg-wasm"),
        // vite-plugin-wasm transforms this into a WebAssembly.Module bundled
        // into the Worker — no runtime fetch needed.
        // @ts-ignore handled by vite-plugin-wasm
        import("@resvg/resvg-wasm/index_bg.wasm"),
      ]);
      await initWasm((wasmMod as any).default as WebAssembly.Module);
      return { Resvg: Resvg as unknown as ResvgCtor };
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
  const { Resvg } = await ensureInit();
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
  return r.render().asPng();
}

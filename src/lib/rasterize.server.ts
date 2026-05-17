// Server-side PNG rasterizer using @resvg/resvg-wasm.
// Works in Cloudflare Worker / TanStack server runtime.
// First call lazy-initialises the WASM module; subsequent calls reuse it.
//
// We dynamic-import everything (incl. the .wasm) so the client build never
// touches resvg-wasm or its wasm-bindgen "wbg" imports.
//
// Structured logs (all prefixed `[rasterize]`) capture:
//   - WASM init lifecycle: start, success (with duration + module size),
//     and failure (with full error + stack).
//   - Each render: input svg size, target width, font buffer sizes,
//     resvg construct + render durations, output PNG size.
//   - Any failure path with the exact stage that broke, so log greps like
//     `[rasterize] stage=` immediately point at the culprit.
import { INTER_700_DATA, INSTRUMENT_SERIF_ITALIC_DATA } from "./fonts";

type ResvgCtor = new (svg: string, opts: any) => { render(): { asPng(): Uint8Array } };

type InitState = {
  Resvg: ResvgCtor;
  initMs: number;
  wasmBytes: number | null;
};

let initPromise: Promise<InitState> | null = null;
let initCallCount = 0;
let renderCallCount = 0;

function log(level: "info" | "warn" | "error", stage: string, data: Record<string, unknown> = {}) {
  const payload = { stage, ...data };
  const line = `[rasterize] ${JSON.stringify(payload)}`;
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

function errInfo(err: unknown) {
  if (err instanceof Error) {
    return { name: err.name, message: err.message, stack: err.stack?.split("\n").slice(0, 6).join("\n") };
  }
  return { name: "non-error", message: String(err) };
}

async function ensureInit(): Promise<InitState> {
  if (!initPromise) {
    const attempt = ++initCallCount;
    const t0 = performance.now();
    log("info", "init.start", { attempt });
    initPromise = (async () => {
      try {
        const [resvgMod, wasmMod] = await Promise.all([
          import("@resvg/resvg-wasm"),
          // vite-plugin-wasm transforms this into a WebAssembly.Module bundled
          // into the Worker — no runtime fetch needed.
          // @ts-ignore handled by vite-plugin-wasm
          import("@resvg/resvg-wasm/index_bg.wasm"),
        ]);
        const { Resvg, initWasm } = resvgMod;
        const moduleDefault = (wasmMod as any).default as WebAssembly.Module | undefined;
        if (!moduleDefault) {
          throw new Error("wasm module default export missing — vite-plugin-wasm may not be active");
        }
        // WebAssembly.Module has no public size; if we ever get bytes here, log them.
        const wasmBytes =
          moduleDefault instanceof Uint8Array
            ? (moduleDefault as Uint8Array).byteLength
            : null;
        await initWasm(moduleDefault);
        const initMs = +(performance.now() - t0).toFixed(2);
        log("info", "init.ok", { attempt, initMs, wasmBytes, moduleType: typeof moduleDefault });
        return { Resvg: Resvg as unknown as ResvgCtor, initMs, wasmBytes };
      } catch (err) {
        const initMs = +(performance.now() - t0).toFixed(2);
        log("error", "init.fail", { attempt, initMs, error: errInfo(err) });
        // Reset so the next call can retry instead of being stuck on a poisoned promise.
        initPromise = null;
        throw err;
      }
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
  const callId = ++renderCallCount;
  const tStart = performance.now();
  const svgBytes = svg.length;
  const hasTextTag = /<text[\s>]/i.test(svg);
  const hasFontFace = /@font-face/i.test(svg);

  try {
    const { Resvg, initMs } = await ensureInit();
    const tAfterInit = performance.now();

    const interBuf = dataUrlToBuffer(INTER_700_DATA);
    const serifBuf = dataUrlToBuffer(INSTRUMENT_SERIF_ITALIC_DATA);
    const tAfterFonts = performance.now();

    let resvg: { render(): { asPng(): Uint8Array } };
    try {
      resvg = new Resvg(svg, {
        fitTo: { mode: "width", value: width },
        font: {
          fontBuffers: [interBuf, serifBuf],
          loadSystemFonts: false,
          defaultFontFamily: "Inter",
        },
      });
    } catch (err) {
      log("error", "render.construct.fail", {
        callId,
        width,
        svgBytes,
        hasTextTag,
        hasFontFace,
        error: errInfo(err),
      });
      throw err;
    }
    const tAfterConstruct = performance.now();

    let png: Uint8Array;
    try {
      png = resvg.render().asPng();
    } catch (err) {
      log("error", "render.exec.fail", {
        callId,
        width,
        svgBytes,
        hasTextTag,
        hasFontFace,
        constructMs: +(tAfterConstruct - tAfterFonts).toFixed(2),
        error: errInfo(err),
      });
      throw err;
    }
    const tEnd = performance.now();

    log("info", "render.ok", {
      callId,
      width,
      svgBytes,
      hasTextTag,
      hasFontFace,
      pngBytes: png.byteLength,
      interBytes: interBuf.byteLength,
      serifBytes: serifBuf.byteLength,
      initWaitMs: +(tAfterInit - tStart).toFixed(2),
      initMs,
      fontDecodeMs: +(tAfterFonts - tAfterInit).toFixed(2),
      constructMs: +(tAfterConstruct - tAfterFonts).toFixed(2),
      renderMs: +(tEnd - tAfterConstruct).toFixed(2),
      totalMs: +(tEnd - tStart).toFixed(2),
    });

    return png;
  } catch (err) {
    log("error", "render.fail", {
      callId,
      width,
      svgBytes,
      hasTextTag,
      hasFontFace,
      totalMs: +(performance.now() - tStart).toFixed(2),
      error: errInfo(err),
    });
    throw err;
  }
}

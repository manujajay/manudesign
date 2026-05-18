// Canva-style canvas editor — multi-layer text on top of a background image
// with drag/resize/rotate, font/color/stroke/shadow/opacity, undo/redo, export PNG.
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Plus,
  Trash2,
  Undo2,
  Redo2,
  Download,
  ArrowUp,
  ArrowDown,
  Copy as CopyIcon,
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ChevronDown,
} from "lucide-react";

const ASPECTS = ["4:5", "1:1", "16:9", "9:16", "3:4"] as const;
type Aspect = (typeof ASPECTS)[number];

const ASPECT_RATIO: Record<Aspect, number> = {
  "4:5": 4 / 5,
  "1:1": 1,
  "16:9": 16 / 9,
  "9:16": 9 / 16,
  "3:4": 3 / 4,
};

// Logical canvas size — rendered at this size in DOM coordinates;
// export scales 2x for crispness.
const CANVAS_W: Record<Aspect, number> = {
  "4:5": 800,
  "1:1": 800,
  "16:9": 1280,
  "9:16": 720,
  "3:4": 800,
};

const FONT_FAMILIES = [
  "Inter, system-ui, sans-serif",
  "'Playfair Display', Georgia, serif",
  "'Space Grotesk', sans-serif",
  "'DM Serif Display', serif",
  "'Bebas Neue', Impact, sans-serif",
  "'Cormorant Garamond', serif",
  "Georgia, serif",
  "'Courier New', monospace",
];

const PRESET_COLORS = [
  "#ffffff", "#000000", "#f5f5f5", "#0d0a1f",
  "#ff5722", "#ffd54f", "#4ade80", "#22d3ee",
  "#a78bfa", "#ec4899", "#ef4444", "#8b5cf6",
];

type Align = "left" | "center" | "right";

type TextLayer = {
  id: string;
  text: string;
  // position is the CENTER of the layer, in logical canvas coords (px)
  x: number;
  y: number;
  width: number; // logical px
  rotation: number; // degrees
  fontFamily: string;
  fontSize: number; // px
  fontWeight: number;
  italic: boolean;
  color: string;
  align: Align;
  letterSpacing: number; // px
  lineHeight: number; // multiplier
  opacity: number; // 0..1
  strokeColor: string;
  strokeWidth: number;
  shadowColor: string;
  shadowBlur: number;
  shadowX: number;
  shadowY: number;
};

type EditorState = {
  bg: string;
  aspect: Aspect;
  layers: TextLayer[];
};

function newLayer(text = "Double-click to edit"): TextLayer {
  return {
    id: crypto.randomUUID(),
    text,
    x: 400,
    y: 300,
    width: 520,
    rotation: 0,
    fontFamily: "Inter, system-ui, sans-serif",
    fontSize: 72,
    fontWeight: 700,
    italic: false,
    color: "#ffffff",
    align: "center",
    letterSpacing: 0,
    lineHeight: 1.15,
    opacity: 1,
    strokeColor: "#000000",
    strokeWidth: 0,
    shadowColor: "#000000",
    shadowBlur: 0,
    shadowX: 0,
    shadowY: 0,
  };
}

export const Route = createFileRoute("/_authenticated/canvas")({
  component: CanvasPage,
  validateSearch: (s: Record<string, unknown>) => ({
    bg: typeof s.bg === "string" ? s.bg : undefined,
    aspect: typeof s.aspect === "string" ? (s.aspect as Aspect) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Canvas Editor — Free-form text overlays" },
      {
        name: "description",
        content:
          "Canva-style multi-layer text editor: drag, resize, rotate, font, color, stroke, shadow, opacity, undo/redo, export PNG.",
      },
    ],
  }),
});

function CanvasPage() {
  const search = Route.useSearch();
  const [state, setState] = useState<EditorState>({
    bg: search.bg ?? "",
    aspect: search.aspect ?? "4:5",
    layers: [],
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  // History (undo/redo) — snapshots of EditorState
  const historyRef = useRef<EditorState[]>([state]);
  const historyIdxRef = useRef(0);
  const skipNextSnapshotRef = useRef(false);
  const [, forceTick] = useState(0);

  const pushHistory = useCallback((next: EditorState) => {
    const arr = historyRef.current.slice(0, historyIdxRef.current + 1);
    arr.push(next);
    if (arr.length > 100) arr.shift();
    historyRef.current = arr;
    historyIdxRef.current = arr.length - 1;
    forceTick((n) => n + 1);
  }, []);

  const update = useCallback(
    (mut: (s: EditorState) => EditorState, opts?: { history?: boolean }) => {
      setState((prev) => {
        const next = mut(prev);
        if (opts?.history !== false && !skipNextSnapshotRef.current) {
          pushHistory(next);
        }
        skipNextSnapshotRef.current = false;
        return next;
      });
    },
    [pushHistory],
  );

  const undo = useCallback(() => {
    if (historyIdxRef.current <= 0) return;
    historyIdxRef.current -= 1;
    setState(historyRef.current[historyIdxRef.current]);
    forceTick((n) => n + 1);
  }, []);
  const redo = useCallback(() => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current += 1;
    setState(historyRef.current[historyIdxRef.current]);
    forceTick((n) => n + 1);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (meta && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) {
        e.preventDefault();
        redo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId && !editingId) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        update((s) => ({ ...s, layers: s.layers.filter((l) => l.id !== selectedId) }));
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, selectedId, editingId, update]);

  const w = CANVAS_W[state.aspect];
  const h = w / ASPECT_RATIO[state.aspect];

  // Stage scaling for responsive container
  const stageWrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = stageWrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const cw = el.clientWidth;
      const ch = el.clientHeight;
      const s = Math.min(cw / w, ch / h);
      setScale(Math.max(0.1, s));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h]);

  const selected = state.layers.find((l) => l.id === selectedId) ?? null;

  function patchLayer(id: string, patch: Partial<TextLayer>, opts?: { history?: boolean }) {
    update(
      (s) => ({
        ...s,
        layers: s.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      }),
      opts,
    );
  }

  function addText() {
    const layer = newLayer("New text");
    layer.x = w / 2;
    layer.y = h / 2;
    update((s) => ({ ...s, layers: [...s.layers, layer] }));
    setSelectedId(layer.id);
  }

  function duplicateLayer(id: string) {
    const src = state.layers.find((l) => l.id === id);
    if (!src) return;
    const copy: TextLayer = { ...src, id: crypto.randomUUID(), x: src.x + 24, y: src.y + 24 };
    update((s) => ({ ...s, layers: [...s.layers, copy] }));
    setSelectedId(copy.id);
  }

  function moveLayer(id: string, dir: "up" | "down") {
    update((s) => {
      const idx = s.layers.findIndex((l) => l.id === id);
      if (idx < 0) return s;
      const next = [...s.layers];
      const target = dir === "up" ? idx + 1 : idx - 1;
      if (target < 0 || target >= next.length) return s;
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...s, layers: next };
    });
  }

  function removeLayer(id: string) {
    update((s) => ({ ...s, layers: s.layers.filter((l) => l.id !== id) }));
    if (selectedId === id) setSelectedId(null);
  }

  const [exportMenu, setExportMenu] = useState(false);

  async function exportPng(mode: "composed" | "image-only" | "text-only") {
    setExportMenu(false);
    const exportScale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * exportScale);
    canvas.height = Math.round(h * exportScale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(exportScale, exportScale);

    const drawBg = mode !== "text-only";
    const drawText = mode !== "image-only";

    if (drawBg) {
      if (state.bg) {
        try {
          const img = await loadImage(state.bg);
          const ir = img.width / img.height;
          const cr = w / h;
          let dw = w, dh = h, dx = 0, dy = 0;
          if (ir > cr) { dh = h; dw = h * ir; dx = (w - dw) / 2; }
          else { dw = w; dh = w / ir; dy = (h - dh) / 2; }
          ctx.drawImage(img, dx, dy, dw, dh);
        } catch {
          ctx.fillStyle = "#0d0a1f";
          ctx.fillRect(0, 0, w, h);
        }
      } else {
        ctx.fillStyle = "#0d0a1f";
        ctx.fillRect(0, 0, w, h);
      }
    }
    // For text-only: leave canvas transparent (no bg fill).

    if (drawText) {
      for (const l of state.layers) drawLayer(ctx, l);
    }

    const suffix = mode === "image-only" ? "image" : mode === "text-only" ? "text" : "composed";
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `canvas-${suffix}-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  }

  return (
    <div className="flex h-[calc(100vh-0px)] flex-col bg-[#0a0814] text-[#f1eef8]">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2 text-sm">
        <h1 className="mr-2 font-semibold">Canvas Editor</h1>
        <button
          onClick={addText}
          className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 hover:bg-white/15"
        >
          <Plus className="size-3.5" /> Text
        </button>
        <button onClick={undo} className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 hover:bg-white/15">
          <Undo2 className="size-3.5" /> Undo
        </button>
        <button onClick={redo} className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 hover:bg-white/15">
          <Redo2 className="size-3.5" /> Redo
        </button>
        <div className="mx-2 h-5 w-px bg-white/10" />
        <label className="flex items-center gap-1 text-xs">
          Aspect
          <select
            value={state.aspect}
            onChange={(e) => update((s) => ({ ...s, aspect: e.target.value as Aspect }))}
            className="rounded bg-white/10 px-1.5 py-0.5 text-xs"
          >
            {ASPECTS.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </label>
        <input
          value={state.bg}
          onChange={(e) => update((s) => ({ ...s, bg: e.target.value }))}
          placeholder="Background image URL"
          className="ml-2 min-w-[240px] flex-1 rounded bg-white/5 px-2 py-1 text-xs"
        />
        <div className="relative ml-auto">
          <button
            onClick={() => setExportMenu((v) => !v)}
            className="flex items-center gap-1 rounded-md bg-[#a78bfa] px-3 py-1.5 text-xs font-semibold text-[#0a0814] hover:bg-[#c4b5fd]"
          >
            <Download className="size-3.5" /> Download <ChevronDown className="size-3" />
          </button>
          {exportMenu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setExportMenu(false)} />
              <div className="absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-md border border-white/15 bg-[#140e2d] text-xs shadow-xl">
                <button
                  onClick={() => exportPng("composed")}
                  className="block w-full px-3 py-2 text-left hover:bg-white/10"
                >
                  <div className="font-semibold">Image + text</div>
                  <div className="text-[10px] text-white/50">Final composed PNG</div>
                </button>
                <button
                  onClick={() => exportPng("image-only")}
                  className="block w-full border-t border-white/10 px-3 py-2 text-left hover:bg-white/10"
                >
                  <div className="font-semibold">Image only</div>
                  <div className="text-[10px] text-white/50">Background, no text overlays</div>
                </button>
                <button
                  onClick={() => exportPng("text-only")}
                  className="block w-full border-t border-white/10 px-3 py-2 text-left hover:bg-white/10"
                >
                  <div className="font-semibold">Text only</div>
                  <div className="text-[10px] text-white/50">Transparent PNG, text layers only</div>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Stage */}
        <div
          ref={stageWrapRef}
          className="relative flex flex-1 items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_30%,#1a1336,#0a0814)] p-6"
          onClick={() => { setSelectedId(null); setEditingId(null); }}
        >
          <div
            className="relative shadow-2xl ring-1 ring-white/10"
            style={{
              width: w * scale,
              height: h * scale,
              backgroundColor: "#0d0a1f",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="absolute inset-0 origin-top-left"
              style={{ width: w, height: h, transform: `scale(${scale})` }}
            >
              {state.bg && (
                <img
                  src={state.bg}
                  alt=""
                  className="absolute inset-0 size-full object-cover"
                  crossOrigin="anonymous"
                  draggable={false}
                />
              )}
              {state.layers.map((layer) => (
                <LayerBox
                  key={layer.id}
                  layer={layer}
                  selected={selectedId === layer.id}
                  editing={editingId === layer.id}
                  scale={scale}
                  onSelect={() => setSelectedId(layer.id)}
                  onStartEdit={() => { setSelectedId(layer.id); setEditingId(layer.id); }}
                  onEndEdit={() => setEditingId(null)}
                  onPatch={(patch, opts) => patchLayer(layer.id, patch, opts)}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Right panel */}
        <aside className="w-[300px] shrink-0 overflow-y-auto border-l border-white/10 bg-[#100b22] p-3 text-sm">
          {!selected ? (
            <div className="space-y-3">
              <p className="text-xs text-white/60">
                Pick a layer to edit, or add a new text layer. Drag the corners to
                resize, drag the top handle to rotate.
              </p>
              <LayersPanel
                layers={state.layers}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onMove={moveLayer}
                onRemove={removeLayer}
                onDuplicate={duplicateLayer}
              />
            </div>
          ) : (
            <InspectorPanel
              layer={selected}
              onPatch={(patch, opts) => patchLayer(selected.id, patch, opts)}
              onRemove={() => removeLayer(selected.id)}
              onDuplicate={() => duplicateLayer(selected.id)}
              onMove={(d) => moveLayer(selected.id, d)}
              layers={state.layers}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

// ─── Layer rendering with drag/resize/rotate handles ──────────────────────────

function LayerBox({
  layer,
  selected,
  editing,
  scale,
  onSelect,
  onStartEdit,
  onEndEdit,
  onPatch,
}: {
  layer: TextLayer;
  selected: boolean;
  editing: boolean;
  scale: number;
  onSelect: () => void;
  onStartEdit: () => void;
  onEndEdit: () => void;
  onPatch: (patch: Partial<TextLayer>, opts?: { history?: boolean }) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);

  // Approximate height from line wrapping — use auto by rendering in DOM
  const style: React.CSSProperties = {
    position: "absolute",
    left: layer.x,
    top: layer.y,
    width: layer.width,
    transform: `translate(-50%,-50%) rotate(${layer.rotation}deg)`,
    color: layer.color,
    fontFamily: layer.fontFamily,
    fontSize: layer.fontSize,
    fontWeight: layer.fontWeight,
    fontStyle: layer.italic ? "italic" : "normal",
    textAlign: layer.align,
    letterSpacing: layer.letterSpacing,
    lineHeight: layer.lineHeight,
    opacity: layer.opacity,
    WebkitTextStrokeWidth: layer.strokeWidth || undefined,
    WebkitTextStrokeColor: layer.strokeWidth ? layer.strokeColor : undefined,
    textShadow:
      layer.shadowBlur || layer.shadowX || layer.shadowY
        ? `${layer.shadowX}px ${layer.shadowY}px ${layer.shadowBlur}px ${layer.shadowColor}`
        : undefined,
    cursor: editing ? "text" : "move",
    userSelect: editing ? "text" : "none",
    whiteSpace: "pre-wrap",
    wordWrap: "break-word",
    outline: editing ? "1px dashed rgba(167,139,250,0.7)" : "none",
  };

  const startDrag = useCallback(
    (e: React.PointerEvent) => {
      if (editing) return;
      e.stopPropagation();
      onSelect();
      const startX = e.clientX;
      const startY = e.clientY;
      const ox = layer.x;
      const oy = layer.y;
      const onMove = (ev: PointerEvent) => {
        const dx = (ev.clientX - startX) / scale;
        const dy = (ev.clientY - startY) / scale;
        onPatch({ x: ox + dx, y: oy + dy }, { history: false });
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        onPatch({}, { history: true });
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [editing, layer.x, layer.y, scale, onSelect, onPatch],
  );

  const startResize = useCallback(
    (e: React.PointerEvent, dir: "l" | "r") => {
      e.stopPropagation();
      const startX = e.clientX;
      const ow = layer.width;
      const onMove = (ev: PointerEvent) => {
        const dx = (ev.clientX - startX) / scale;
        const delta = dir === "r" ? dx * 2 : -dx * 2;
        const nextW = Math.max(60, ow + delta);
        onPatch({ width: nextW }, { history: false });
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        onPatch({}, { history: true });
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [layer.width, scale, onPatch],
  );

  const startCornerResize = useCallback(
    (e: React.PointerEvent) => {
      e.stopPropagation();
      const startX = e.clientX;
      const startY = e.clientY;
      const ow = layer.width;
      const ofs = layer.fontSize;
      const onMove = (ev: PointerEvent) => {
        const dx = (ev.clientX - startX) / scale;
        const dy = (ev.clientY - startY) / scale;
        const delta = (dx + dy) / 2;
        const ratio = Math.max(0.2, (ow + delta * 2) / ow);
        onPatch(
          { width: Math.max(60, ow * ratio), fontSize: Math.max(8, Math.round(ofs * ratio)) },
          { history: false },
        );
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        onPatch({}, { history: true });
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [layer.width, layer.fontSize, scale, onPatch],
  );

  const startRotate = useCallback(
    (e: React.PointerEvent) => {
      e.stopPropagation();
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const onMove = (ev: PointerEvent) => {
        const ang = (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI + 90;
        onPatch({ rotation: Math.round(ang) }, { history: false });
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        onPatch({}, { history: true });
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [onPatch],
  );

  return (
    <div
      ref={ref}
      style={style}
      onPointerDown={startDrag}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onStartEdit();
        setTimeout(() => {
          textRef.current?.focus();
          // place caret at end
          const sel = window.getSelection();
          if (sel && textRef.current) {
            const r = document.createRange();
            r.selectNodeContents(textRef.current);
            r.collapse(false);
            sel.removeAllRanges();
            sel.addRange(r);
          }
        }, 0);
      }}
    >
      <div
        ref={textRef}
        contentEditable={editing}
        suppressContentEditableWarning
        onBlur={(e) => {
          onPatch({ text: e.currentTarget.innerText });
          onEndEdit();
        }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {layer.text}
      </div>

      {selected && !editing && (
        <>
          {/* Selection frame — drawn outside transform to keep zero thickness scaling */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{ outline: `${1 / scale}px solid #a78bfa`, outlineOffset: 0 }}
          />
          {/* Edge resize handles (left/right) */}
          <Handle x="0%" y="50%" onPointerDown={(e) => startResize(e, "l")} scale={scale} />
          <Handle x="100%" y="50%" onPointerDown={(e) => startResize(e, "r")} scale={scale} />
          {/* Corner handles — scale font + width together */}
          <Handle x="0%" y="0%" onPointerDown={startCornerResize} scale={scale} />
          <Handle x="100%" y="0%" onPointerDown={startCornerResize} scale={scale} />
          <Handle x="0%" y="100%" onPointerDown={startCornerResize} scale={scale} />
          <Handle x="100%" y="100%" onPointerDown={startCornerResize} scale={scale} />
          {/* Rotate handle above */}
          <div
            onPointerDown={startRotate}
            className="absolute"
            style={{
              left: "50%",
              top: 0,
              transform: `translate(-50%, calc(-${24 / scale}px - 100%)) translateY(100%)`,
            }}
          >
            <div
              className="rounded-full bg-[#a78bfa]"
              style={{ width: 12 / scale, height: 12 / scale, cursor: "grab" }}
            />
          </div>
        </>
      )}
    </div>
  );
}

function Handle({
  x,
  y,
  onPointerDown,
  scale,
}: {
  x: string;
  y: string;
  scale: number;
  onPointerDown: (e: React.PointerEvent) => void;
}) {
  return (
    <div
      onPointerDown={onPointerDown}
      className="absolute"
      style={{
        left: x,
        top: y,
        width: 10 / scale,
        height: 10 / scale,
        transform: "translate(-50%, -50%)",
        background: "#a78bfa",
        border: `${1 / scale}px solid #fff`,
        cursor: "nwse-resize",
      }}
    />
  );
}

// ─── Inspector + layers panel ────────────────────────────────────────────────

function InspectorPanel({
  layer,
  onPatch,
  onRemove,
  onDuplicate,
  onMove,
  layers,
  selectedId,
  onSelect,
}: {
  layer: TextLayer;
  onPatch: (patch: Partial<TextLayer>, opts?: { history?: boolean }) => void;
  onRemove: () => void;
  onDuplicate: () => void;
  onMove: (d: "up" | "down") => void;
  layers: TextLayer[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      <Section title="Content">
        <textarea
          value={layer.text}
          onChange={(e) => onPatch({ text: e.target.value })}
          rows={3}
          className="w-full rounded bg-white/5 px-2 py-1.5 text-sm"
        />
      </Section>

      <Section title="Typography">
        <select
          value={layer.fontFamily}
          onChange={(e) => onPatch({ fontFamily: e.target.value })}
          className="w-full rounded bg-white/5 px-2 py-1.5 text-xs"
        >
          {FONT_FAMILIES.map((f) => (
            <option key={f} value={f} style={{ fontFamily: f }}>
              {f.split(",")[0].replace(/'/g, "")}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Size" value={layer.fontSize} min={8} max={400} onChange={(v) => onPatch({ fontSize: v })} />
          <NumField label="Weight" value={layer.fontWeight} min={100} max={900} step={100} onChange={(v) => onPatch({ fontWeight: v })} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Letter spacing" value={layer.letterSpacing} min={-10} max={40} step={0.5} onChange={(v) => onPatch({ letterSpacing: v })} />
          <NumField label="Line height" value={layer.lineHeight} min={0.8} max={3} step={0.05} onChange={(v) => onPatch({ lineHeight: v })} />
        </div>
        <div className="flex items-center gap-1">
          <ToggleBtn active={layer.fontWeight >= 700} onClick={() => onPatch({ fontWeight: layer.fontWeight >= 700 ? 400 : 700 })}>
            <Bold className="size-3.5" />
          </ToggleBtn>
          <ToggleBtn active={layer.italic} onClick={() => onPatch({ italic: !layer.italic })}>
            <Italic className="size-3.5" />
          </ToggleBtn>
          <div className="mx-1 h-5 w-px bg-white/10" />
          <ToggleBtn active={layer.align === "left"} onClick={() => onPatch({ align: "left" })}>
            <AlignLeft className="size-3.5" />
          </ToggleBtn>
          <ToggleBtn active={layer.align === "center"} onClick={() => onPatch({ align: "center" })}>
            <AlignCenter className="size-3.5" />
          </ToggleBtn>
          <ToggleBtn active={layer.align === "right"} onClick={() => onPatch({ align: "right" })}>
            <AlignRight className="size-3.5" />
          </ToggleBtn>
        </div>
      </Section>

      <Section title="Color">
        <ColorRow value={layer.color} onChange={(v) => onPatch({ color: v })} />
        <NumField label="Opacity" value={Math.round(layer.opacity * 100)} min={0} max={100} onChange={(v) => onPatch({ opacity: v / 100 })} suffix="%" />
      </Section>

      <Section title="Stroke">
        <ColorRow value={layer.strokeColor} onChange={(v) => onPatch({ strokeColor: v })} />
        <NumField label="Width" value={layer.strokeWidth} min={0} max={20} step={0.5} onChange={(v) => onPatch({ strokeWidth: v })} />
      </Section>

      <Section title="Shadow">
        <ColorRow value={layer.shadowColor} onChange={(v) => onPatch({ shadowColor: v })} />
        <div className="grid grid-cols-3 gap-2">
          <NumField label="X" value={layer.shadowX} min={-50} max={50} onChange={(v) => onPatch({ shadowX: v })} />
          <NumField label="Y" value={layer.shadowY} min={-50} max={50} onChange={(v) => onPatch({ shadowY: v })} />
          <NumField label="Blur" value={layer.shadowBlur} min={0} max={50} onChange={(v) => onPatch({ shadowBlur: v })} />
        </div>
      </Section>

      <Section title="Transform">
        <NumField label="Rotation" value={layer.rotation} min={-180} max={180} onChange={(v) => onPatch({ rotation: v })} suffix="°" />
      </Section>

      <div className="flex flex-wrap gap-1">
        <IconBtn onClick={() => onMove("up")} title="Bring forward"><ArrowUp className="size-3.5" /></IconBtn>
        <IconBtn onClick={() => onMove("down")} title="Send backward"><ArrowDown className="size-3.5" /></IconBtn>
        <IconBtn onClick={onDuplicate} title="Duplicate"><CopyIcon className="size-3.5" /></IconBtn>
        <IconBtn onClick={onRemove} title="Delete" danger><Trash2 className="size-3.5" /></IconBtn>
      </div>

      <LayersPanel
        layers={layers}
        selectedId={selectedId}
        onSelect={onSelect}
        onMove={(id, d) => {
          onSelect(id);
          onMove(d);
        }}
        onRemove={onRemove}
        onDuplicate={onDuplicate}
      />
    </div>
  );
}

function LayersPanel({
  layers,
  selectedId,
  onSelect,
  onMove,
  onRemove,
  onDuplicate,
}: {
  layers: TextLayer[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onMove: (id: string, d: "up" | "down") => void;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => void;
}) {
  return (
    <Section title={`Layers (${layers.length})`}>
      {layers.length === 0 ? (
        <p className="text-xs text-white/40">No layers yet. Click “+ Text”.</p>
      ) : (
        <div className="space-y-1">
          {[...layers].reverse().map((l) => (
            <div
              key={l.id}
              onClick={() => onSelect(l.id)}
              className={`flex items-center gap-1 rounded px-2 py-1 text-xs ${
                selectedId === l.id ? "bg-[#a78bfa]/20" : "bg-white/5 hover:bg-white/10"
              }`}
            >
              <span className="flex-1 truncate" style={{ fontFamily: l.fontFamily }}>
                {l.text.slice(0, 24) || "(empty)"}
              </span>
              <button onClick={(e) => { e.stopPropagation(); onMove(l.id, "up"); }} className="rounded p-0.5 hover:bg-white/10"><ArrowUp className="size-3" /></button>
              <button onClick={(e) => { e.stopPropagation(); onMove(l.id, "down"); }} className="rounded p-0.5 hover:bg-white/10"><ArrowDown className="size-3" /></button>
              <button onClick={(e) => { e.stopPropagation(); onDuplicate(l.id); }} className="rounded p-0.5 hover:bg-white/10"><CopyIcon className="size-3" /></button>
              <button onClick={(e) => { e.stopPropagation(); onRemove(l.id); }} className="rounded p-0.5 hover:bg-red-500/30"><Trash2 className="size-3" /></button>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">{title}</div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
}) {
  return (
    <label className="block">
      <div className="flex justify-between text-[10px] text-white/40">
        <span>{label}</span>
        <span>{Math.round(value * 100) / 100}{suffix}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#a78bfa]"
      />
    </label>
  );
}

function ColorRow({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={normalizeHex(value)}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 w-10 cursor-pointer rounded bg-transparent"
        />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 rounded bg-white/5 px-2 py-1 text-xs"
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {PRESET_COLORS.map((c) => (
          <button
            key={c}
            onClick={() => onChange(c)}
            className="size-5 rounded border border-white/20"
            style={{ background: c }}
            title={c}
          />
        ))}
      </div>
    </div>
  );
}

function ToggleBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded px-2 py-1 ${active ? "bg-[#a78bfa]/30 text-white" : "bg-white/5 hover:bg-white/10"}`}
    >
      {children}
    </button>
  );
}

function IconBtn({ children, onClick, title, danger }: { children: React.ReactNode; onClick: () => void; title?: string; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`rounded px-2 py-1 text-xs ${
        danger ? "bg-red-500/20 hover:bg-red-500/40" : "bg-white/5 hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}

function normalizeHex(c: string): string {
  if (/^#([0-9a-f]{6}|[0-9a-f]{3})$/i.test(c)) return c.length === 4
    ? "#" + c.slice(1).split("").map((x) => x + x).join("")
    : c;
  return "#ffffff";
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Canvas export: render a text layer with stroke/shadow/rotation
function drawLayer(ctx: CanvasRenderingContext2D, l: TextLayer) {
  ctx.save();
  ctx.translate(l.x, l.y);
  ctx.rotate((l.rotation * Math.PI) / 180);
  ctx.globalAlpha = l.opacity;
  ctx.font = `${l.italic ? "italic " : ""}${l.fontWeight} ${l.fontSize}px ${l.fontFamily}`;
  ctx.textAlign = l.align === "left" ? "left" : l.align === "right" ? "right" : "center";
  ctx.textBaseline = "middle";

  // Word-wrap to fit width
  const lines = wrapText(ctx, l.text, l.width, l.letterSpacing);
  const lineH = l.fontSize * l.lineHeight;
  const totalH = lines.length * lineH;
  let startY = -totalH / 2 + lineH / 2;
  const xAnchor = l.align === "left" ? -l.width / 2 : l.align === "right" ? l.width / 2 : 0;

  for (const line of lines) {
    if (l.shadowBlur || l.shadowX || l.shadowY) {
      ctx.shadowColor = l.shadowColor;
      ctx.shadowBlur = l.shadowBlur;
      ctx.shadowOffsetX = l.shadowX;
      ctx.shadowOffsetY = l.shadowY;
    }
    if (l.strokeWidth > 0) {
      ctx.lineJoin = "round";
      ctx.strokeStyle = l.strokeColor;
      ctx.lineWidth = l.strokeWidth * 2;
      drawWithLetterSpacing(ctx, line, xAnchor, startY, l.letterSpacing, true);
    }
    // Clear shadow for fill so stroke shadow doesn't double
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = l.color;
    drawWithLetterSpacing(ctx, line, xAnchor, startY, l.letterSpacing, false);
    startY += lineH;
  }
  ctx.restore();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, letterSpacing: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    if (!para) { out.push(""); continue; }
    const words = para.split(" ");
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      const w = measureWithSpacing(ctx, test, letterSpacing);
      if (w > maxWidth && line) {
        out.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

function measureWithSpacing(ctx: CanvasRenderingContext2D, text: string, ls: number): number {
  if (!ls) return ctx.measureText(text).width;
  let w = 0;
  for (const ch of text) w += ctx.measureText(ch).width + ls;
  return w - ls;
}

function drawWithLetterSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  ls: number,
  stroke: boolean,
) {
  if (!ls) {
    if (stroke) ctx.strokeText(text, x, y);
    else ctx.fillText(text, x, y);
    return;
  }
  // Manual char-by-char with letter spacing — recompute starting x for alignment
  const total = measureWithSpacing(ctx, text, ls);
  let cx = ctx.textAlign === "left" ? x : ctx.textAlign === "right" ? x - total : x - total / 2;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = "left";
  for (const ch of text) {
    if (stroke) ctx.strokeText(ch, cx, y);
    else ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + ls;
  }
  ctx.textAlign = prevAlign;
}

export { };

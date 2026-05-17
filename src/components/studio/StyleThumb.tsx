import { useState } from "react";
import { MARKETING_STYLES, type MarketingStyleId, type MarketingNiche } from "@/lib/marketing-styles";
import { STYLE_PREVIEWS } from "@/lib/style-previews";

// Mini visual thumbnail card for one marketing style — pure CSS.
export function StyleThumb({
  id,
  active,
  onClick,
  size = "sm",
}: {
  id: MarketingStyleId;
  active: boolean;
  onClick: () => void;
  size?: "sm" | "md";
}) {
  const style = MARKETING_STYLES.find((s) => s.id === id);
  const p = STYLE_PREVIEWS[id];
  if (!style) return null;
  const h = size === "md" ? "h-28" : "h-20";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative overflow-hidden rounded-lg border transition-all text-left ${
        active
          ? "border-[#c9b8ff] ring-2 ring-[#c9b8ff]/40"
          : "border-white/10 hover:border-white/40"
      }`}
      style={{ background: p.bg }}
      aria-label={style.label}
    >
      <div
        className={`relative w-full ${h} flex p-2`}
        style={{
          alignItems:
            p.position === "top" ? "flex-start" : p.position === "middle" ? "center" : "flex-end",
          justifyContent:
            p.align === "left" ? "flex-start" : p.align === "right" ? "flex-end" : "center",
        }}
      >
        <span
          className="leading-[1.05] whitespace-pre-line"
          style={{
            fontFamily: `"${p.font}", system-ui, sans-serif`,
            fontWeight: p.weight,
            fontStyle: p.italic ? "italic" : "normal",
            color: p.textColor,
            background: p.bgText ?? undefined,
            padding: p.bgText ? "0.1em 0.35em" : undefined,
            textTransform: p.uppercase ? "uppercase" : undefined,
            textAlign: p.align,
            fontSize: size === "md" ? 13 : 10,
            maxWidth: "90%",
          }}
        >
          {p.headline}
        </span>
        <span
          className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full"
          style={{ background: style.accent, boxShadow: `0 0 6px ${style.accent}` }}
        />
      </div>
      <div className="px-2 py-1.5 bg-black/60 backdrop-blur-sm">
        <p className="text-[10px] font-medium text-white truncate">{style.label}</p>
        <p className="text-[9px] text-white/50 truncate">{style.hint}</p>
      </div>
    </button>
  );
}

// Grid of style thumbs — Featured shown large + prominent, others grouped.
export function StyleGrid({
  activeId,
  onSelect,
}: {
  activeId: MarketingStyleId;
  onSelect: (id: MarketingStyleId) => void;
}) {
  const featured = MARKETING_STYLES.filter((s) => s.niche === "Featured");
  const others: MarketingNiche[] = ["Editor", "Founder", "Brand", "Viral"];
  return (
    <div className="space-y-4">
      {featured.length > 0 && (
        <div>
          <p className="text-[9px] uppercase tracking-[0.22em] text-[#ff5a3d] mb-1.5">
            ★ House styles
          </p>
          <div className="grid grid-cols-2 gap-2">
            {featured.map((s) => (
              <StyleThumb
                key={s.id}
                id={s.id}
                active={activeId === s.id}
                onClick={() => onSelect(s.id)}
                size="md"
              />
            ))}
          </div>
        </div>
      )}
      <details>
        <summary className="text-[10px] uppercase tracking-[0.18em] text-white/50 cursor-pointer hover:text-white py-1">
          More styles (creator + brand presets)
        </summary>
        <div className="mt-3 space-y-3">
          <StyleThumb id="none" active={activeId === "none"} onClick={() => onSelect("none")} />
          {others.map((niche) => (
            <div key={niche}>
              <p className="text-[9px] uppercase tracking-[0.22em] text-white/40 mb-1.5">
                {niche}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {MARKETING_STYLES.filter((s) => s.niche === niche && s.id !== "none").map((s) => (
                  <StyleThumb
                    key={s.id}
                    id={s.id}
                    active={activeId === s.id}
                    onClick={() => onSelect(s.id)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

// Tooltip on hover/focus — light, no deps.
export function HelpTip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((o) => !o)}
        className="ml-1 inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-white/10 text-white/60 text-[9px] hover:bg-[#c9b8ff]/30 hover:text-[#c9b8ff] transition-colors"
        aria-label="Help"
      >
        ?
      </button>
      {open && (
        <span className="absolute left-5 top-1/2 -translate-y-1/2 z-50 w-56 rounded-md bg-[#1a1340] border border-[#c9b8ff]/30 px-2.5 py-1.5 text-[11px] text-white/90 leading-snug shadow-xl pointer-events-none">
          {text}
        </span>
      )}
    </span>
  );
}

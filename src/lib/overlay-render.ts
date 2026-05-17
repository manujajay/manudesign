import type { Overlay } from "./slide-types";

export async function composeImageWithOverlay(
  imageUrl: string,
  overlay: Overlay,
): Promise<Blob> {
  const img = await loadImage(imageUrl);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");
  ctx.drawImage(img, 0, 0);

  if (overlay.enabled && overlay.text.trim()) {
    drawOverlay(ctx, canvas.width, canvas.height, overlay);
  }

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
      "image/png",
    );
  });
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  o: Overlay,
) {
  const padding = (o.paddingPct / 100) * h;
  const fontSize = (o.sizePct / 100) * h;
  const maxWidth = (o.maxWidthPct / 100) * w;
  const text = o.uppercase ? o.text.toUpperCase() : o.text;
  const italic = o.italic ? "italic " : "";
  ctx.font = `${italic}${o.weight} ${fontSize}px "${o.fontFamily}", system-ui, sans-serif`;
  ctx.textBaseline = "top";

  const lines = wrapText(ctx, text, maxWidth);
  const lineHeight = fontSize * 1.1;
  const blockH = lines.length * lineHeight;

  let x = padding;
  let y = padding;
  const [vert, horiz] = o.position.split("-") as [string, string];
  if (horiz === "center") x = (w - maxWidth) / 2;
  if (horiz === "right") x = w - maxWidth - padding;
  if (vert === "middle") y = (h - blockH) / 2;
  if (vert === "bottom") y = h - blockH - padding;

  if (o.bgColor && o.bgColor !== "transparent") {
    ctx.fillStyle = o.bgColor;
    ctx.fillRect(x - padding * 0.4, y - padding * 0.3, maxWidth + padding * 0.8, blockH + padding * 0.6);
  }

  ctx.fillStyle = o.color;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const metrics = ctx.measureText(line);
    let lx = x;
    if (o.align === "center") lx = x + (maxWidth - metrics.width) / 2;
    if (o.align === "right") lx = x + maxWidth - metrics.width;
    ctx.fillText(line, lx, y + i * lineHeight);
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Image failed: ${url}`));
    img.src = url;
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

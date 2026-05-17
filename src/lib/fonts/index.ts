// Subset webfonts embedded as base64 data URIs for self-contained SVG output.
// Inter 700 (Latin + common punctuation) + Instrument Serif Italic 400.
// Subset with pyftsubset, ~37KB total woff2.
import interB64 from "./inter-700.b64?raw";
import serifB64 from "./instrument-serif-italic.b64?raw";

export const INTER_700_DATA = `data:font/woff2;base64,${interB64.trim()}`;
export const INSTRUMENT_SERIF_ITALIC_DATA = `data:font/woff2;base64,${serifB64.trim()}`;

export const EMBEDDED_FONT_CSS = `
@font-face{font-family:'Inter';font-style:normal;font-weight:700;src:url(${INTER_700_DATA}) format('woff2');}
@font-face{font-family:'Instrument Serif';font-style:italic;font-weight:400;src:url(${INSTRUMENT_SERIF_ITALIC_DATA}) format('woff2');}
`.trim();

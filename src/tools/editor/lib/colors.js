// Small colour helpers for the colour fields and the picker.
const pad = (n) => n.toString(16).padStart(2, "0");

export const SWATCHES = ["#1f1a19", "#ffffff", "#e5322d", "#f59e0b", "#2f9e6b", "#2563eb", "#ec4899"];

export function toHex({ r, g, b }) {
  return `#${pad(r)}${pad(g)}${pad(b)}`;
}

/** "#abc", "abc" or "#aabbcc" -> "#aabbcc", or null when it is not a colour. */
export function normalizeHex(text) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(text).trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return `#${h.toLowerCase()}`;
}

export function hexToRgb(hex) {
  const n = parseInt(normalizeHex(hex)?.slice(1) || "000000", 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** Good text colour (black or white) on top of a background colour. */
export function readableOn(hex) {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150 ? "#1f1a19" : "#ffffff";
}

/** Brush, line and text sizes that suit the image: bigger photos get bigger tools. */
export function sizeDefaults(w, h) {
  const long = Math.max(w, h);
  return {
    brush: Math.min(200, Math.max(4, Math.round(long / 90))),
    stroke: Math.min(40, Math.max(2, Math.round(long / 260))),
    text: Math.min(600, Math.max(14, Math.round(long / 14))),
  };
}

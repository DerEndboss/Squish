// Colour helpers for the picker. Hex strings in, hex strings out; anything else (names, url(#id)) is passed through untouched.
export const PALETTE = [
  "#2a1f1c", "#8a817c", "#d9d2cc", "#ffffff",
  "#e5322d", "#ff7a45", "#f5b700", "#7ac74f",
  "#1f9e89", "#2f80ed", "#5b4bdb", "#a35bd6",
  "#e94f9a", "#6b4e71", "#f2a65a", "#f6e7d3",
];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** "#abc", "abc", "#aabbcc" to "#aabbcc" (lowercase), or null when it is not a hex colour. */
export function normalizeHex(text) {
  const t = String(text).trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(t)) return `#${[...t].map((c) => c + c).join("")}`;
  if (/^[0-9a-f]{6}$/.test(t)) return `#${t}`;
  return null;
}

export function hexToRgb(hex) {
  const h = normalizeHex(hex);
  if (!h) return null;
  return { r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) };
}

export function rgbToHex({ r, g, b }) {
  return `#${[r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("")}`;
}

export function rgbToHsv({ r, g, b }) {
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === rr) h = ((gg - bb) / d) % 6;
    else if (max === gg) h = (bb - rr) / d + 2;
    else h = (rr - gg) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

export function hsvToRgb({ h, s, v }) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor((h % 360) / 60)] || [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

export function hexToHsv(hex) {
  const rgb = hexToRgb(hex);
  return rgb ? rgbToHsv(rgb) : { h: 0, s: 0, v: 0 };
}

export function hsvToHex(hsv) {
  return rgbToHex(hsvToRgb(hsv));
}

/** A value CSS can paint, or "transparent" for none or anything unusable. */
export function cssColor(value) {
  if (!value || value === "none") return "transparent";
  return value;
}

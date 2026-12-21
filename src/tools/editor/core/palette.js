// Reads the app's design tokens into canvas-ready colour strings, so the canvas overlays follow the theme. The CSS side
// (.ed-probe in editor.css) maps each key to a token; nothing here is a literal colour.
//   accent: selection lines and handle borders; light and dark: a pair that reads on any photo in either theme (handle
//   fill, brush ring); shade: the dim outside a crop; checkA and checkB: the transparency checkerboard; rule: the 1px
//   edge of the image.
const KEYS = ["accent", "light", "dark", "shade", "checkA", "checkB", "rule"];

let probe = null;
let cache = null;
let cacheTheme = null;

function ensureProbe(host) {
  if (probe && probe.isConnected) return probe;
  probe = document.createElement("div");
  probe.className = "ed-probe";
  probe.setAttribute("aria-hidden", "true");
  for (const k of KEYS) {
    const span = document.createElement("span");
    span.dataset.k = k;
    probe.append(span);
  }
  host.append(probe);
  return probe;
}

/** Resolved colours for the current theme. `host` is any element inside the editor root. */
export function readPalette(host) {
  const theme = document.documentElement.dataset.theme || "light";
  if (cache && cacheTheme === theme && probe?.isConnected) return cache;
  const el = ensureProbe(host);
  const out = {};
  for (const span of el.children) out[span.dataset.k] = getComputedStyle(span).color;
  cache = out;
  cacheTheme = theme;
  return out;
}

let patternCache = null;

/** The transparency checkerboard as a canvas pattern, rebuilt when the theme changes. */
export function checkerPattern(ctx, pal) {
  if (patternCache && patternCache.a === pal.checkA && patternCache.b === pal.checkB && patternCache.ctx === ctx) return patternCache.pattern;
  const cell = 8;
  const tile = document.createElement("canvas");
  tile.width = cell * 2;
  tile.height = cell * 2;
  const t = tile.getContext("2d");
  t.fillStyle = pal.checkA;
  t.fillRect(0, 0, cell * 2, cell * 2);
  t.fillStyle = pal.checkB;
  t.fillRect(0, 0, cell, cell);
  t.fillRect(cell, cell, cell, cell);
  const pattern = ctx.createPattern(tile, "repeat");
  patternCache = { a: pal.checkA, b: pal.checkB, ctx, pattern };
  return pattern;
}

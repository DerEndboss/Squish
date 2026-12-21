// Turns imagetracerjs trace data into SVG text. We write the markup ourselves (instead of the library's string builder)
// so that colours are hex, layers are merged into one path per colour, the size is the original image size, outline mode
// and background removal exist, and the output is small. Worker-safe: no DOM.
import { fmt } from "../doc/path.js";

const hex = (c) => `#${[c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;

function pointOf(seg) {
  return seg.x3 !== undefined ? { x: seg.x3, y: seg.y3 } : { x: seg.x2, y: seg.y2 };
}

function pathData(layer, path, k, digits) {
  const f = (n) => fmt(n * k, digits);
  const segs = path.segments;
  let d = `M${f(segs[0].x1)} ${f(segs[0].y1)}`;
  for (const s of segs) d += s.x3 !== undefined ? `Q${f(s.x2)} ${f(s.y2)} ${f(s.x3)} ${f(s.y3)}` : `L${f(s.x2)} ${f(s.y2)}`;
  d += "Z";
  for (const index of path.holechildren) d += holeData(layer[index], f);
  return d;
}

function holeData(hole, f) {
  const segs = hole.segments;
  const end = pointOf(segs.at(-1));
  let d = `M${f(end.x)} ${f(end.y)}`;
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i];
    d += s.x3 !== undefined ? `Q${f(s.x2)} ${f(s.y2)} ${f(s.x1)} ${f(s.y1)}` : `L${f(s.x1)} ${f(s.y1)}`;
  }
  return `${d}Z`;
}

function layerPath(layer, k, digits) {
  const parts = [];
  let nodes = 0;
  for (const path of layer) {
    if (path.isholepath || path.segments.length < 2) continue;
    parts.push(pathData(layer, path, k, digits));
    nodes += path.segments.length + path.holechildren.reduce((n, i) => n + layer[i].segments.length, 0);
  }
  return { d: parts.join(""), nodes, count: parts.length };
}

/** Palette index closest to the colour of the image corners (the likely background), or -1. */
export function backgroundIndex(palette, corner) {
  let best = -1;
  let bestD = Infinity;
  palette.forEach((c, i) => {
    const d = (c.r - corner.r) ** 2 + (c.g - corner.g) ** 2 + (c.b - corner.b) ** 2 + (c.a - corner.a) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** The most common colour among the four corner pixels of an ImageData-like object. */
export function cornerColor(img) {
  const { width: w, height: h, data } = img;
  const at = (x, y) => {
    const i = (y * w + x) * 4;
    return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] };
  };
  const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
  const key = (c) => `${c.r >> 4},${c.g >> 4},${c.b >> 4},${c.a >> 4}`;
  const counts = new Map();
  for (const c of corners) counts.set(key(c), (counts.get(key(c)) || 0) + 1);
  return corners.find((c) => counts.get(key(c)) === Math.max(...counts.values()));
}

/**
 * options: { outW, outH (SVG size), mode: "fill" | "stroke", strokeWidth, removeBg, corner }
 * Returns { svg, paths, nodes, colors }.
 */
export function buildSvg(tracedata, options) {
  const { outW, outH, mode = "fill", removeBg = false, corner = null } = options;
  const k = outW / tracedata.width;
  const digits = k > 2 ? 2 : 1;
  const drop = removeBg && corner ? backgroundIndex(tracedata.palette, corner) : -1;
  const seam = fmt(Math.max(0.5, k * 0.5), 2);
  const sw = fmt((options.strokeWidth || 1) * k, 2);
  let nodes = 0;
  let paths = 0;
  let body = "";
  tracedata.layers.forEach((layer, i) => {
    const color = tracedata.palette[i];
    if (color.a < 32 || i === drop) return;
    const made = layerPath(layer, k, digits);
    if (!made.count) return;
    nodes += made.nodes;
    paths += 1;
    const alpha = color.a < 250 ? ` opacity="${fmt(color.a / 255, 2)}"` : "";
    body +=
      mode === "stroke"
        ? `<path d="${made.d}" fill="none" stroke="${hex(color)}" stroke-width="${sw}" stroke-linejoin="round"${alpha}/>`
        : `<path d="${made.d}" fill="${hex(color)}" stroke="${hex(color)}" stroke-width="${seam}"${alpha}/>`;
  });
  const size = `width="${fmt(outW, 2)}" height="${fmt(outH, 2)}" viewBox="0 0 ${fmt(outW, 2)} ${fmt(outH, 2)}"`;
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" ${size}>${body}</svg>`, paths, nodes, colors: paths };
}

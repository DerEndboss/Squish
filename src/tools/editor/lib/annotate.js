// Editable annotations (shapes and text) kept as plain objects until they are applied to the image.
// Pure maths only: painting lives in paint.js, text widths come from a `measure(font, text)` callback.
import { dragRect, rectFromPoints } from "./geometry.js";

export const SHAPE_KINDS = ["rect", "ellipse", "line", "arrow"];
export const LINE_HEIGHT = 1.25;

/** Text fonts: one bundled family (Inter) and system stacks, so exported text matches what is shown. */
export const FONTS = [
  { id: "sans", stack: '"Inter Variable", ui-sans-serif, system-ui, sans-serif' },
  { id: "display", stack: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Inter Variable", ui-sans-serif, sans-serif' },
  { id: "serif", stack: 'Georgia, "Times New Roman", "Noto Serif", serif' },
  { id: "mono", stack: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' },
];

export function fontStack(id) {
  return (FONTS.find((f) => f.id === id) || FONTS[0]).stack;
}

export function fontShorthand(o) {
  return `${o.italic ? "italic " : ""}${o.bold ? 700 : 400} ${o.size}px ${fontStack(o.font)}`;
}

let counter = 0;
export const nextId = () => `o${(counter += 1)}`;

export function newShape(kind, x, y, style) {
  return { id: nextId(), kind, x1: x, y1: y, x2: x, y2: y, ...style };
}

export function newText(x, y, style) {
  return { id: nextId(), kind: "text", x, y, text: "", ...style };
}

export const isLineKind = (o) => o.kind === "line" || o.kind === "arrow";

export function textLines(o) {
  return String(o.text || "").split("\n");
}

/** Bounding box of an object: { x, y, w, h }. Text needs `measure`. */
export function objectBox(o, measure) {
  if (o.kind === "text") {
    const font = fontShorthand(o);
    const w = Math.max(o.size * 0.6, ...textLines(o).map((line) => measure(font, line)));
    return { x: o.x, y: o.y, w, h: textLines(o).length * o.size * LINE_HEIGHT };
  }
  return rectFromPoints(o.x1, o.y1, o.x2, o.y2);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Does a point (doc coordinates) hit the object? `tol` is a forgiving distance in doc units. */
export function hitObject(o, pt, tol, measure) {
  if (isLineKind(o)) return distToSegment(pt.x, pt.y, o.x1, o.y1, o.x2, o.y2) <= Math.max(tol, (o.width || 1) / 2 + tol / 2);
  const b = objectBox(o, measure);
  return pt.x >= b.x - tol && pt.y >= b.y - tol && pt.x <= b.x + b.w + tol && pt.y <= b.y + b.h + tol;
}

/** Handle positions for the selected object. Lines have two end points, boxes eight, text one corner. */
export function handlesOf(o, measure) {
  if (isLineKind(o)) {
    return [
      { id: "p1", x: o.x1, y: o.y1 },
      { id: "p2", x: o.x2, y: o.y2 },
    ];
  }
  const b = objectBox(o, measure);
  if (o.kind === "text") return [{ id: "se", x: b.x + b.w, y: b.y + b.h }];
  const xs = { w: b.x, "": b.x + b.w / 2, e: b.x + b.w };
  const ys = { n: b.y, "": b.y + b.h / 2, s: b.y + b.h };
  const out = [];
  for (const [hx, x] of Object.entries(xs)) {
    for (const [hy, y] of Object.entries(ys)) {
      if (hx || hy) out.push({ id: hy + hx, x, y });
    }
  }
  return out;
}

export function hitHandle(o, pt, tol, measure) {
  let best = null;
  let bestD = tol * tol;
  for (const h of handlesOf(o, measure)) {
    const d = (pt.x - h.x) ** 2 + (pt.y - h.y) ** 2;
    if (d <= bestD) {
      best = h.id;
      bestD = d;
    }
  }
  return best;
}

export function moveObject(o, dx, dy) {
  if (o.kind === "text") return { ...o, x: o.x + dx, y: o.y + dy };
  return { ...o, x1: o.x1 + dx, y1: o.y1 + dy, x2: o.x2 + dx, y2: o.y2 + dy };
}

/** Snap a line end point to the nearest multiple of 45 degrees around the start. */
export function snapAngle(x0, y0, x1, y1) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.PI / 4;
  const a = Math.round(Math.atan2(y1 - y0, x1 - x0) / step) * step;
  return { x: x0 + Math.cos(a) * len, y: y0 + Math.sin(a) * len };
}

function dragLineEnd(start, handle, pt, keep) {
  const fixed = handle === "p1" ? { x: start.x2, y: start.y2 } : { x: start.x1, y: start.y1 };
  const p = keep ? snapAngle(fixed.x, fixed.y, pt.x, pt.y) : pt;
  return handle === "p1" ? { ...start, x1: p.x, y1: p.y } : { ...start, x2: p.x, y2: p.y };
}

function dragBoxHandle(start, handle, pt, keep) {
  const b = rectFromPoints(start.x1, start.y1, start.x2, start.y2);
  const at = { w: b.x, e: b.x + b.w, n: b.y, s: b.y + b.h };
  const dx = handle.includes("w") ? pt.x - at.w : handle.includes("e") ? pt.x - at.e : 0;
  const dy = handle.includes("n") ? pt.y - at.n : handle.includes("s") ? pt.y - at.s : 0;
  const ratio = keep && handle.length === 2 ? b.w / Math.max(1, b.h) || 1 : null;
  const r = dragRect(b, handle, dx, dy, { ratio, min: 1 });
  return { ...start, x1: r.x, y1: r.y, x2: r.x + r.w, y2: r.y + r.h };
}

/**
 * Drag a handle of `start` (the object as it was when the drag began) to the point `pt`.
 * `keep` (shift) keeps a box square or snaps a line to 45 degree steps.
 */
export function dragObjectHandle(start, handle, pt, measure, keep = false) {
  if (start.kind === "text") {
    const b = objectBox(start, measure);
    const k = Math.max(0.1, (pt.x - b.x) / Math.max(1, b.w));
    return { ...start, size: Math.min(2000, Math.max(6, Math.round(start.size * k))) };
  }
  return isLineKind(start) ? dragLineEnd(start, handle, pt, keep) : dragBoxHandle(start, handle, pt, keep);
}

/** While drawing a new shape from `start` to the pointer. */
export function stretchShape(o, x0, y0, pt, keep = false) {
  if (isLineKind(o)) {
    const p = keep ? snapAngle(x0, y0, pt.x, pt.y) : pt;
    return { ...o, x1: x0, y1: y0, x2: p.x, y2: p.y };
  }
  let { x, y } = pt;
  if (keep) {
    const s = Math.max(Math.abs(x - x0), Math.abs(y - y0));
    x = x0 + Math.sign(x - x0 || 1) * s;
    y = y0 + Math.sign(y - y0 || 1) * s;
  }
  return { ...o, x1: x0, y1: y0, x2: x, y2: y };
}

/** Arrow head triangle at the end point: [tip, left, right]. */
export function arrowHead(o) {
  const angle = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
  const len = Math.min(Math.hypot(o.x2 - o.x1, o.y2 - o.y1) * 0.6, Math.max(14, o.width * 4.5));
  const spread = (28 * Math.PI) / 180;
  const wing = (a) => ({ x: o.x2 - Math.cos(a) * len, y: o.y2 - Math.sin(a) * len });
  return [{ x: o.x2, y: o.y2 }, wing(angle - spread), wing(angle + spread)];
}

/** Has the object any visible size? Used to drop accidental taps. */
export function isUsable(o, measure) {
  if (o.kind === "text") return String(o.text || "").trim().length > 0;
  if (isLineKind(o)) return Math.hypot(o.x2 - o.x1, o.y2 - o.y1) >= 3;
  const b = objectBox(o, measure);
  return b.w >= 3 && b.h >= 3;
}

/**
 * The pixel box an object covers (with room for strokes, arrow heads and slanted text), cut to the image.
 * Returns whole-pixel { x, y, w, h } or null when nothing of it is inside the image.
 */
export function overlayBox(o, measure, width, height) {
  const b = objectBox(o, measure);
  let pad = (o.width || 0) / 2 + 2;
  if (isLineKind(o)) pad = Math.max(14, (o.width || 1) * 4.5) + (o.width || 1);
  if (o.kind === "text") pad = o.size * 0.3 + 2;
  const x0 = Math.max(0, Math.floor(b.x - pad));
  const y0 = Math.max(0, Math.floor(b.y - pad));
  const x1 = Math.min(width, Math.ceil(b.x + b.w + pad));
  const y1 = Math.min(height, Math.ceil(b.y + b.h + pad));
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

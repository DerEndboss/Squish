// Pure geometry for the editor: rectangles, crop handles, straighten bounds, resize and view maths.
// Nothing here touches the DOM, so it is unit tested and shared with the tools.

export const MIN_CROP = 8;

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/** The rectangle between two corner points, always with a positive width and height. */
export function rectFromPoints(x0, y0, x1, y1) {
  return { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
}

export function insideRect(r, x, y) {
  return x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h;
}

export function roundRect(r) {
  const x = Math.round(r.x);
  const y = Math.round(r.y);
  return { x, y, w: Math.max(1, Math.round(r.x + r.w) - x), h: Math.max(1, Math.round(r.y + r.h) - y) };
}

/** Clamp a rectangle into bounds {w,h} by moving it (and shrinking it only if it is larger than the bounds). */
export function clampRectInto(r, bounds) {
  const w = Math.min(r.w, bounds.w);
  const h = Math.min(r.h, bounds.h);
  return { x: clamp(r.x, 0, bounds.w - w), y: clamp(r.y, 0, bounds.h - h), w, h };
}

/** Crop presets. `ratio` is width / height; null means free. */
export const ASPECTS = [
  { id: "free", ratio: null },
  { id: "1:1", ratio: 1 },
  { id: "4:3", ratio: 4 / 3 },
  { id: "3:2", ratio: 3 / 2 },
  { id: "16:9", ratio: 16 / 9 },
  { id: "9:16", ratio: 9 / 16 },
];

export function aspectRatioOf(id, imageRatio) {
  if (id === "original") return imageRatio;
  return ASPECTS.find((a) => a.id === id)?.ratio ?? null;
}

// ---------- rotation ----------

export function rotatePoint(px, py, cx, cy, rad) {
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = px - cx;
  const dy = py - cy;
  return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
}

const toRad = (deg) => (deg * Math.PI) / 180;

/** Is the rectangle fully inside a w x h image that is rotated by `deg` around its centre? */
export function rectInsideRotated(r, w, h, deg, eps = 0.5) {
  const corners = [
    [r.x, r.y],
    [r.x + r.w, r.y],
    [r.x, r.y + r.h],
    [r.x + r.w, r.y + r.h],
  ];
  return corners.every(([px, py]) => {
    const p = rotatePoint(px, py, w / 2, h / 2, -toRad(deg));
    return p.x >= -eps && p.y >= -eps && p.x <= w + eps && p.y <= h + eps;
  });
}

/** Largest centred rectangle of the given width/height ratio that fits inside the rotated image. */
export function largestInscribedRect(w, h, deg, ratio = null) {
  const r = ratio || w / h;
  const maxW = Math.min(w, h * r);
  const at = (s) => ({ x: w / 2 - (maxW * s) / 2, y: h / 2 - (maxW * s) / r / 2, w: maxW * s, h: (maxW * s) / r });
  let lo = 0;
  let hi = 1;
  if (rectInsideRotated(at(1), w, h, deg, 0.01)) return at(1);
  for (let i = 0; i < 40; i += 1) {
    const mid = (lo + hi) / 2;
    if (rectInsideRotated(at(mid), w, h, deg, 0.01)) lo = mid;
    else hi = mid;
  }
  return at(lo);
}

/** Size of the bounding box of a w x h image rotated by `deg`. */
export function rotatedBoundsSize(w, h, deg) {
  const a = Math.abs(toRad(deg));
  return { w: Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), h: Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a)) };
}

// ---------- rectangle dragging ----------

function ratioSize(out, corner, handle, ratio) {
  let { w, h } = out;
  if (corner) {
    if (w / ratio > h) h = w / ratio;
    else w = h * ratio;
  } else if (handle === "e" || handle === "w") {
    h = w / ratio;
  } else {
    w = h * ratio;
  }
  return { w, h };
}

function applyRatio(out, start, handle, ratio, min) {
  let { w, h } = ratioSize(out, handle.length === 2, handle, ratio);
  if (w < min) [w, h] = [min, min / ratio];
  if (h < min) [w, h] = [min * ratio, min];
  const right = start.x + start.w;
  const bottom = start.y + start.h;
  const x = handle.includes("w") ? right - w : handle.includes("e") ? start.x : start.x + start.w / 2 - w / 2;
  const y = handle.includes("n") ? bottom - h : handle.includes("s") ? start.y : start.y + start.h / 2 - h / 2;
  return { x, y, w, h };
}

/** Move one axis of a [low, high] span by `d`, keeping at least `min` between the ends. */
function dragSpan(low, high, moveLow, moveHigh, d, min) {
  let l = low + (moveLow ? d : 0);
  let h = high + (moveHigh ? d : 0);
  if (h - l < min) {
    if (moveLow) l = h - min;
    else h = l + min;
  }
  return [l, h];
}

/**
 * Resize a rectangle by dragging one of its handles ("nw", "n", "ne", "e", "se", "s", "sw", "w") by (dx, dy).
 * With a ratio the opposite corner or edge stays fixed. No bounds here: see constrainRect.
 */
export function dragRect(r, handle, dx, dy, { ratio = null, min = MIN_CROP } = {}) {
  const [l, rt] = dragSpan(r.x, r.x + r.w, handle.includes("w"), handle.includes("e"), dx, min);
  const [t, b] = dragSpan(r.y, r.y + r.h, handle.includes("n"), handle.includes("s"), dy, min);
  const out = { x: l, y: t, w: rt - l, h: b - t };
  return ratio ? applyRatio(out, r, handle, ratio, min) : out;
}

const lerp = (a, b, t) => a + (b - a) * t;

/** If `next` is not valid, slide back along the line from the valid `prev` to the farthest valid rectangle. */
export function constrainRect(prev, next, isValid) {
  if (isValid(next)) return next;
  let lo = 0;
  let hi = 1;
  const mix = (t) => ({ x: lerp(prev.x, next.x, t), y: lerp(prev.y, next.y, t), w: lerp(prev.w, next.w, t), h: lerp(prev.h, next.h, t) });
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if (isValid(mix(mid))) lo = mid;
    else hi = mid;
  }
  return mix(lo);
}

/** Fit a rectangle to a ratio, keeping its centre and staying as large as possible inside it. */
export function fitRectToRatio(r, ratio) {
  if (!ratio) return r;
  let w = r.w;
  let h = w / ratio;
  if (h > r.h) {
    h = r.h;
    w = h * ratio;
  }
  return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h };
}

/** The handle under a point (doc coordinates) or "move" inside the box, or null. `tol` is in doc units. */
export function hitRectHandle(r, px, py, tol) {
  const xs = [["w", r.x], ["", r.x + r.w / 2], ["e", r.x + r.w]];
  const ys = [["n", r.y], ["", r.y + r.h / 2], ["s", r.y + r.h]];
  let best = null;
  let bestD = tol * tol;
  for (const [hx, x] of xs) {
    for (const [hy, y] of ys) {
      const name = hy + hx;
      if (!name) continue;
      const d = (px - x) ** 2 + (py - y) ** 2;
      if (d <= bestD) {
        best = name;
        bestD = d;
      }
    }
  }
  if (best) return best;
  return insideRect(r, px, py) ? "move" : null;
}

// ---------- resize ----------

/** New size when one side is typed: the other follows when the aspect ratio is locked. */
export function resizeFrom(w, h, side, value, lock) {
  const v = Math.max(1, Math.round(Number(value) || 1));
  if (side === "w") return { w: v, h: lock ? Math.max(1, Math.round((v * h) / w)) : h };
  return { w: lock ? Math.max(1, Math.round((v * w) / h)) : w, h: v };
}

export function percentDims(w, h, pct) {
  const f = Math.max(0.01, Number(pct) || 100) / 100;
  return { w: Math.max(1, Math.round(w * f)), h: Math.max(1, Math.round(h * f)) };
}

/** Scale a size down so it stays within a pixel budget. */
export function limitPixels(w, h, maxPixels) {
  if (w * h <= maxPixels) return { w, h };
  const f = Math.sqrt(maxPixels / (w * h));
  return { w: Math.max(1, Math.floor(w * f)), h: Math.max(1, Math.floor(h * f)) };
}

/** Sizes to step through when shrinking: halve until the last step is less than 2x away, then the target. */
export function downscaleSteps(w, h, tw, th) {
  const steps = [];
  let cw = w;
  let ch = h;
  while (cw / 2 >= tw && ch / 2 >= th) {
    cw = Math.round(cw / 2);
    ch = Math.round(ch / 2);
    steps.push({ w: cw, h: ch });
  }
  if (cw !== tw || ch !== th) steps.push({ w: tw, h: th });
  return steps;
}

// ---------- view ----------

export const MIN_ZOOM = 0.02;
export const MAX_ZOOM = 32;

/** View is { zoom, x, y }: a document point d is shown at d * zoom + (x, y). */
export function fitView(vw, vh, dw, dh, pad = 24, cap = 1) {
  const zoom = clamp(Math.min((vw - pad * 2) / dw, (vh - pad * 2) / dh), MIN_ZOOM, cap);
  return { zoom, x: (vw - dw * zoom) / 2, y: (vh - dh * zoom) / 2 };
}

export function zoomAt(view, nextZoom, sx, sy) {
  const zoom = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
  const dx = (sx - view.x) / view.zoom;
  const dy = (sy - view.y) / view.zoom;
  return { zoom, x: sx - dx * zoom, y: sy - dy * zoom };
}

/** Keep at least `keep` screen pixels of the image inside the viewport so it cannot be lost off-screen. */
export function clampView(view, vw, vh, dw, dh, keep = 80) {
  const iw = dw * view.zoom;
  const ih = dh * view.zoom;
  const kx = Math.min(keep, iw, vw);
  const ky = Math.min(keep, ih, vh);
  return { ...view, x: clamp(view.x, kx - iw, vw - kx), y: clamp(view.y, ky - ih, vh - ky) };
}

export function toDoc(view, sx, sy) {
  return { x: (sx - view.x) / view.zoom, y: (sy - view.y) / view.zoom };
}

export function toScreen(view, dx, dy) {
  return { x: dx * view.zoom + view.x, y: dy * view.zoom + view.y };
}

// ---------- canvas matrices [a, b, c, d, e, f] ----------

/** Rotate a w x h image by a quarter turn: dir 1 is clockwise. The result is h x w. */
export function quarterTurnMatrix(w, h, dir) {
  return dir > 0 ? [0, 1, -1, 0, h, 0] : [0, -1, 1, 0, 0, w];
}

export function flipMatrix(w, h, axis) {
  return axis === "h" ? [-1, 0, 0, 1, w, 0] : [1, 0, 0, -1, 0, h];
}

/** Draw the image rotated by `deg` around its centre, shifted so that rect {x, y} becomes the origin. */
export function cropMatrix(rect, deg, w, h) {
  const a = toRad(deg);
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const cx = w / 2;
  const cy = h / 2;
  return [cos, sin, -sin, cos, cx - cx * cos + cy * sin - rect.x, cy - cx * sin - cy * cos - rect.y];
}

/** Apply a matrix to a point (for tests and previews). */
export function applyMatrix(m, x, y) {
  return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] };
}

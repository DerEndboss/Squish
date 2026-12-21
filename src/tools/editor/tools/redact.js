// Hide a region: drag a rectangle over a face or a plate, then pixelate it, blur it or cover it with a solid colour.
import { MIN_CROP, clampRectInto, constrainRect, dragRect, hitRectHandle, rectFromPoints, roundRect, toScreen } from "../lib/geometry.js";
import { paintHandle, strokeMarquee } from "../lib/paint.js";

export const paintsHover = false;
const CURSORS = { nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize", n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize", move: "move" };

export function init() {
  return { rect: null, mode: "pixelate", strength: 60, color: "#000000", drag: null };
}

export function enter(ed) {
  ed.ensureFx().catch(() => {});
}

export function steps(ed) {
  const s = ed.s;
  if (!s.rect || s.rect.w < 2 || s.rect.h < 2) return [];
  return [{ op: "region", mode: s.mode, strength: s.strength, color: s.color, rect: roundRect(s.rect) }];
}

export function isChanged(ed) {
  return steps(ed).length > 0;
}

export function cursorAt(ed, pt) {
  const s = ed.s;
  const h = s.rect ? hitRectHandle(s.rect, pt.x, pt.y, 24 / ed.view.zoom) : null;
  return h ? CURSORS[h] : "crosshair";
}

export function pointerDown(ed, pt) {
  const s = ed.s;
  const handle = s.rect ? hitRectHandle(s.rect, pt.x, pt.y, (pt.touch ? 30 : 22) / ed.view.zoom) : null;
  s.drag = handle ? { handle, start: s.rect, x: pt.x, y: pt.y } : { handle: "new", x: pt.x, y: pt.y };
  return true;
}

function bounded(ed, r) {
  return clampRectInto(r, { w: ed.doc.width, h: ed.doc.height });
}

export function pointerMove(ed, pt) {
  const s = ed.s;
  const d = s.drag;
  if (!d) return;
  const inside = (r) => r.x >= -0.01 && r.y >= -0.01 && r.x + r.w <= ed.doc.width + 0.01 && r.y + r.h <= ed.doc.height + 0.01 && r.w >= 1 && r.h >= 1;
  if (d.handle === "new") {
    const clampX = Math.min(ed.doc.width, Math.max(0, pt.x));
    const clampY = Math.min(ed.doc.height, Math.max(0, pt.y));
    s.rect = rectFromPoints(Math.min(ed.doc.width, Math.max(0, d.x)), Math.min(ed.doc.height, Math.max(0, d.y)), clampX, clampY);
  } else if (d.handle === "move") {
    s.rect = bounded(ed, { ...d.start, x: d.start.x + pt.x - d.x, y: d.start.y + pt.y - d.y });
  } else {
    s.rect = constrainRect(s.rect, dragRect(d.start, d.handle, pt.x - d.x, pt.y - d.y, { min: MIN_CROP / 2 }), inside);
  }
  ed.emit();
  ed.requestPreview();
}

export function pointerUp(ed) {
  const s = ed.s;
  if (!s) return;
  s.drag = null;
  if (s.rect && (s.rect.w < 4 || s.rect.h < 4)) {
    s.rect = null;
    ed.requestPreview();
  }
  ed.emit();
}

export function pointerCancel(ed) {
  pointerUp(ed);
}

export function setOption(ed, patch) {
  Object.assign(ed.s, patch);
  ed.emit();
  ed.requestPreview();
}

export function reset(ed) {
  ed.s.rect = null;
  ed.requestPreview();
  ed.emit();
}

export async function apply(ed) {
  await ed.applySteps(steps(ed), "Hide a region");
}

export function paint(ed, ctx, pal) {
  const r = ed.s?.rect;
  if (!r) return;
  const a = toScreen(ed.view, r.x, r.y);
  const b = toScreen(ed.view, r.x + r.w, r.y + r.h);
  strokeMarquee(ctx, pal, a.x, a.y, b.x - a.x, b.y - a.y);
  const xs = [a.x, (a.x + b.x) / 2, b.x];
  const ys = [a.y, (a.y + b.y) / 2, b.y];
  xs.forEach((x, i) =>
    ys.forEach((y, j) => {
      if ((i === 1 && j === 1) || ((i === 1 || j === 1) && (b.x - a.x < 90 || b.y - a.y < 90))) return;
      paintHandle(ctx, pal, x, y, i === 1 || j === 1 ? 6 : 8);
    }),
  );
}

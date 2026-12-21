// Brush and eraser. A stroke is drawn live as one path over the image and baked into the image when it ends.
import { toHex } from "../lib/colors.js";

export const paintsHover = true;

export function init() {
  return { stroke: null };
}

export function cursorAt() {
  return "crosshair";
}

export function pointerDown(ed, pt) {
  const s = ed.s;
  if (pt.alt) {
    const c = ed.sampleColor(pt.x, pt.y);
    if (c) {
      ed.prefs.color = toHex(c);
      ed.emit();
    }
    return true;
  }
  const { size, opacity, erase } = ed.prefs.draw;
  s.stroke = { points: [{ x: pt.x, y: pt.y }], size, opacity, erase, color: ed.prefs.color };
  ed.live.strokes = [s.stroke];
  ed.renderSoon();
  return true;
}

export function pointerMove(ed, pt) {
  const op = ed.s.stroke;
  if (!op) return;
  const last = op.points.at(-1);
  if (Math.hypot(pt.x - last.x, pt.y - last.y) * ed.view.zoom < 1.2) return;
  op.points.push({ x: pt.x, y: pt.y });
  ed.renderSoon();
}

export function pointerCancel(ed) {
  if (!ed.s) return;
  ed.s.stroke = null;
  ed.live.strokes = [];
  ed.renderSoon();
}

export async function pointerUp(ed) {
  const op = ed.s?.stroke;
  if (!op) return;
  ed.s.stroke = null;
  const { width, height } = ed.doc;
  await ed.compose({ width, height, strokes: [op] }, op.erase ? "Erase" : "Draw");
  ed.live.strokes = [];
  ed.renderSoon();
}

export function paint(ed, ctx, pal) {
  const h = ed.hover;
  if (!h || ed.busy || h.touch) return;
  const r = Math.max(2, (ed.prefs.draw.size * ed.view.zoom) / 2);
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = pal.light;
  ctx.beginPath();
  ctx.arc(h.sx, h.sy, r + 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = pal.dark;
  ctx.beginPath();
  ctx.arc(h.sx, h.sy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

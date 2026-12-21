// Eyedropper: read the colour under the pointer and offer it as the drawing colour.
import { toHex } from "../lib/colors.js";

export const paintsHover = true;

export function init() {
  return { color: null, rgb: null, at: null };
}

export function cursorAt() {
  return "crosshair";
}

function sample(ed, pt) {
  const c = ed.sampleColor(pt.x, pt.y);
  if (!c) return;
  ed.s.rgb = c;
  ed.s.color = toHex(c);
  ed.s.at = { x: Math.floor(pt.x), y: Math.floor(pt.y) };
  ed.emit();
}

export function pointerDown(ed, pt) {
  sample(ed, pt);
  return true;
}

export function pointerMove(ed, pt) {
  sample(ed, pt);
}

export function adoptColor(ed) {
  if (!ed.s?.color) return;
  ed.prefs.color = ed.s.color;
  ed.emit();
}

export function paint(ed, ctx, pal) {
  const h = ed.hover;
  const s = ed.s;
  if (!h || !s?.color || h.touch) return;
  ctx.save();
  ctx.fillStyle = s.color;
  ctx.strokeStyle = pal.light;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(h.sx + 22, h.sy - 22, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = pal.dark;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

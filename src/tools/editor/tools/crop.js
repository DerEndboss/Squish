// Crop, straighten and aspect presets. The crop rectangle lives in document pixels; with a straighten angle the image
// is drawn rotated and the rectangle must stay inside it.
import {
  ASPECTS,
  MIN_CROP,
  aspectRatioOf,
  clampRectInto,
  constrainRect,
  cropMatrix,
  dragRect,
  fitRectToRatio,
  hitRectHandle,
  largestInscribedRect,
  rectInsideRotated,
  roundRect,
  toScreen,
} from "../lib/geometry.js";
import { paintHandle, strokeMarquee } from "../lib/paint.js";

export { ASPECTS };
export const paintsHover = false;

const CURSORS = { nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize", n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize", move: "move" };

const fullRect = (ed) => ({ x: 0, y: 0, w: ed.doc.width, h: ed.doc.height });
const validator = (ed, angle) => (r) => r.w >= MIN_CROP - 0.01 && r.h >= MIN_CROP - 0.01 && rectInsideRotated(r, ed.doc.width, ed.doc.height, angle);

export function init(ed) {
  return { rect: fullRect(ed), angle: 0, aspect: "free", ratio: null, drag: null };
}

export function changed(ed) {
  const s = ed.s;
  const f = fullRect(ed);
  return Boolean(s) && (s.angle !== 0 || s.rect.x !== f.x || s.rect.y !== f.y || s.rect.w !== f.w || s.rect.h !== f.h);
}

function drawRotated(ed, ctx) {
  const r = ed.docRect();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.save();
  ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
  ctx.rotate((ed.s.angle * Math.PI) / 180);
  ctx.drawImage(ed.doc.bitmap, -r.w / 2, -r.h / 2, r.w, r.h);
  ctx.restore();
}

export function cursorAt(ed, pt) {
  const h = hitRectHandle(ed.s.rect, pt.x, pt.y, 26 / ed.view.zoom);
  return h ? CURSORS[h] : "";
}

export function pointerDown(ed, pt) {
  const s = ed.s;
  const handle = hitRectHandle(s.rect, pt.x, pt.y, (pt.touch ? 30 : 22) / ed.view.zoom);
  if (!handle) return false;
  s.drag = { handle, start: s.rect, x: pt.x, y: pt.y };
  return true;
}

function movedRect(ed, d, dx, dy) {
  const s = ed.s;
  if (d.handle !== "move") return dragRect(d.start, d.handle, dx, dy, { ratio: s.ratio });
  const next = { ...d.start, x: d.start.x + dx, y: d.start.y + dy };
  return s.angle === 0 ? clampRectInto(next, { w: ed.doc.width, h: ed.doc.height }) : next;
}

export function pointerMove(ed, pt) {
  const s = ed.s;
  const d = s.drag;
  if (!d) return;
  s.rect = constrainRect(s.rect, movedRect(ed, d, pt.x - d.x, pt.y - d.y), validator(ed, s.angle));
  ed.emit();
}

export function pointerUp(ed) {
  if (ed.s) ed.s.drag = null;
}

export function pointerCancel(ed) {
  pointerUp(ed);
}

export function nudge(ed, e) {
  const s = ed.s;
  const step = e.shiftKey ? 10 : 1;
  const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
  const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
  s.rect = constrainRect(s.rect, { ...s.rect, x: s.rect.x + dx, y: s.rect.y + dy }, validator(ed, s.angle));
  ed.emit();
  return true;
}

// ---------- panel commands ----------

/** The largest rectangle with this ratio that fits the current frame. */
function refit(ed, ratio) {
  const s = ed.s;
  const { width: w, height: h } = ed.doc;
  const candidate = ratio ? fitRectToRatio(s.rect, ratio) : s.rect;
  s.rect = validator(ed, s.angle)(candidate) ? candidate : largestInscribedRect(w, h, s.angle, ratio || s.rect.w / s.rect.h);
}

export function setAspect(ed, id) {
  const s = ed.s;
  s.aspect = id;
  s.ratio = aspectRatioOf(id, ed.doc.width / ed.doc.height);
  refit(ed, s.ratio);
  ed.emit();
}

export function swapOrientation(ed) {
  const s = ed.s;
  if (s.ratio) {
    s.ratio = 1 / s.ratio;
    refit(ed, s.ratio);
  } else {
    s.rect = fitRectToRatio(s.rect, s.rect.h / s.rect.w);
  }
  ed.emit();
}

export function setAngle(ed, angle) {
  const s = ed.s;
  s.angle = angle;
  ed.live.drawBase = angle ? drawRotated : null;
  if (!validator(ed, angle)(s.rect)) {
    s.rect = largestInscribedRect(ed.doc.width, ed.doc.height, angle, s.ratio || s.rect.w / s.rect.h);
  }
  ed.emit();
}

/** Typed width or height: resize around the centre, within the frame. */
export function setSize(ed, side, value) {
  const s = ed.s;
  const v = Math.max(MIN_CROP, Number(value) || MIN_CROP);
  const cx = s.rect.x + s.rect.w / 2;
  const cy = s.rect.y + s.rect.h / 2;
  let w = side === "w" ? v : s.rect.w;
  let h = side === "h" ? v : s.rect.h;
  if (s.ratio) {
    if (side === "w") h = w / s.ratio;
    else w = h * s.ratio;
  }
  const next = { x: cx - w / 2, y: cy - h / 2, w, h };
  const ok = validator(ed, s.angle);
  s.rect = ok(next) ? next : constrainRect(s.rect, next, ok);
  ed.emit();
}

export function reset(ed) {
  ed.refreshTool();
}

export async function apply(ed) {
  const s = ed.s;
  if (!changed(ed)) return;
  const r = roundRect(s.rect);
  await ed.compose({ width: r.w, height: r.h, matrix: cropMatrix(r, s.angle, ed.doc.width, ed.doc.height) }, "Crop");
}

// ---------- overlay ----------

function rectOnScreen(ed, r) {
  const a = toScreen(ed.view, r.x, r.y);
  const b = toScreen(ed.view, r.x + r.w, r.y + r.h);
  return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
}

/** Dim everything outside the crop. Straight, only the image is dimmed so the surround keeps its own colour; a rotated image can reach past its upright box, so then the whole view is. */
function paintDim(ctx, ed, c) {
  const r = ed.s.angle ? { x: 0, y: 0, w: ed.vp.w, h: ed.vp.h } : ed.docRect();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.rect(c.x, c.y, c.w, c.h);
  ctx.fill("evenodd");
}

function paintGuides(ctx, c, pal) {
  ctx.strokeStyle = pal.light;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  for (let i = 1; i < 3; i += 1) {
    const gx = Math.round(c.x + (c.w * i) / 3) + 0.5;
    const gy = Math.round(c.y + (c.h * i) / 3) + 0.5;
    ctx.moveTo(gx, c.y);
    ctx.lineTo(gx, c.y + c.h);
    ctx.moveTo(c.x, gy);
    ctx.lineTo(c.x + c.w, gy);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  strokeMarquee(ctx, pal, c.x, c.y, c.w, c.h);
}

function paintHandles(ctx, c, pal) {
  const xs = [c.x, c.x + c.w / 2, c.x + c.w];
  const ys = [c.y, c.y + c.h / 2, c.y + c.h];
  xs.forEach((x, i) => {
    ys.forEach((y, j) => {
      if (i === 1 && j === 1) return;
      const edge = i === 1 || j === 1;
      if (edge && (c.w < 90 || c.h < 90)) return;
      paintHandle(ctx, pal, x, y, edge ? 6 : 8);
    });
  });
}

export function paint(ed, ctx, pal) {
  const s = ed.s;
  if (!s) return;
  const c = rectOnScreen(ed, s.rect);
  ctx.save();
  ctx.fillStyle = pal.shade;
  paintDim(ctx, ed, c);
  paintGuides(ctx, c, pal);
  paintHandles(ctx, c, pal);
  ctx.restore();
}

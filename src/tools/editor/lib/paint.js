// Canvas painters shared by the live overlay and the final commit. They only draw; the maths is in annotate.js.
import { arrowHead, fontShorthand, isLineKind, LINE_HEIGHT, textLines } from "./annotate.js";

/** A canvas that works on the main thread and in tests that stub it: OffscreenCanvas when there is one. */
export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

let scratch = null;

/** Text width in document pixels for a CSS font shorthand. */
export function measureText(font, text) {
  scratch ||= makeCanvas(8, 8).getContext("2d");
  scratch.font = font;
  return scratch.measureText(text).width;
}

/** A selection box that reads on any picture: a 1px accent line over a faint dark halo. Coordinates are shifted by half a
 *  pixel so the line stays one crisp pixel wide. */
export function strokeMarquee(ctx, pal, x, y, w, h) {
  ctx.save();
  ctx.setLineDash([]);
  ctx.lineJoin = "miter";
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 3;
  ctx.strokeStyle = pal.dark;
  ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
  ctx.strokeStyle = pal.accent;
  ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
  ctx.restore();
}

/** A square selection handle: a light fill with a 1px accent border, centred on (x, y). */
export function paintHandle(ctx, pal, x, y, size = 8) {
  const left = Math.round(x - size / 2) + 0.5;
  const top = Math.round(y - size / 2) + 0.5;
  ctx.save();
  ctx.fillStyle = pal.light;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1;
  ctx.fillRect(left, top, size, size);
  ctx.strokeRect(left, top, size, size);
  ctx.restore();
}

function pathBox(ctx, o) {
  const x = Math.min(o.x1, o.x2);
  const y = Math.min(o.y1, o.y2);
  return { x, y, w: Math.abs(o.x2 - o.x1), h: Math.abs(o.y2 - o.y1) };
}

function paintBox(ctx, o) {
  const b = pathBox(ctx, o);
  ctx.beginPath();
  if (o.kind === "ellipse") ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, Math.PI * 2);
  else ctx.rect(b.x, b.y, b.w, b.h);
  if (o.fill) {
    ctx.fillStyle = o.fill;
    ctx.fill();
  }
  if (o.stroke && o.width > 0) {
    ctx.strokeStyle = o.stroke;
    ctx.lineWidth = o.width;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}

function paintLine(ctx, o) {
  ctx.strokeStyle = o.stroke;
  ctx.fillStyle = o.stroke;
  ctx.lineWidth = o.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  let end = { x: o.x2, y: o.y2 };
  const head = o.kind === "arrow" ? arrowHead(o) : null;
  if (head) end = { x: (head[1].x + head[2].x) / 2, y: (head[1].y + head[2].y) / 2 };
  ctx.beginPath();
  ctx.moveTo(o.x1, o.y1);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  if (!head) return;
  ctx.beginPath();
  ctx.moveTo(head[0].x, head[0].y);
  ctx.lineTo(head[1].x, head[1].y);
  ctx.lineTo(head[2].x, head[2].y);
  ctx.closePath();
  ctx.fill();
}

function paintText(ctx, o) {
  ctx.font = fontShorthand(o);
  ctx.fillStyle = o.color;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  textLines(o).forEach((line, i) => ctx.fillText(line, o.x, o.y + i * o.size * LINE_HEIGHT + (o.size * (LINE_HEIGHT - 1)) / 2));
}

export function paintObject(ctx, o) {
  ctx.save();
  if (o.kind === "text") paintText(ctx, o);
  else if (isLineKind(o)) paintLine(ctx, o);
  else paintBox(ctx, o);
  ctx.restore();
}

export function paintObjects(ctx, list, skipId = null) {
  for (const o of list) if (o.id !== skipId) paintObject(ctx, o);
}

/** One brush or eraser stroke: a single path, so the opacity never builds up where the stroke crosses itself. */
export function paintStroke(ctx, op) {
  const pts = op.points;
  if (!pts.length) return;
  ctx.save();
  ctx.globalAlpha = op.opacity;
  ctx.globalCompositeOperation = op.erase ? "destination-out" : "source-over";
  ctx.strokeStyle = op.color;
  ctx.fillStyle = op.color;
  ctx.lineWidth = op.size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, op.size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i += 1) {
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
    }
    ctx.lineTo(pts.at(-1).x, pts.at(-1).y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Bounding box of a stroke, grown by its brush size. */
export function strokeBounds(op) {
  const xs = op.points.map((p) => p.x);
  const ys = op.points.map((p) => p.y);
  const pad = op.size / 2 + 2;
  return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 };
}

/** PNG blob of a canvas (OffscreenCanvas or a regular one). */
export function canvasToBlob(canvas, type = "image/png") {
  if (canvas.convertToBlob) return canvas.convertToBlob({ type });
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode the image"))), type));
}

// Shapes and text share one engine: objects stay editable (move, resize, restyle, retype) until the user applies
// them or leaves the tool, then they are painted into the image as one history step.
import {
  dragObjectHandle,
  fontShorthand,
  handlesOf,
  hitHandle,
  hitObject,
  isUsable,
  moveObject,
  newShape,
  newText,
  objectBox,
  overlayBox,
  stretchShape,
} from "../lib/annotate.js";
import { makeCanvas, measureText, paintHandle, paintObject, paintObjects, strokeMarquee } from "../lib/paint.js";

export const session = "annotate";
export const paintsHover = true;

export function init() {
  return { objects: [], selected: null, editing: null, drag: null };
}

export const boxOf = (o) => objectBox(o, measureText);
const selectedOf = (s) => s.objects.find((o) => o.id === s.selected) || null;
export const selectedObject = (ed) => (ed.s ? selectedOf(ed.s) : null);

function replace(s, obj) {
  s.objects = s.objects.map((o) => (o.id === obj.id ? obj : o));
}

function shapeStyle(ed) {
  const { fill, width } = ed.prefs.shape;
  return { stroke: ed.prefs.color, fill, width };
}

function textStyle(ed) {
  const t = ed.prefs.text;
  return { font: t.font, size: t.size, bold: t.bold, italic: t.italic, color: ed.prefs.color };
}

/** Load the font a text object uses (bundled families load lazily) and redraw when it is ready. */
export function ensureFont(ed, o) {
  if (o.kind !== "text" || !document.fonts?.load) return Promise.resolve();
  return document.fonts.load(fontShorthand(o), o.text || "Ag").then(
    () => ed.renderSoon(),
    () => {},
  );
}

/** Copy the style of an object into the panel preferences, so the panel shows what is selected. */
function adoptStyle(ed, o) {
  const p = ed.prefs;
  if (o.kind === "text") {
    p.color = o.color;
    p.text = { font: o.font, size: o.size, bold: o.bold, italic: o.italic };
  } else {
    p.color = o.stroke;
    p.shape = { kind: o.kind, fill: o.fill, width: o.width };
  }
}

export function cursorAt(ed, pt) {
  const s = ed.s;
  const tol = 14 / ed.view.zoom;
  const sel = selectedOf(s);
  if (sel && hitHandle(sel, pt, tol, measureText)) return "pointer";
  if (s.objects.some((o) => hitObject(o, pt, tol * 0.6, measureText))) return "move";
  return ed.tool === "text" ? "text" : "crosshair";
}

export function startEdit(ed, id) {
  ed.s.editing = id;
  ed.s.selected = id;
  const o = ed.s.objects.find((x) => x.id === id);
  if (o) ensureFont(ed, o);
  ed.emit();
}

/** Stop typing; an empty text box is thrown away. */
export function endEdit(ed) {
  const s = ed.s;
  if (!s || !s.editing) return;
  const o = s.objects.find((x) => x.id === s.editing);
  s.editing = null;
  if (o && !isUsable(o, measureText)) {
    s.objects = s.objects.filter((x) => x.id !== o.id);
    if (s.selected === o.id) s.selected = null;
  }
  ed.emit();
}

export function setText(ed, value) {
  const s = ed.s;
  const o = s.objects.find((x) => x.id === (s.editing || s.selected) && x.kind === "text");
  if (!o) return;
  replace(s, { ...o, text: value });
  ed.emit();
}

function createAt(ed, pt) {
  const s = ed.s;
  if (ed.tool === "text") {
    const o = newText(pt.x, pt.y, textStyle(ed));
    s.objects = [...s.objects, o];
    s.drag = { mode: "text-new" };
    startEdit(ed, o.id);
    return true;
  }
  const o = newShape(ed.prefs.shape.kind, pt.x, pt.y, shapeStyle(ed));
  s.objects = [...s.objects, o];
  s.selected = o.id;
  s.drag = { mode: "create", x0: pt.x, y0: pt.y };
  ed.emit();
  return true;
}

export function pointerDown(ed, pt) {
  const s = ed.s;
  const tol = (pt.touch ? 26 : 14) / ed.view.zoom;
  if (s.editing) endEdit(ed);
  const sel = selectedOf(s);
  const handle = sel ? hitHandle(sel, pt, tol, measureText) : null;
  if (sel && handle) {
    s.drag = { mode: "handle", handle, start: sel };
    return true;
  }
  const hit = [...s.objects].reverse().find((o) => hitObject(o, pt, tol * 0.6, measureText));
  if (hit) {
    s.drag = { mode: "move", start: hit, x: pt.x, y: pt.y, moved: false, wasSelected: s.selected === hit.id };
    s.selected = hit.id;
    adoptStyle(ed, hit);
    ed.emit();
    return true;
  }
  s.selected = null;
  return createAt(ed, pt);
}

function dragged(ed, d, pt) {
  const s = ed.s;
  if (d.mode === "create") return stretchShape(selectedOf(s), d.x0, d.y0, pt, pt.shift);
  if (d.mode === "move") return moveObject(d.start, pt.x - d.x, pt.y - d.y);
  return dragObjectHandle(d.start, d.handle, pt, measureText, pt.shift);
}

export function pointerMove(ed, pt) {
  const s = ed.s;
  const d = s.drag;
  if (!d || d.mode === "text-new") return;
  if (d.mode === "move") d.moved = d.moved || Math.hypot(pt.x - d.x, pt.y - d.y) * ed.view.zoom > 3;
  replace(s, dragged(ed, d, pt));
  ed.emit();
}

function dropIfTiny(s, o) {
  s.objects = s.objects.filter((x) => x.id !== o.id);
  s.selected = null;
}

export function pointerUp(ed) {
  const s = ed.s;
  const d = s?.drag;
  if (!d) return;
  s.drag = null;
  const o = selectedOf(s);
  if (d.mode === "create" && o && !isUsable(o, measureText)) dropIfTiny(s, o);
  if (isTapOnSelectedText(d, o)) startEdit(ed, o.id);
  else ed.emit();
}

const isTapOnSelectedText = (d, o) => d.mode === "move" && !d.moved && d.wasSelected && o?.kind === "text";

export function pointerCancel(ed) {
  if (ed.s) ed.s.drag = null;
}

export function doubleClick(ed, pt) {
  const hit = [...ed.s.objects].reverse().find((o) => o.kind === "text" && hitObject(o, pt, 6 / ed.view.zoom, measureText));
  if (hit) startEdit(ed, hit.id);
}

/** Add an object in the middle of the image without a pointer (keyboard and screen reader users, and phones). */
export function addAtCenter(ed) {
  const s = ed.s;
  const { width: w, height: h } = ed.doc;
  const unit = Math.min(w, h) / 5;
  if (ed.tool === "text") {
    const size = ed.prefs.text.size;
    const o = newText(w / 2 - size * 2, h / 2 - size / 2, textStyle(ed));
    s.objects = [...s.objects, o];
    startEdit(ed, o.id);
    return;
  }
  const base = newShape(ed.prefs.shape.kind, w / 2 - unit, h / 2 - unit * 0.7, shapeStyle(ed));
  const line = base.kind === "line" || base.kind === "arrow";
  const o = { ...base, x2: w / 2 + unit, y2: line ? h / 2 - unit * 0.7 : h / 2 + unit * 0.7, y1: line ? h / 2 + unit * 0.7 : base.y1 };
  s.objects = [...s.objects, o];
  s.selected = o.id;
  ed.emit();
}

export function remove(ed) {
  const s = ed.s;
  if (!s || s.editing || !s.selected) return;
  s.objects = s.objects.filter((o) => o.id !== s.selected);
  s.selected = null;
  ed.emit();
}

export function nudge(ed, e) {
  const s = ed.s;
  const o = selectedOf(s);
  if (!o || s.editing) return false;
  const step = e.shiftKey ? 10 : 1;
  const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
  const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
  replace(s, moveObject(o, dx, dy));
  ed.emit();
  return true;
}

/** Undo removes the newest pending object before it touches the image history. */
export async function undo(ed) {
  const s = ed.s;
  if (!s || !s.objects.length) return false;
  s.editing = null;
  s.objects = s.objects.slice(0, -1);
  s.selected = null;
  ed.emit();
  return true;
}

export function cancel(ed) {
  const s = ed.s;
  if (!s) return true;
  s.objects = [];
  s.selected = null;
  s.editing = null;
  s.drag = null;
  ed.emit();
  return true;
}

// ---------- panel commands ----------

export function setColor(ed, hex) {
  ed.prefs.color = hex;
  const o = selectedObject(ed);
  if (o) replace(ed.s, o.kind === "text" ? { ...o, color: hex } : { ...o, stroke: hex });
  ed.emit();
}

export function setShape(ed, patch) {
  ed.prefs.shape = { ...ed.prefs.shape, ...patch };
  const o = selectedObject(ed);
  const { kind: _kind, ...style } = patch;
  if (o && o.kind !== "text") replace(ed.s, { ...o, ...style });
  ed.emit();
}

export function setTextStyle(ed, patch) {
  ed.prefs.text = { ...ed.prefs.text, ...patch };
  const o = selectedObject(ed);
  if (o?.kind === "text") {
    const next = { ...o, ...patch };
    replace(ed.s, next);
    ensureFont(ed, next);
  }
  ed.emit();
}

export async function apply(ed) {
  await commit(ed);
}

export const flush = apply;

export async function leave(ed, { commit: doCommit, keep }) {
  if (keep || !doCommit) return;
  await commit(ed);
}

/** Paint one object onto its own small bitmap; the worker lays these over the image in order. */
async function overlayOf(o, doc) {
  const box = overlayBox(o, measureText, doc.width, doc.height);
  if (!box) return null;
  const canvas = makeCanvas(box.w, box.h);
  const ctx = canvas.getContext("2d");
  ctx.translate(-box.x, -box.y);
  paintObject(ctx, o);
  return { bitmap: await createImageBitmap(canvas), x: box.x, y: box.y };
}

async function commit(ed) {
  const s = ed.s;
  if (!s) return;
  s.editing = null;
  const list = s.objects.filter((o) => isUsable(o, measureText));
  if (!list.length) {
    s.objects = [];
    s.selected = null;
    ed.emit();
    return;
  }
  await Promise.all(list.map((o) => ensureFont(ed, o)));
  const doc = ed.doc;
  const label = list.every((o) => o.kind === "text") ? "Text" : "Shapes";
  const images = (await Promise.all(list.map((o) => overlayOf(o, doc)))).filter(Boolean);
  await ed.compose({ width: doc.width, height: doc.height, images }, label);
}

// ---------- overlay ----------

function paintSelection(ed, ctx, pal, o) {
  const b = boxOf(o);
  const a = ed.view;
  if (o.kind !== "line" && o.kind !== "arrow") strokeMarquee(ctx, pal, b.x * a.zoom + a.x, b.y * a.zoom + a.y, b.w * a.zoom, b.h * a.zoom);
  for (const h of handlesOf(o, measureText)) paintHandle(ctx, pal, h.x * a.zoom + a.x, h.y * a.zoom + a.y);
}

export function paint(ed, ctx, pal) {
  const s = ed.s;
  if (!s) return;
  const r = ed.docRect();
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  ctx.translate(ed.view.x, ed.view.y);
  ctx.scale(ed.view.zoom, ed.view.zoom);
  paintObjects(ctx, s.objects, s.editing);
  ctx.restore();
  const sel = selectedOf(s);
  if (sel && !s.editing) paintSelection(ed, ctx, pal, sel);
}

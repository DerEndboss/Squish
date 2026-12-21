// Geometry of the selection frame, resize and rotate gestures, snapping and marquee tests. Pure maths.
import { apply, rotate, scaleAbout, mul } from "../doc/matrix.js";
import { boxCenter, localBox, worldBox, unionBoxes } from "../doc/shapes.js";

export const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

const FRACTIONS = { nw: [0, 0], n: [0.5, 0], ne: [1, 0], e: [1, 0.5], se: [1, 1], s: [0.5, 1], sw: [0, 1], w: [0, 0.5] };

export function snapValue(v, step, on) {
  return on && step > 0 ? Math.round(v / step) * step : v;
}

export function snapPoint(p, step, on) {
  return { x: snapValue(p.x, step, on), y: snapValue(p.y, step, on) };
}

/**
 * The frame drawn around the selection: { box, rot, center, corners }.
 * One node: its own box turned by its rotation. Several nodes or a group: their joint axis aligned box.
 */
export function selectionFrame(nodes) {
  if (!nodes.length) return null;
  if (nodes.length === 1 && nodes[0].type !== "group") {
    const box = localBox(nodes[0]);
    return box ? frameOf(box, nodes[0].rot || 0) : null;
  }
  const box = unionBoxes(nodes.map(worldBox));
  return box ? frameOf(box, 0) : null;
}

function frameOf(box, rot) {
  const center = boxCenter(box);
  const m = rotate(rot, center.x, center.y);
  const at = ([fx, fy]) => apply(m, box.x + box.w * fx, box.y + box.h * fy);
  const handles = Object.fromEntries(HANDLES.map((h) => [h, at(FRACTIONS[h])]));
  const corners = [at([0, 0]), at([1, 0]), at([1, 1]), at([0, 1])];
  const rotateHandle = (offset) => apply(m, center.x, box.y - offset);
  return { box, rot, center, handles, corners, rotateHandle };
}

function axisScale(fraction, point, anchor, grab) {
  return fraction === 0.5 ? 1 : safeScale((point - anchor) / (grab - anchor));
}

function uniform(sx, sy) {
  const k = Math.max(Math.abs(sx), Math.abs(sy));
  return [Math.sign(sx || 1) * k, Math.sign(sy || 1) * k];
}

/** Matrix (artboard coordinates) for dragging `handle` of `frame` to the pointer `p`. */
export function resizeMatrix(frame, handle, p, { keepRatio = false, fromCenter = false } = {}) {
  const { box, rot, center } = frame;
  const toLocal = rotate(-rot, center.x, center.y);
  const lp = apply(toLocal, p.x, p.y);
  const [fx, fy] = FRACTIONS[handle];
  const anchorX = fromCenter ? center.x : box.x + box.w * (1 - fx);
  const anchorY = fromCenter ? center.y : box.y + box.h * (1 - fy);
  let sx = axisScale(fx, lp.x, anchorX, box.x + box.w * fx);
  let sy = axisScale(fy, lp.y, anchorY, box.y + box.h * fy);
  if (keepRatio && fx !== 0.5 && fy !== 0.5) [sx, sy] = uniform(sx, sy);
  const local = scaleAbout(sx, sy, anchorX, anchorY);
  return mul(rotate(rot, center.x, center.y), mul(local, toLocal));
}

function safeScale(s) {
  if (!Number.isFinite(s)) return 1;
  return Math.abs(s) < 0.001 ? 0.001 * (s < 0 ? -1 : 1) : s;
}

/** Angle in degrees of the pointer around a centre, 0 pointing up, growing clockwise. */
export function angleAround(center, p) {
  return (Math.atan2(p.x - center.x, -(p.y - center.y)) * 180) / Math.PI;
}

/** Rotation from the grab angle to the pointer, snapped to 15 degrees steps when asked. */
export function rotationDelta(center, start, p, { snap = false, base = 0 } = {}) {
  let delta = angleAround(center, p) - angleAround(center, start);
  if (snap) delta = Math.round((base + delta) / 15) * 15 - base;
  return delta;
}

export function boxesIntersect(a, b) {
  return a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;
}

export function rectFromPoints(a, b) {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

/** Constrains a drag to a square (or circle) or to 45 degree steps for lines. */
export function constrainSquare(start, p) {
  const dx = p.x - start.x;
  const dy = p.y - start.y;
  const k = Math.max(Math.abs(dx), Math.abs(dy));
  return { x: start.x + Math.sign(dx || 1) * k, y: start.y + Math.sign(dy || 1) * k };
}

export function constrainAngle(start, p) {
  const dx = p.x - start.x;
  const dy = p.y - start.y;
  const len = Math.hypot(dx, dy);
  const step = Math.PI / 4;
  const a = Math.round(Math.atan2(dy, dx) / step) * step;
  return { x: start.x + Math.cos(a) * len, y: start.y + Math.sin(a) * len };
}

const TOUCH_HIT = 44;

/** Screen size of a handle's hit area: a full 44px for fingers, but never so big that the handles of a small shape overlap. */
export function handleHit(box, zoom, coarse) {
  if (!coarse) return 20;
  return Math.min(TOUCH_HIT, Math.max(28, (Math.min(box.w, box.h) * zoom) / 2.2));
}

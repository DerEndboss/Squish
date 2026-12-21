// Builds the shape a creation tool drags out. Pure: (tool, start, end, modifiers, defaults) -> node.
import { constrainAngle, constrainSquare, rectFromPoints } from "./geometry.js";
import { createEllipse, createLine, createPath, createPolygon, createRect } from "../doc/shapes.js";
import { smoothStroke } from "../doc/path.js";

export const CREATE_TOOLS = ["rect", "ellipse", "line", "polygon"];

/** Fill and stroke for a new shape from the editor defaults. */
export function styleFrom(defaults) {
  const { fill, stroke, sw, cap, join, dash, opacity } = defaults;
  return { fill, stroke, sw, cap, join, dash, opacity };
}

function lineStyle(defaults) {
  const stroke = defaults.stroke === "none" ? "#2a1f1c" : defaults.stroke;
  return { fill: "none", stroke, sw: Math.max(2, defaults.sw), cap: defaults.cap, join: defaults.join, dash: defaults.dash, opacity: defaults.opacity };
}

function boxFor(a, b, { shift, alt }) {
  const end = shift ? constrainSquare(a, b) : b;
  if (alt) {
    const dx = end.x - a.x;
    const dy = end.y - a.y;
    return rectFromPoints({ x: a.x - dx, y: a.y - dy }, end);
  }
  return rectFromPoints(a, end);
}

const BUILDERS = {
  rect: (a, b, mods, d) => {
    const r = boxFor(a, b, mods);
    return createRect(r.x, r.y, r.w, r.h, styleFrom(d), 0);
  },
  ellipse: (a, b, mods, d) => {
    const r = boxFor(a, b, mods);
    return createEllipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, styleFrom(d));
  },
  polygon: (a, b, mods, d) => {
    const r = boxFor(a, b, { ...mods, shift: true });
    return createPolygon(r.x, r.y, r.w, r.h, d.sides, d.star ? d.inner : null, styleFrom(d));
  },
  line: (a, b, mods, d) => {
    const end = mods.shift ? constrainAngle(a, b) : b;
    return createLine(a.x, a.y, end.x, end.y, lineStyle(d));
  },
};

/** The node for a drag from a to b. Rectangles and ellipses use the drag as their box; shift keeps them square. */
export function buildShape(tool, a, b, mods, defaults) {
  return BUILDERS[tool](a, b, mods, defaults);
}

/** True when the drag was really a click: a default sized shape is wanted instead. */
export function isTiny(a, b, zoom) {
  return Math.hypot(b.x - a.x, b.y - a.y) * zoom < 5;
}

/** A shape centred on a click, `size` wide. */
export function buildAtPoint(tool, p, size, defaults) {
  const half = size / 2;
  const a = { x: p.x - half, y: p.y - half };
  const b = { x: p.x + half, y: p.y + half };
  if (tool === "line") return BUILDERS.line({ x: p.x - half, y: p.y }, { x: p.x + half, y: p.y }, {}, defaults);
  return BUILDERS[tool](a, b, {}, defaults);
}

/** Pen draft to a finished path. Open paths get a stroke and no fill. */
export function penToPath(nodes, closed, defaults) {
  if (closed) return createPath([{ nodes, closed: true }], styleFrom(defaults));
  return createPath([{ nodes, closed: false }], lineStyle(defaults));
}

/** Freehand points to a smoothed open path, or null when there is nothing to draw. */
export function pencilToPath(points, tolerance, defaults) {
  if (points.length < 2) return null;
  const nodes = smoothStroke(points, tolerance);
  if (nodes.length < 2) return null;
  return createPath([{ nodes, closed: false }], lineStyle(defaults));
}


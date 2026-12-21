// The document model. A document is plain data: { width, height, background, defs, nodes }, nodes bottom to top.
// Every node has a type (rect, ellipse, path, text, group, raw), a style and a rotation `rot` in degrees about the centre
// of its own box. Geometry always lives in the coordinate system of the artboard, groups carry no transform of their own
// (moving or rotating a group moves its children), so a node's world position is simply its geometry turned by `rot`.
import { msg } from "../../../i18n/core.js";
import { IDENTITY, apply, decompose, mul, rotate, scale, translate } from "./matrix.js";
import { boundsOfSubs, node as pathNode, polygonSubs, transformSubs } from "./path.js";

let counter = 0;
export function uid() {
  counter += 1;
  return `n${Date.now().toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export const FONTS = [
  { id: "sans", label: "Sans", stack: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  { id: "serif", label: "Serif", stack: 'Georgia, "Times New Roman", serif' },
  { id: "mono", label: "Mono", stack: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' },
  { id: "display", label: "Display", stack: '"Arial Black", Impact, "Helvetica Neue", sans-serif' },
  { id: "script", label: "Script", stack: '"Segoe Script", "Brush Script MT", cursive' },
];

export const DEFAULT_STYLE = {
  fill: "#e5322d",
  stroke: "none",
  sw: 2,
  cap: "butt",
  join: "miter",
  dash: "",
  opacity: 1,
};

function base(type, extra) {
  return { id: uid(), type, name: "", locked: false, hidden: false, rot: 0, ...extra };
}

export function createRect(x, y, w, h, style = {}, rx = 0) {
  return base("rect", { x, y, w, h, rx, ...DEFAULT_STYLE, ...style });
}

export function createEllipse(cx, cy, rx, ry, style = {}) {
  return base("ellipse", { cx, cy, rx, ry, ...DEFAULT_STYLE, ...style });
}

export function createPath(subs, style = {}, extra = {}) {
  return base("path", { subs, ...DEFAULT_STYLE, ...style, ...extra });
}

export function createLine(x1, y1, x2, y2, style = {}) {
  const subs = [{ nodes: [pathNode(x1, y1), pathNode(x2, y2)], closed: false }];
  return createPath(subs, { fill: "none", stroke: "#2a1f1c", sw: 3, cap: "round", ...style });
}

export function createPolygon(x, y, w, h, sides, inner, style = {}) {
  return createPath(polygonSubs(x, y, w, h, sides, inner), style, { poly: { sides, inner } });
}

export function createText(x, y, text, style = {}) {
  return base("text", {
    x,
    y,
    text,
    size: 32,
    weight: 600,
    font: FONTS[0].stack,
    anchor: "start",
    ...DEFAULT_STYLE,
    fill: "#2a1f1c",
    ...style,
  });
}

export function createGroup(children) {
  return base("group", { children, opacity: 1 });
}

/** Unknown but safe elements kept as an inert tree ({ t, a, c }); rendered, never edited. */
export function createRaw(tree) {
  return base("raw", { tree, locked: true });
}

export function emptyDoc(width = 512, height = 512) {
  return { width, height, background: "none", defs: [], nodes: [] };
}

/** Default layer names by node type. Translate with tr() where they are shown ("Group" the noun is its own key, "Group" is the action). */
export const LABELS = {
  rect: msg("Rectangle"),
  ellipse: msg("Ellipse"),
  path: msg("Path"),
  text: msg("Text"),
  group: msg("Group layer"),
  raw: msg("Imported element"),
};

// ---------- text measuring ----------

let measureHook = null;
/** The browser layer installs a canvas based measurer; tests use a width estimate. */
export function setTextMeasure(fn) {
  measureHook = fn;
}

export function textLines(n) {
  return String(n.text).split("\n");
}

export function textBox(n) {
  const lines = textLines(n);
  const width = Math.max(...lines.map((l) => (measureHook ? measureHook(l, n) : l.length * n.size * 0.56)), n.size * 0.3);
  const x = n.anchor === "middle" ? n.x - width / 2 : n.anchor === "end" ? n.x - width : n.x;
  return { x, y: n.y - n.size * 0.8, w: width, h: n.size * 1.2 * lines.length - n.size * 0.2 };
}

// ---------- boxes ----------

/** Box of the node before its own rotation: { x, y, w, h } or null (raw nodes and empty groups have none). */
export function localBox(n) {
  switch (n.type) {
    case "rect":
      return { x: n.x, y: n.y, w: n.w, h: n.h };
    case "ellipse":
      return { x: n.cx - n.rx, y: n.cy - n.ry, w: n.rx * 2, h: n.ry * 2 };
    case "path":
      return boundsOfSubs(n.subs);
    case "text":
      return textBox(n);
    case "group":
      return unionBoxes(n.children.map(worldBox));
    default:
      return null;
  }
}

export function unionBoxes(boxes) {
  const list = boxes.filter(Boolean);
  if (!list.length) return null;
  const x0 = Math.min(...list.map((b) => b.x));
  const y0 = Math.min(...list.map((b) => b.y));
  const x1 = Math.max(...list.map((b) => b.x + b.w));
  const y1 = Math.max(...list.map((b) => b.y + b.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function boxCenter(b) {
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
}

/** The four corners of a box after rotating it by `rot` about its centre. */
export function boxCorners(b, rot) {
  const c = boxCenter(b);
  const m = rotate(rot, c.x, c.y);
  return [apply(m, b.x, b.y), apply(m, b.x + b.w, b.y), apply(m, b.x + b.w, b.y + b.h), apply(m, b.x, b.y + b.h)];
}

export function pointsBox(pts) {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** The matrix that draws the node: its rotation about the centre of its local box (identity for groups). */
export function nodeMatrix(n) {
  if (!n.rot || n.type === "group") return IDENTITY;
  const b = localBox(n);
  if (!b) return IDENTITY;
  const c = boxCenter(b);
  return rotate(n.rot, c.x, c.y);
}

/** Axis aligned box of the node as drawn (rotation included). Paths and ellipses are measured exactly. */
export function worldBox(n) {
  if (n.type === "group") return unionBoxes(n.children.map(worldBox));
  const b = localBox(n);
  if (!b) return null;
  if (!n.rot) return b;
  if (n.type === "path") return boundsOfSubs(transformSubs(n.subs, nodeMatrix(n)));
  if (n.type === "ellipse") {
    const t = (n.rot * Math.PI) / 180;
    const hx = Math.hypot(n.rx * Math.cos(t), n.ry * Math.sin(t));
    const hy = Math.hypot(n.rx * Math.sin(t), n.ry * Math.cos(t));
    return { x: n.cx - hx, y: n.cy - hy, w: hx * 2, h: hy * 2 };
  }
  return pointsBox(boxCorners(b, n.rot));
}

// ---------- geometry edits ----------

function translateGeo(n, dx, dy) {
  if (!dx && !dy) return n;
  switch (n.type) {
    case "rect":
      return { ...n, x: n.x + dx, y: n.y + dy };
    case "ellipse":
      return { ...n, cx: n.cx + dx, cy: n.cy + dy };
    case "text":
      return { ...n, x: n.x + dx, y: n.y + dy };
    case "path":
      return { ...n, subs: transformSubs(n.subs, translate(dx, dy)) };
    case "group":
      return { ...n, children: n.children.map((c) => translateGeo(c, dx, dy)) };
    default:
      return n;
  }
}

/** Moves a node (a group moves its children) by (dx, dy) in artboard units. */
export function translateNode(n, dx, dy) {
  return translateGeo(n, dx, dy);
}

function scaleRect(n, sx, sy) {
  const x0 = n.x * sx;
  const x1 = (n.x + n.w) * sx;
  const y0 = n.y * sy;
  const y1 = (n.y + n.h) * sy;
  const rx = n.rx * Math.min(Math.abs(sx), Math.abs(sy));
  return { ...n, x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0), rx };
}

function scaleGeo(n, sx, sy, scaleStroke) {
  const stroke = scaleStroke && n.type !== "group" ? { sw: n.sw * Math.sqrt(Math.abs(sx * sy)) } : {};
  switch (n.type) {
    case "rect":
      return { ...scaleRect(n, sx, sy), ...stroke };
    case "ellipse":
      return { ...n, ...stroke, cx: n.cx * sx, cy: n.cy * sy, rx: n.rx * Math.abs(sx), ry: n.ry * Math.abs(sy) };
    case "text":
      return { ...n, ...stroke, x: n.x * sx, y: n.y * sy, size: n.size * Math.abs(sy || sx) };
    case "path":
      return { ...n, ...stroke, subs: transformSubs(n.subs, scale(sx, sy)), poly: sx === sy ? n.poly : undefined };
    case "group":
      return { ...n, children: n.children.map((c) => applyMatrix(c, scale(sx, sy), { scaleStroke })) };
    default:
      return n;
  }
}

function rectToPath(n) {
  const r = Math.min(n.rx, n.w / 2, n.h / 2);
  const { x, y, w, h } = n;
  if (!r) {
    const nodes = [pathNode(x, y), pathNode(x + w, y), pathNode(x + w, y + h), pathNode(x, y + h)];
    return { subs: [{ nodes, closed: true }] };
  }
  const k = r * 0.5523;
  const nodes = [
    pathNode(x + r, y, { ix: x + r - k, iy: y }),
    pathNode(x + w - r, y, { ox: x + w - r + k, oy: y }),
    pathNode(x + w, y + r, { ix: x + w, iy: y + r - k }),
    pathNode(x + w, y + h - r, { ox: x + w, oy: y + h - r + k }),
    pathNode(x + w - r, y + h, { ix: x + w - r + k, iy: y + h }),
    pathNode(x + r, y + h, { ox: x + r - k, oy: y + h }),
    pathNode(x, y + h - r, { ix: x, iy: y + h - r + k }),
    pathNode(x, y + r, { ox: x, oy: y + r - k }),
  ];
  return { subs: [{ nodes, closed: true }] };
}

function ellipseToPath(n) {
  const k = 0.5523;
  const { cx, cy, rx, ry } = n;
  const nodes = [
    pathNode(cx, cy - ry, { ix: cx - rx * k, iy: cy - ry, ox: cx + rx * k, oy: cy - ry }),
    pathNode(cx + rx, cy, { ix: cx + rx, iy: cy - ry * k, ox: cx + rx, oy: cy + ry * k }),
    pathNode(cx, cy + ry, { ix: cx + rx * k, iy: cy + ry, ox: cx - rx * k, oy: cy + ry }),
    pathNode(cx - rx, cy, { ix: cx - rx, iy: cy + ry * k, ox: cx - rx, oy: cy - ry * k }),
  ];
  return { subs: [{ nodes, closed: true }] };
}

const SHAPE_KEYS = ["x", "y", "w", "h", "rx", "cx", "cy", "ry"];

/** A rectangle or ellipse as an editable path (same look, same rotation). */
export function toPath(n) {
  if (n.type !== "rect" && n.type !== "ellipse") return n;
  const geo = n.type === "rect" ? rectToPath(n) : ellipseToPath(n);
  const rest = { ...n };
  for (const k of SHAPE_KEYS) delete rest[k];
  return { ...rest, type: "path", ...geo };
}

function moveRaw(n, M) {
  const prior = n.tree.a.transform;
  const next = `matrix(${M.map((v) => +v.toFixed(6)).join(" ")})${prior ? ` ${prior}` : ""}`;
  return { ...n, tree: { ...n.tree, a: { ...n.tree.a, transform: next } } };
}

/** Applies a matrix given in artboard coordinates and settles the result back into geometry + rotation. */
export function applyMatrix(n, M, opts = {}) {
  const scaleStroke = Boolean(opts.scaleStroke);
  if (n.type === "raw") return moveRaw(n, M);
  if (n.type === "group") return { ...n, children: n.children.map((c) => applyMatrix(c, M, { scaleStroke })) };
  const box = localBox(n);
  if (!box) return n;
  const c = boxCenter(box);
  const total = mul(M, n.rot ? rotate(n.rot, c.x, c.y) : IDENTITY);
  const parts = decompose(total);
  const skewed = Math.abs(parts.skew) > 1e-6 * (Math.abs(parts.sx) + Math.abs(parts.sy) + 1);
  return skewed ? bakeSkewed(n, total, parts, scaleStroke) : settle(n, parts, scaleStroke);
}

function bakeSkewed(n, total, parts, scaleStroke) {
  if (n.type === "text") return settle(n, { ...parts, skew: 0 }, scaleStroke);
  const p = toPath(n);
  const k = Math.sqrt(Math.abs(total[0] * total[3] - total[1] * total[2]));
  return { ...p, rot: 0, poly: undefined, subs: transformSubs(p.subs, total), sw: scaleStroke ? p.sw * k : p.sw };
}

function settle(n, parts, scaleStroke) {
  // total = translate(t) * rotate(rot) * scale(sx, sy): scale the geometry, then turn it about its own new centre
  const scaled = scaleGeo(n, parts.sx, parts.sy, scaleStroke);
  const box = localBox(scaled);
  if (!box) return scaled;
  const c = boxCenter(box);
  const target = apply(mul(translate(parts.tx, parts.ty), rotate(parts.rot)), c.x, c.y);
  const placed = translateGeo(scaled, target.x - c.x, target.y - c.y);
  return { ...placed, rot: normalizeAngle(parts.rot) };
}

export function normalizeAngle(deg) {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  return Math.abs(a) < 1e-9 ? 0 : a;
}

/** Turns the node about the centre of its box to the absolute angle `deg`. */
export function setRotation(n, deg) {
  if (n.type === "group" || n.type === "raw") return n;
  return { ...n, rot: normalizeAngle(deg) };
}

/** Rebuilds a regular polygon or star after its sides or inner ratio changed, keeping its box. */
export function regenPolygon(n, poly) {
  const box = localBox(n);
  if (!box) return n;
  return { ...n, poly, subs: polygonSubs(box.x, box.y, box.w, box.h, poly.sides, poly.inner) };
}

/** Mirrors the node about the vertical (axis "x": left-right flip) or horizontal axis through the centre of its box. */
export function flipNode(n, axis) {
  const box = n.type === "raw" ? null : localBox(n);
  if (!box) return n;
  const c = boxCenter(box);
  const M = axis === "x" ? [-1, 0, 0, 1, 2 * c.x, 0] : [1, 0, 0, -1, 0, 2 * c.y];
  return applyMatrix(n, M);
}

/** Finds a node anywhere in the tree. */
export function findNode(nodes, id) {
  for (const n of nodes) {
    if (n.id === id) return n;
    if (n.type === "group") {
      const hit = findNode(n.children, id);
      if (hit) return hit;
    }
  }
  return null;
}

export function walk(nodes, fn) {
  for (const n of nodes) {
    fn(n);
    if (n.type === "group") walk(n.children, fn);
  }
}

export function countNodes(nodes) {
  let total = 0;
  walk(nodes, () => {
    total += 1;
  });
  return total;
}

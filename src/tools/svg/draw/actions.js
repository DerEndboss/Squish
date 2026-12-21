// Document edits behind the inspector, the keyboard and the toolbar. Each takes a document and returns a new one.
import { rotate, scaleAbout, mul } from "../doc/matrix.js";
import { removeNodes, topSelection, updateNodes } from "../doc/ops.js";
import { applyMatrix, boxCenter, createRect, localBox, regenPolygon, setRotation, translateNode, unionBoxes, worldBox, findNode } from "../doc/shapes.js";

const STYLE_KEYS = ["fill", "stroke", "sw", "cap", "join", "dash", "opacity", "fillOpacity", "strokeOpacity"];

function withNodes(doc, nodes) {
  return nodes === doc.nodes ? doc : { ...doc, nodes };
}

function paintLeaves(n, patch) {
  if (n.type === "raw") return n;
  if (n.type === "group") return { ...n, children: n.children.map((c) => paintLeaves(c, patch)) };
  return { ...n, ...patch };
}

/** Sets style properties on nodes; for groups the paint and stroke go to every child, opacity stays on the group. */
export function setStyle(doc, ids, patch) {
  const { opacity, ...paint } = patch;
  const change = (n) => {
    if (n.type !== "group") return paintLeaves(n, patch);
    const painted = paintLeaves(n, paint);
    return opacity === undefined ? painted : { ...painted, opacity };
  };
  return withNodes(doc, updateNodes(doc.nodes, new Set(ids), change));
}

export function styleOf(node) {
  const out = {};
  for (const k of STYLE_KEYS) if (node[k] !== undefined) out[k] = node[k];
  return out;
}

/** The first leaf of a node, to read paint values from a group. */
export function firstLeaf(node) {
  if (node.type !== "group") return node;
  for (const c of node.children) {
    const leaf = firstLeaf(c);
    if (leaf && leaf.type !== "raw") return leaf;
  }
  return null;
}

export function setNodeProps(doc, ids, patch) {
  return withNodes(doc, updateNodes(doc.nodes, new Set(ids), (n) => ({ ...n, ...patch })));
}

export function translateIds(doc, ids, dx, dy) {
  const top = topSelection(doc.nodes, ids);
  return withNodes(doc, updateNodes(doc.nodes, new Set(top), (n) => translateNode(n, dx, dy)));
}

/** Numbers shown in the position and size fields: { x, y, w, h, rot } (rot is null for groups and several nodes). */
export function readBox(nodes) {
  if (!nodes.length) return null;
  const one = nodes.length === 1 && nodes[0].type !== "group" ? nodes[0] : null;
  const outer = unionBoxes(nodes.map(worldBox));
  if (!outer) return null;
  if (!one) return { x: outer.x, y: outer.y, w: outer.w, h: outer.h, rot: null };
  const own = localBox(one);
  return { x: outer.x, y: outer.y, w: own.w, h: own.h, rot: one.rot || 0 };
}

/** Moves or resizes the selection to the given box values. Size changes keep the top left corner in place. */
export function setBox(doc, ids, patch) {
  const top = topSelection(doc.nodes, ids);
  const nodes = top.map((id) => findNode(doc.nodes, id)).filter(Boolean);
  const current = readBox(nodes);
  if (!current) return doc;
  let out = doc;
  const wantW = patch.w ?? current.w;
  const wantH = patch.h ?? current.h;
  if (wantW !== current.w || wantH !== current.h) out = resizeTo(out, top, nodes, current, Math.max(0.01, wantW), Math.max(0.01, wantH));
  const moved = readBox(top.map((id) => findNode(out.nodes, id)));
  const dx = (patch.x ?? moved.x) - moved.x;
  const dy = (patch.y ?? moved.y) - moved.y;
  return dx || dy ? translateIds(out, top, dx, dy) : out;
}

function resizeTo(doc, top, nodes, current, w, h) {
  const single = nodes.length === 1 && nodes[0].type !== "group";
  const sx = w / current.w;
  const sy = h / current.h;
  let m;
  if (single) {
    const box = localBox(nodes[0]);
    const c = boxCenter(box);
    const turn = rotate(nodes[0].rot || 0, c.x, c.y);
    const corner = { x: box.x, y: box.y };
    m = mul(turn, mul(scaleAbout(sx, sy, corner.x, corner.y), rotate(-(nodes[0].rot || 0), c.x, c.y)));
  } else {
    const outer = unionBoxes(nodes.map(worldBox));
    m = scaleAbout(sx, sy, outer.x, outer.y);
  }
  return withNodes(doc, updateNodes(doc.nodes, new Set(top), (n) => applyMatrix(n, m)));
}

export function setRotationOf(doc, id, deg) {
  return withNodes(doc, updateNodes(doc.nodes, new Set([id]), (n) => setRotation(n, deg)));
}

export function rotateBy(doc, ids, deg) {
  const top = topSelection(doc.nodes, ids);
  const box = unionBoxes(top.map((id) => worldBox(findNode(doc.nodes, id))));
  if (!box) return doc;
  const c = boxCenter(box);
  const m = rotate(deg, c.x, c.y);
  return withNodes(doc, updateNodes(doc.nodes, new Set(top), (n) => applyMatrix(n, m)));
}

export function setRadius(doc, ids, rx) {
  return withNodes(doc, updateNodes(doc.nodes, new Set(ids), (n) => (n.type === "rect" ? { ...n, rx: Math.max(0, rx) } : n)));
}

export function setPolygon(doc, id, poly) {
  return withNodes(doc, updateNodes(doc.nodes, new Set([id]), (n) => (n.poly ? regenPolygon(n, poly) : n)));
}

export function deleteIds(doc, ids) {
  return withNodes(doc, removeNodes(doc.nodes, new Set(ids)));
}

export function setArtboard(doc, width, height) {
  return { ...doc, width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) };
}

export const ARTBOARDS = [
  { id: "24", w: 24, h: 24 },
  { id: "48", w: 48, h: 48 },
  { id: "64", w: 64, h: 64 },
  { id: "128", w: 128, h: 128 },
  { id: "512", w: 512, h: 512 },
  { id: "1024", w: 1024, h: 1024 },
  { id: "hd", w: 1920, h: 1080 },
];

/** Dash presets for a stroke width: [dash, cap]. Dots need round caps. */
export function dashPreset(kind, sw) {
  if (kind === "dashed") return { dash: `${fix(sw * 3)} ${fix(sw * 2)}` };
  if (kind === "dotted") return { dash: `0 ${fix(sw * 2)}`, cap: "round" };
  return { dash: "" };
}

export function dashKind(dash) {
  if (!dash) return "solid";
  return /^0[ ,]/.test(dash) ? "dotted" : "dashed";
}

const fix = (n) => Math.round(n * 100) / 100;

/** A sensible first rectangle for a document-sized click (no drag). */
export function defaultSize(doc) {
  const side = Math.max(4, Math.round(Math.min(doc.width, doc.height) / 4));
  return side;
}

export function placeholderRect(doc, p, style) {
  const s = defaultSize(doc);
  return createRect(p.x - s / 2, p.y - s / 2, s, s, style);
}


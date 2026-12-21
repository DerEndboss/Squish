// SVG text to document model. The text goes through the sanitiser first; the clean tree is then read into editable nodes
// (rect, circle, ellipse, line, polyline, polygon, path, text, g). Transforms are baked into the geometry. Elements the
// editor cannot edit (images, use, ...) are kept as inert "raw" nodes, and gradients, clip paths and filters are kept as
// document defs so the picture still looks right.
import { sanitizeSvg } from "../shared/sanitize.js";
import { parseTransform, translate } from "./matrix.js";
import { node as pathNode, parseD } from "./path.js";
import { applyMatrix, createEllipse, createGroup, createPath, createRaw, createRect, createText, emptyDoc } from "./shapes.js";

const DEFS_TAGS = new Set(["defs", "linearGradient", "radialGradient", "pattern", "clipPath", "mask", "filter", "marker", "symbol"]);
const INHERITED = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-opacity", "font-family", "font-size", "font-weight", "text-anchor", "fill-rule", "clip-rule", "stroke-miterlimit"];
const EXTRA_KEYS = ["fill-rule", "clip-rule", "clip-path", "mask", "filter", "stroke-miterlimit", "marker-start", "marker-mid", "marker-end"];
const INHERITED_EXTRA = new Set(["fill-rule", "clip-rule", "stroke-miterlimit"]);
const SHAPES = new Set(["rect", "circle", "ellipse", "line", "polyline", "polygon", "path", "text"]);

// ---------- styles ----------

function parseDeclarations(text) {
  const out = {};
  for (const part of String(text || "").split(";")) {
    const at = part.indexOf(":");
    if (at > 0) out[part.slice(0, at).trim().toLowerCase()] = part.slice(at + 1).trim();
  }
  return out;
}

function parseSheet(css) {
  const rules = [];
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const decl = parseDeclarations(m[2]);
    for (const sel of m[1].split(",")) rules.push({ sel: sel.trim(), decl });
  }
  return rules;
}

function selectorMatches(sel, tree) {
  const classes = String(tree.a.class || "").split(/\s+/).filter(Boolean);
  if (sel === "*") return true;
  if (sel.startsWith("#")) return tree.a.id === sel.slice(1);
  const m = /^([a-zA-Z][\w-]*)?((?:\.[\w-]+)*)$/.exec(sel);
  if (!m) return false;
  const need = m[2].split(".").filter(Boolean);
  return (!m[1] || m[1] === tree.t) && need.every((c) => classes.includes(c));
}

/** Presentation properties of one element: attributes, then stylesheet rules, then the style attribute. */
function ownStyle(tree, rules) {
  const out = { ...tree.a };
  for (const r of rules) if (selectorMatches(r.sel, tree)) Object.assign(out, r.decl);
  Object.assign(out, parseDeclarations(tree.a.style));
  return out;
}

function collectSheets(tree, out = []) {
  if (tree.t === "style") out.push(...parseSheet((tree.c || []).filter((c) => typeof c === "string").join("")));
  for (const c of tree.c || []) if (typeof c !== "string") collectSheets(c, out);
  return out;
}

function declarationText(decl) {
  return Object.entries(decl)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
}

/**
 * A copy of a subtree for the live canvas: without <style> elements (inside inline SVG they would style the whole page),
 * with the stylesheet rules that matched each element written into its style attribute instead, so gradients and other
 * defs keep their colours.
 */
function inlineSheets(tree, rules) {
  const matched = rules.filter((r) => selectorMatches(r.sel, tree));
  const a = matched.length ? { ...tree.a, style: declarationText({ ...Object.assign({}, ...matched.map((r) => r.decl)), ...parseDeclarations(tree.a.style) }) } : tree.a;
  const c = (tree.c || []).filter((k) => typeof k === "string" || k.t !== "style").map((k) => (typeof k === "string" ? k : inlineSheets(k, rules)));
  return { ...tree, a, c };
}

function inheritFrom(parent, own) {
  const next = { ...parent };
  for (const k of INHERITED) if (own[k] !== undefined && own[k] !== "inherit") next[k] = own[k];
  return next;
}

// ---------- values ----------

function len(value, fallback = 0) {
  if (value === undefined || value === null || value === "") return fallback;
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : fallback;
}

function paint(value, fallback) {
  const v = String(value ?? fallback).trim();
  return v === "" || v === "transparent" ? "none" : v;
}

function styleOf(inh, own) {
  const dash = String(inh["stroke-dasharray"] ?? "none");
  const opacity = own.opacity === undefined ? 1 : Math.min(1, Math.max(0, len(own.opacity, 1)));
  const style = {
    fill: paint(inh.fill, "#000"),
    stroke: paint(inh.stroke, "none"),
    sw: len(inh["stroke-width"], 1),
    cap: inh["stroke-linecap"] || "butt",
    join: inh["stroke-linejoin"] || "miter",
    dash: dash === "none" ? "" : dash,
    opacity,
  };
  if (inh["fill-opacity"] !== undefined) style.fillOpacity = len(inh["fill-opacity"], 1);
  if (inh["stroke-opacity"] !== undefined) style.strokeOpacity = len(inh["stroke-opacity"], 1);
  return style;
}

function extraOf(inh, own) {
  const extra = {};
  for (const k of EXTRA_KEYS) {
    const v = INHERITED_EXTRA.has(k) ? inh[k] : own[k];
    if (v !== undefined && v !== "none" && v !== "inherit") extra[k] = v;
  }
  return Object.keys(extra).length ? extra : undefined;
}

function points(text) {
  const nums = (String(text || "").match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(Number);
  const out = [];
  for (let i = 0; i + 1 < nums.length; i += 2) out.push(pathNode(nums[i], nums[i + 1]));
  return out;
}

// ---------- shapes ----------

function textContent(tree) {
  const lines = [];
  for (const c of tree.c || []) {
    if (typeof c === "string") {
      if (c.trim() || !lines.length) lines.push(c);
    } else if (c.t === "tspan") {
      const own = c.a.y !== undefined || c.a.dy !== undefined;
      const text = textContent(c);
      if (own || !lines.length) lines.push(text);
      else lines[lines.length - 1] += text;
    }
  }
  return lines.map((l) => l.replace(/\s+/g, " ").trim()).join("\n");
}

const READERS = {
  rect: (a) => createRect(len(a.x), len(a.y), len(a.width), len(a.height), {}, len(a.rx ?? a.ry)),
  circle: (a) => createEllipse(len(a.cx), len(a.cy), len(a.r), len(a.r)),
  ellipse: (a) => createEllipse(len(a.cx), len(a.cy), len(a.rx ?? a.ry), len(a.ry ?? a.rx)),
  line: (a) => createPath([{ nodes: [pathNode(len(a.x1), len(a.y1)), pathNode(len(a.x2), len(a.y2))], closed: false }]),
  polyline: (a) => createPath([{ nodes: points(a.points), closed: false }]),
  polygon: (a) => createPath([{ nodes: points(a.points), closed: true }]),
  path: (a) => {
    const subs = parseD(a.d);
    return subs ? createPath(subs) : null;
  },
};

function readText(tree, inh) {
  const first = (v) => len(String(v ?? "").split(/[\s,]+/)[0]);
  return createText(first(tree.a.x), first(tree.a.y), textContent(tree), {
    size: len(inh["font-size"], 16),
    weight: Number(inh["font-weight"]) || (inh["font-weight"] === "bold" ? 700 : 400),
    font: inh["font-family"] || "sans-serif",
    anchor: inh["text-anchor"] || "start",
  });
}

function buildLeaf(tree, own, inh) {
  const made = tree.t === "text" ? readText(tree, inh) : READERS[tree.t](own);
  if (!made) return null;
  const node = { ...made, ...styleOf(inh, own) };
  if (tree.t === "text") node.fill = paint(inh.fill, "#000");
  const extra = extraOf(inh, own);
  if (extra) node.extra = extra;
  if (own.id) node.name = String(own.id);
  if (own.display === "none" || own.visibility === "hidden") node.hidden = true;
  return node;
}

/** Applies the element's transform attribute (rotation, scale and skew are baked into the geometry). */
function withTransform(node, own, notes) {
  if (own.transform === undefined) return node;
  const m = parseTransform(own.transform);
  if (!m) {
    notes.badTransform += 1;
    return node;
  }
  return applyMatrix(node, m, { scaleStroke: true });
}

// ---------- walking ----------

const SKIPPED = new Set(["style", "title", "desc", "metadata"]);
const GROUPS = new Set(["g", "a", "switch"]);

function readShape(tree, ctx, inh, own) {
  const leaf = buildLeaf(tree, own, inheritFrom(inh, own));
  if (leaf) return withTransform(leaf, own, ctx.notes);
  ctx.notes.badShapes += 1;
  return null;
}

function readElement(tree, ctx, inh) {
  const own = ownStyle(tree, ctx.rules);
  if (DEFS_TAGS.has(tree.t)) {
    ctx.defs.push(inlineSheets(tree, ctx.rules));
    return null;
  }
  if (GROUPS.has(tree.t)) return readGroup(tree, ctx, inh, own);
  if (SHAPES.has(tree.t)) return readShape(tree, ctx, inh, own);
  if (SKIPPED.has(tree.t)) return null;
  ctx.notes.kept[tree.t] = (ctx.notes.kept[tree.t] || 0) + 1;
  return createRaw(inlineSheets(tree, ctx.rules));
}

function readGroup(tree, ctx, inh, own) {
  const next = inheritFrom(inh, own);
  const children = readChildren(tree, ctx, next);
  if (!children.length) return null;
  let group = createGroup(children);
  group.opacity = own.opacity === undefined ? 1 : len(own.opacity, 1);
  if (own.id) group.name = String(own.id);
  if (own.display === "none") group.hidden = true;
  const extra = extraOf(inh, own);
  if (extra) group.extra = extra;
  group = withTransform(group, own, ctx.notes);
  return group;
}

function readChildren(tree, ctx, inh) {
  const out = [];
  for (const c of tree.c || []) {
    if (typeof c === "string") continue;
    const made = readElement(c, ctx, inh);
    if (made) out.push(made);
  }
  return out;
}

function rootSize(a) {
  const vb = String(a.viewBox || "").split(/[\s,]+/).map(Number);
  if (vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0) return { x: vb[0], y: vb[1], w: vb[2], h: vb[3] };
  return { x: 0, y: 0, w: len(a.width, 100) || 100, h: len(a.height, 100) || 100 };
}

/**
 * Reads SVG text into a document. Returns { ok: true, doc, notes, report } or { ok: false, error }.
 * notes: { kept: { tag: count } (inert elements), badShapes, badTransform, hasDefs }
 */
export function parseSvg(text) {
  const clean = sanitizeSvg(text);
  if (!clean.ok) return clean;
  const root = clean.tree;
  const size = rootSize(root.a);
  const ctx = { rules: collectSheets(root), defs: [], notes: { kept: {}, badShapes: 0, badTransform: 0, hasDefs: false } };
  const rootOwn = ownStyle(root, ctx.rules);
  const inh = inheritFrom({}, rootOwn);
  let nodes = readChildren(root, ctx, inh);
  if (size.x || size.y) nodes = nodes.map((n) => applyMatrix(n, translate(-size.x, -size.y)));
  const doc = { ...emptyDoc(size.w, size.h), nodes, defs: ctx.defs };
  ctx.notes.hasDefs = ctx.defs.length > 0;
  return { ok: true, doc, notes: ctx.notes, report: clean.report };
}

/** One line per thing the editor could not turn into editable shapes. Empty when everything imported cleanly. */
export function notEditable(notes) {
  const out = [];
  for (const [tag, count] of Object.entries(notes.kept)) out.push({ kind: "kept", tag, count });
  if (notes.hasDefs) out.push({ kind: "defs", tag: "defs", count: 1 });
  if (notes.badShapes) out.push({ kind: "skipped", tag: "shape", count: notes.badShapes });
  if (notes.badTransform) out.push({ kind: "transform", tag: "transform", count: notes.badTransform });
  return out;
}

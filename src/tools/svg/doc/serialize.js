// Document to SVG. The model is turned into a small tree ({ t, a, c }); the same tree feeds the file export (as text)
// and the canvas (as React elements), so what you see is what you save.
import { fmt, subsToD } from "./path.js";
import { cleanInlineTree } from "../shared/sanitize.js";
import { boxCenter, localBox, textLines } from "./shapes.js";

const NS = "http://www.w3.org/2000/svg";

function num(n, p) {
  return fmt(n, p);
}

const optional = (a, key, value, skip, p = 3) => {
  if (value !== undefined && value !== skip) a[key] = num(value, p);
};

function strokeAttrs(n, p) {
  if (!n.stroke || n.stroke === "none") return {};
  const a = { stroke: n.stroke, "stroke-width": num(n.sw, p) };
  if (n.cap && n.cap !== "butt") a["stroke-linecap"] = n.cap;
  if (n.join && n.join !== "miter") a["stroke-linejoin"] = n.join;
  if (n.dash) a["stroke-dasharray"] = n.dash;
  optional(a, "stroke-opacity", n.strokeOpacity, 1);
  return a;
}

function styleAttrs(n, p) {
  const a = { fill: n.fill || "none" };
  optional(a, "fill-opacity", n.fillOpacity, 1);
  Object.assign(a, strokeAttrs(n, p));
  optional(a, "opacity", n.opacity, 1);
  return a;
}

function transformAttr(n, p) {
  if (!n.rot) return {};
  const box = localBox(n);
  if (!box) return {};
  const c = boxCenter(box);
  return { transform: `rotate(${num(n.rot, p)} ${num(c.x, p)} ${num(c.y, p)})` };
}

function idAttr(n) {
  const id = String(n.name || "").trim().replace(/\s+/g, "-").replace(/[^\w.-]/g, "");
  return id && /^[a-zA-Z_]/.test(id) ? { id } : {};
}

function geometryAttrs(n, p) {
  switch (n.type) {
    case "rect":
      return {
        x: num(n.x, p),
        y: num(n.y, p),
        width: num(n.w, p),
        height: num(n.h, p),
        ...(n.rx ? { rx: num(Math.min(n.rx, n.w / 2, n.h / 2), p) } : {}),
      };
    case "ellipse":
      return n.rx === n.ry
        ? { cx: num(n.cx, p), cy: num(n.cy, p), r: num(n.rx, p) }
        : { cx: num(n.cx, p), cy: num(n.cy, p), rx: num(n.rx, p), ry: num(n.ry, p) };
    case "path":
      return { d: subsToD(n.subs, p) };
    default:
      return {};
  }
}

function textTree(n, p) {
  const lines = textLines(n);
  const a = { x: num(n.x, p), y: num(n.y, p), "font-family": n.font, "font-size": num(n.size, p) };
  if (n.weight !== 400) a["font-weight"] = String(n.weight);
  if (n.anchor !== "start") a["text-anchor"] = n.anchor;
  const c =
    lines.length === 1
      ? [lines[0]]
      : lines.map((line, i) => ({ t: "tspan", a: { x: num(n.x, p), ...(i ? { dy: "1.2em" } : {}) }, c: [line || " "] }));
  return { a, c };
}

const EXTRA_ORDER = ["fill-rule", "clip-rule", "clip-path", "mask", "filter", "stroke-miterlimit", "marker-start", "marker-mid", "marker-end"];

function extraAttrs(n) {
  const out = {};
  if (!n.extra) return out;
  for (const k of EXTRA_ORDER) if (n.extra[k] !== undefined) out[k] = n.extra[k];
  return out;
}

function groupTree(n, tag, opts) {
  const a = { ...idAttr(n), ...tag, ...(n.opacity !== 1 ? { opacity: num(n.opacity, 3) } : {}), ...extraAttrs(n) };
  return { t: "g", a, c: n.children.filter((c) => !c.hidden).map((c) => nodeToTree(c, opts)) };
}

function shapeTag(n, p) {
  if (n.type !== "ellipse") return n.type;
  return geometryAttrs(n, p).r !== undefined ? "circle" : "ellipse";
}

/** One node as a tree. With `ids`, every element carries data-nid so the canvas can map clicks back to the model. */
export function nodeToTree(n, { precision = 3, ids = false } = {}) {
  const tag = ids ? { "data-nid": n.id, ...(n.locked ? { "pointer-events": "none" } : {}) } : {};
  const opts = { precision, ids };
  if (n.type === "raw") return ids ? { ...n.tree, a: { ...n.tree.a, ...tag } } : n.tree;
  if (n.type === "group") return groupTree(n, tag, opts);
  const common = { ...idAttr(n), ...tag };
  const tail = { ...styleAttrs(n, precision), ...transformAttr(n, precision), ...extraAttrs(n) };
  if (n.type === "text") {
    const { a, c } = textTree(n, precision);
    return { t: "text", a: { ...common, ...a, ...tail }, c };
  }
  return { t: shapeTag(n, precision), a: { ...common, ...geometryAttrs(n, precision), ...tail }, c: [] };
}

export function docToTree(doc, options = {}) {
  const p = options.precision ?? 3;
  const children = [];
  if (doc.defs?.length) children.push({ t: "defs", a: {}, c: doc.defs });
  if (doc.background && doc.background !== "none") {
    children.push({ t: "rect", a: { width: "100%", height: "100%", fill: doc.background }, c: [] });
  }
  for (const n of doc.nodes) {
    if (!n.hidden) children.push(nodeToTree(n, { precision: p, ids: options.ids }));
  }
  const a = { xmlns: NS, viewBox: `0 0 ${num(doc.width, p)} ${num(doc.height, p)}`, width: num(doc.width, p), height: num(doc.height, p) };
  if (JSON.stringify(children).includes("xlink:href")) a["xmlns:xlink"] = "http://www.w3.org/1999/xlink";
  return cleanInlineTree({ t: "svg", a, c: children });
}

const escapeAttr = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const escapeText = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function attrString(a) {
  return Object.entries(a || {})
    .map(([k, v]) => ` ${k}="${escapeAttr(v)}"`)
    .join("");
}

/** Readable markup: one element per line, two spaces of indent, text kept inline. */
export function prettyTree(tree, depth = 0) {
  const pad = "  ".repeat(depth);
  if (typeof tree === "string") return pad + escapeText(tree);
  const open = `<${tree.t}${attrString(tree.a)}`;
  const kids = tree.c || [];
  if (!kids.length) return `${pad}${open}/>`;
  if (kids.every((k) => typeof k === "string")) return `${pad}${open}>${kids.map(escapeText).join("")}</${tree.t}>`;
  if (tree.t === "text") return `${pad}${open}>${kids.map((k) => (typeof k === "string" ? escapeText(k) : prettyTree(k, 0))).join("")}</${tree.t}>`;
  return `${pad}${open}>\n${kids.map((k) => prettyTree(k, depth + 1)).join("\n")}\n${pad}</${tree.t}>`;
}

/** The document as clean, readable SVG text with a viewBox. */
export function docToSvg(doc, options = {}) {
  return `${prettyTree(docToTree(doc, options))}\n`;
}

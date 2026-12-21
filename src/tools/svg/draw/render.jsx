// The model as React elements. The same tree that the SVG export uses is turned into elements, so the canvas shows exactly
// what gets saved. Nothing is injected as markup: attributes become props, text stays text.
import { createElement } from "react";
import { nodeToTree } from "../doc/serialize.js";
import { cleanInlineTree } from "../shared/sanitize.js";

const SPECIAL = { class: "className", "xlink:href": "xlinkHref", "xml:space": "xmlSpace" };
// React gives these names a meaning of their own; a hyphenated attribute must never turn into one of them.
const RESERVED = /^(?:dangerously|suppress|default|children$|ref$|key$|on[A-Z]|xlink|xml|html)/;

export function propName(name) {
  if (Object.hasOwn(SPECIAL, name)) return SPECIAL[name];
  if (/^(?:data|aria)-[\w-]+$/.test(name)) return name;
  if (name.includes(":") || name.startsWith("xmlns")) return null;
  const key = name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  return RESERVED.test(key) ? null : key;
}

function styleObject(text) {
  const out = {};
  for (const part of String(text).split(";")) {
    const at = part.indexOf(":");
    if (at < 1) continue;
    const key = part.slice(0, at).trim();
    out[key.startsWith("--") ? key : key.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = part.slice(at + 1).trim();
  }
  return out;
}

export function propsOf(attrs) {
  const props = {};
  for (const [name, value] of Object.entries(attrs || {})) {
    const key = propName(name);
    if (!key) continue;
    props[key] = key === "style" ? styleObject(value) : value;
  }
  return props;
}

function build(tree, key) {
  if (typeof tree === "string") return tree;
  return createElement(tree.t, { ...propsOf(tree.a), key }, ...tree.c.map((c, i) => build(c, i)));
}

/** A tree as a React element. The tree is cleaned on the way (stored drawings are not trusted either); null when nothing is left. */
export function renderTree(tree, key) {
  const clean = cleanInlineTree(tree);
  return clean ? build(clean, key) : null;
}

const cache = new WeakMap();

/** One node as an element, cached by the (immutable) node so unchanged nodes cost nothing on re-render. */
export function renderNode(n) {
  let el = cache.get(n);
  if (!el) {
    el = renderTree(nodeToTree(n, { ids: true, precision: 4 }), n.id);
    cache.set(n, el);
  }
  return el;
}

export function renderContent(doc) {
  const defs = doc.defs?.length ? [renderTree({ t: "defs", a: {}, c: doc.defs }, "defs")] : [];
  return [...defs, ...doc.nodes.filter((n) => !n.hidden).map(renderNode)];
}

/** Invisible fat strokes under thin or unfilled shapes so they are easy to hit with a finger. */
export function hitTargets(nodes, zoom, out = []) {
  for (const n of nodes) {
    if (n.hidden || n.locked) continue;
    if (n.type === "group") hitTargets(n.children, zoom, out);
    else if (n.type !== "raw" && n.type !== "text" && (n.fill === "none" || !n.fill)) out.push(hitTarget(n, zoom));
  }
  return out;
}

function hitTarget(n, zoom) {
  const tree = nodeToTree({ ...n, stroke: "#000", sw: Math.max(n.stroke === "none" ? 0 : n.sw, 12 / zoom), dash: "" }, { ids: true, precision: 4 });
  const attrs = { ...tree.a, stroke: "transparent", fill: "none", "pointer-events": "stroke", "data-hit": "1" };
  return renderTree({ ...tree, a: attrs }, `hit-${n.id}`);
}


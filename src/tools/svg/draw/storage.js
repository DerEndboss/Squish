// Autosave of the drawing in this browser (localStorage). Nothing leaves the device. All calls tolerate a missing or full
// store: the editor keeps working, it just stops remembering.
import { emptyDoc } from "../doc/shapes.js";
import { cleanInlineTree } from "../shared/sanitize.js";

const KEY = "squish.svg.draw.v1";

function isNodeList(list) {
  return Array.isArray(list) && list.every((n) => n && typeof n === "object" && typeof n.id === "string" && typeof n.type === "string");
}

/** Checks that something read back from storage is a usable document. */
export function validDoc(doc) {
  const size = (v) => Number.isFinite(v) && v > 0 && v <= 16000;
  return Boolean(doc) && size(doc.width) && size(doc.height) && isNodeList(doc.nodes) && Array.isArray(doc.defs || []);
}

function cleanNodes(nodes) {
  const out = [];
  for (const n of nodes) {
    if (n.type === "raw") {
      const tree = cleanInlineTree(n.tree);
      if (tree) out.push({ ...n, tree });
    } else out.push(n.type === "group" && Array.isArray(n.children) ? { ...n, children: cleanNodes(n.children) } : n);
  }
  return out;
}

/** Drawings saved by an older version are not trusted: the imported parts (defs, raw elements) go through the sanitiser again. */
export function cleanDoc(doc) {
  const defs = (doc.defs || []).map((d) => cleanInlineTree(d)).filter(Boolean);
  return { ...doc, defs, nodes: cleanNodes(doc.nodes) };
}

export function loadDoc(storage = typeof localStorage === "undefined" ? null : localStorage) {
  try {
    const doc = JSON.parse(storage?.getItem(KEY) || "null");
    return validDoc(doc) ? cleanDoc({ ...emptyDoc(doc.width, doc.height), ...doc }) : null;
  } catch {
    return null;
  }
}

/** Returns true when the drawing was stored. */
export function saveDoc(doc, storage = typeof localStorage === "undefined" ? null : localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(doc));
    return Boolean(storage);
  } catch {
    return false;
  }
}

export function clearDoc(storage = typeof localStorage === "undefined" ? null : localStorage) {
  try {
    storage?.removeItem(KEY);
  } catch {
    // nothing to do
  }
}

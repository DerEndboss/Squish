// Getting a shape ready for node editing: rectangles and ellipses become paths, a path's rotation is baked into its points.
import { transformSubs } from "../doc/path.js";
import { updateNodes } from "../doc/ops.js";
import { findNode, nodeMatrix, toPath } from "../doc/shapes.js";

const NOT_EDITABLE = new Set(["group", "text", "raw"]);

export function canEditNodes(n) {
  return Boolean(n) && !NOT_EDITABLE.has(n.type);
}

/** Returns the same document when the shape is already a plain path. */
export function prepareForNodeEdit(doc, id) {
  const n = findNode(doc.nodes, id);
  if (!canEditNodes(n)) return doc;
  const path = toPath(n);
  const baked = path.rot ? { ...path, rot: 0, subs: transformSubs(path.subs, nodeMatrix(path)) } : path;
  return baked === n ? doc : { ...doc, nodes: updateNodes(doc.nodes, new Set([id]), () => baked) };
}

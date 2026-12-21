// Tree operations on a list of nodes (bottom to top). All pure: they return new lists and share every untouched node.
import { applyMatrix, boxCenter, createGroup, findNode, flipNode, translateNode, uid, unionBoxes, worldBox } from "./shapes.js";

/** Replaces every node whose id is in `ids` by fn(node). Does not look inside a replaced node. */
export function updateNodes(nodes, ids, fn) {
  let changed = false;
  const out = nodes.map((n) => {
    if (ids.has(n.id)) {
      const next = fn(n);
      if (next !== n) changed = true;
      return next;
    }
    if (n.type !== "group") return n;
    const kids = updateNodes(n.children, ids, fn);
    if (kids === n.children) return n;
    changed = true;
    return { ...n, children: kids };
  });
  return changed ? out : nodes;
}

export function removeNodes(nodes, ids) {
  const out = [];
  for (const n of nodes) {
    if (ids.has(n.id)) continue;
    if (n.type === "group") {
      const kids = removeNodes(n.children, ids);
      if (!kids.length) continue;
      out.push(kids === n.children ? n : { ...n, children: kids });
    } else {
      out.push(n);
    }
  }
  return out;
}

/** Document order of all ids (depth first, bottom to top). */
export function orderOf(nodes, out = []) {
  for (const n of nodes) {
    out.push(n.id);
    if (n.type === "group") orderOf(n.children, out);
  }
  return out;
}

/** Selected ids without those that have a selected ancestor, in document order. */
export function topSelection(nodes, ids) {
  const set = new Set(ids);
  const out = [];
  const visit = (list, inside) => {
    for (const n of list) {
      const selected = set.has(n.id);
      if (selected && !inside) out.push(n.id);
      if (n.type === "group") visit(n.children, inside || selected);
    }
  };
  visit(nodes, false);
  return out;
}

/** { parent, list, index } of a node, parent is null for the top level. */
export function locate(nodes, id, parent = null) {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === id) return { parent, list: nodes, index: i };
    if (nodes[i].type === "group") {
      const hit = locate(nodes[i].children, id, nodes[i]);
      if (hit) return hit;
    }
  }
  return null;
}

/** The ids from the top level down to (and including) the node. */
export function ancestry(nodes, id, trail = []) {
  for (const n of nodes) {
    if (n.id === id) return [...trail, n.id];
    if (n.type === "group") {
      const hit = ancestry(n.children, id, [...trail, n.id]);
      if (hit) return hit;
    }
  }
  return null;
}

function mapLists(nodes, ids, fn) {
  let changed = false;
  const mapped = nodes.map((n) => {
    if (n.type !== "group") return n;
    const kids = mapLists(n.children, ids, fn);
    if (kids === n.children) return n;
    changed = true;
    return { ...n, children: kids };
  });
  const here = nodes.some((n) => ids.has(n.id)) ? fn(changed ? mapped : nodes) : changed ? mapped : nodes;
  return here;
}

const STEPS = {
  front: (list, ids) => [...list.filter((n) => !ids.has(n.id)), ...list.filter((n) => ids.has(n.id))],
  back: (list, ids) => [...list.filter((n) => ids.has(n.id)), ...list.filter((n) => !ids.has(n.id))],
  forward: (list, ids) => {
    const out = [...list];
    for (let i = out.length - 2; i >= 0; i--) if (ids.has(out[i].id) && !ids.has(out[i + 1].id)) [out[i], out[i + 1]] = [out[i + 1], out[i]];
    return out;
  },
  backward: (list, ids) => {
    const out = [...list];
    for (let i = 1; i < out.length; i++) if (ids.has(out[i].id) && !ids.has(out[i - 1].id)) [out[i], out[i - 1]] = [out[i - 1], out[i]];
    return out;
  },
};

/** Changes the stacking order of the selection inside its parent: front, back, forward, backward. */
export function reorder(nodes, ids, direction) {
  const set = new Set(ids);
  const step = STEPS[direction];
  return step ? mapLists(nodes, set, (list) => step(list, set)) : nodes;
}

/** Wraps the selected nodes in a group placed at the highest of them. Returns { nodes, groupId }. */
export function groupNodes(nodes, ids) {
  const top = topSelection(nodes, ids);
  if (top.length < 2) return { nodes, groupId: null };
  const picked = top.map((id) => findNode(nodes, id));
  const anchor = locate(nodes, top.at(-1));
  const group = createGroup(picked);
  const rest = removeNodes(nodes, new Set(top));
  const parentId = anchor.parent ? anchor.parent.id : null;
  const siblings = anchor.parent ? anchor.parent.children : nodes;
  // where the group lands among the siblings that stay: after those that were below the topmost picked node
  const before = siblings.slice(0, anchor.index).filter((n) => !top.includes(n.id)).length;
  const insertAt = (list) => {
    const copy = [...list];
    copy.splice(before, 0, group);
    return copy;
  };
  if (!parentId) return { nodes: insertAt(rest), groupId: group.id };
  const next = updateNodes(rest, new Set([parentId]), (p) => ({ ...p, children: insertAt(p.children) }));
  return { nodes: next, groupId: group.id };
}

/** Replaces each selected group by its children. Returns { nodes, ids } (the freed children). */
export function ungroupNodes(nodes, ids) {
  const set = new Set(ids);
  const freed = [];
  const visit = (list) =>
    list.flatMap((n) => {
      if (n.type !== "group") return [n];
      if (set.has(n.id)) {
        freed.push(...n.children.map((c) => c.id));
        return n.children;
      }
      const kids = visit(n.children);
      return [{ ...n, children: kids }];
    });
  return { nodes: visit(nodes), ids: freed };
}

export function cloneNode(n) {
  const copy = { ...n, id: uid() };
  if (n.type === "group") copy.children = n.children.map(cloneNode);
  return copy;
}

/** Copies of the selected nodes, offset by (dx, dy), placed right above their originals. Returns { nodes, ids }. */
export function duplicateNodes(nodes, ids, dx = 12, dy = 12) {
  const top = topSelection(nodes, ids);
  const made = new Map(top.map((id) => [id, translateNode(cloneNode(findNode(nodes, id)), dx, dy)]));
  const visit = (list) =>
    list.flatMap((n) => {
      if (made.has(n.id)) return [n, made.get(n.id)];
      if (n.type !== "group") return [n];
      const kids = visit(n.children);
      return [kids === n.children ? n : { ...n, children: kids }];
    });
  return { nodes: visit(nodes), ids: [...made.values()].map((n) => n.id) };
}

/** Inserts clones of detached nodes (clipboard) on top of the artboard, offset by (dx, dy). */
export function pasteNodes(nodes, clipboard, dx = 16, dy = 16) {
  const copies = clipboard.map((n) => translateNode(cloneNode(n), dx, dy));
  return { nodes: [...nodes, ...copies], ids: copies.map((n) => n.id) };
}

/** Moves a node next to another one ("before" = below it, "after" = above it) or into a group ("into"). */
export function moveNode(nodes, id, targetId, where) {
  if (id === targetId) return nodes;
  const moving = findNode(nodes, id);
  const target = findNode(nodes, targetId);
  if (!moving || !target) return nodes;
  if (moving.type === "group" && findNode(moving.children, targetId)) return nodes;
  const without = removeNodes(nodes, new Set([id]));
  if (where === "into" && target.type === "group") {
    return updateNodes(without, new Set([targetId]), (g) => ({ ...g, children: [...g.children, moving] }));
  }
  const spot = locate(without, targetId);
  if (!spot) return nodes;
  const place = (list) => {
    const at = list.findIndex((n) => n.id === targetId);
    const copy = [...list];
    copy.splice(where === "before" ? at : at + 1, 0, moving);
    return copy;
  };
  if (!spot.parent) return place(without);
  return updateNodes(without, new Set([spot.parent.id]), (p) => ({ ...p, children: place(p.children) }));
}

// ---------- align and distribute ----------

function boxesOf(nodes, ids) {
  return topSelection(nodes, ids).map((id) => ({ id, box: worldBox(findNode(nodes, id)) })).filter((e) => e.box);
}

const ALIGN = {
  left: (b, ref) => [ref.x - b.x, 0],
  hcenter: (b, ref) => [boxCenter(ref).x - boxCenter(b).x, 0],
  right: (b, ref) => [ref.x + ref.w - (b.x + b.w), 0],
  top: (b, ref) => [0, ref.y - b.y],
  vcenter: (b, ref) => [0, boxCenter(ref).y - boxCenter(b).y],
  bottom: (b, ref) => [0, ref.y + ref.h - (b.y + b.h)],
};

/** Aligns to the selection's own bounds, or to `artboard` ({ x, y, w, h }) when only one node is selected. */
export function alignNodes(nodes, ids, mode, artboard) {
  const list = boxesOf(nodes, ids);
  const fn = ALIGN[mode];
  if (!list.length || !fn) return nodes;
  const ref = list.length === 1 && artboard ? artboard : unionBoxes(list.map((e) => e.box));
  let out = nodes;
  for (const { id, box } of list) {
    const [dx, dy] = fn(box, ref);
    out = updateNodes(out, new Set([id]), (n) => translateNode(n, dx, dy));
  }
  return out;
}

/** Equal gaps between three or more nodes along an axis ("h" or "v"). */
export function distributeNodes(nodes, ids, axis) {
  const list = boxesOf(nodes, ids);
  if (list.length < 3) return nodes;
  const pos = axis === "h" ? "x" : "y";
  const size = axis === "h" ? "w" : "h";
  const sorted = [...list].sort((a, b) => a.box[pos] - b.box[pos]);
  const first = sorted[0].box;
  const last = sorted.at(-1).box;
  const total = sorted.reduce((sum, e) => sum + e.box[size], 0);
  const gap = (last[pos] + last[size] - first[pos] - total) / (sorted.length - 1);
  let cursor = first[pos];
  let out = nodes;
  for (const { id, box } of sorted) {
    const delta = cursor - box[pos];
    out = updateNodes(out, new Set([id]), (n) => (axis === "h" ? translateNode(n, delta, 0) : translateNode(n, 0, delta)));
    cursor += box[size] + gap;
  }
  return out;
}

/** Mirrors a single node about its own centre, several nodes about the centre of their joint box. */
export function flipNodes(nodes, ids, axis) {
  const top = topSelection(nodes, ids);
  if (top.length === 1) return updateNodes(nodes, new Set(top), (n) => flipNode(n, axis));
  const box = unionBoxes(boxesOf(nodes, top).map((e) => e.box));
  if (!box) return nodes;
  const c = boxCenter(box);
  const M = axis === "x" ? [-1, 0, 0, 1, 2 * c.x, 0] : [1, 0, 0, -1, 0, 2 * c.y];
  return updateNodes(nodes, new Set(top), (n) => applyMatrix(n, M));
}

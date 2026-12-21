// Everything the toolbar buttons, the inspector and the keyboard can do, built for the current state.
import { removeNode } from "../doc/path.js";
import { docToSvg } from "../doc/serialize.js";
import { rememberCopy } from "./clipboard.js";
import { alignNodes, distributeNodes, duplicateNodes, flipNodes, groupNodes, pasteNodes, reorder, topSelection, ungroupNodes, updateNodes } from "../doc/ops.js";
import { findNode } from "../doc/shapes.js";
import { deleteIds, translateIds } from "./actions.js";
import { docOf } from "./store.js";

export function makeCommands(state, dispatch) {
  const doc = docOf(state);
  const sel = state.sel;
  const commit = (nodes, ids) => dispatch({ type: "commit", doc: nodes === doc ? doc : { ...doc, nodes }, ...(ids ? { sel: ids } : {}) });
  const has = sel.length > 0;
  const top = () => topSelection(doc.nodes, sel);
  const step = state.grid.snap ? state.grid.size : 1;

  const copy = () => {
    const nodes = top().map((id) => findNode(doc.nodes, id)).filter(Boolean);
    if (nodes.length) {
      dispatch({ type: "clip", nodes });
      rememberCopy(docToSvg({ ...doc, nodes }));
    }
    return nodes.length > 0;
  };
  const removeSelectedNodes = () => {
    const path = findNode(doc.nodes, sel[0]);
    const keys = [...state.nodeSel].map((k) => k.split(":").map(Number)).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
    let subs = path.subs;
    for (const [si, ni] of keys) subs = removeNode(subs, si, ni);
    dispatch({ type: "commit", doc: { ...doc, nodes: updateNodes(doc.nodes, new Set([path.id]), (n) => ({ ...n, subs, poly: undefined })) } });
    dispatch({ type: "nodeSel", keys: [] });
  };

  return {
    undo: () => dispatch({ type: "undo" }),
    redo: () => dispatch({ type: "redo" }),
    setTool: (tool) => dispatch({ type: "tool", tool }),
    selectAll: () => dispatch({ type: "select", ids: doc.nodes.filter((n) => !n.locked && !n.hidden).map((n) => n.id) }),
    deselect: () => dispatch({ type: "select", ids: [] }),
    remove: () => {
      if (state.tool === "node" && state.nodeSel.length && sel.length === 1) return removeSelectedNodes();
      return has ? commit(deleteIds(doc, sel).nodes, []) : undefined;
    },
    duplicate: () => {
      if (!has) return;
      const r = duplicateNodes(doc.nodes, sel, step * 2, step * 2);
      commit(r.nodes, r.ids);
    },
    copy,
    cut: () => {
      if (copy()) commit(deleteIds(doc, sel).nodes, []);
    },
    paste: () => {
      if (!state.clip.length) return false;
      const r = pasteNodes(doc.nodes, state.clip, step * 2, step * 2);
      commit(r.nodes, r.ids);
      return true;
    },
    group: () => {
      const r = groupNodes(doc.nodes, sel);
      if (r.groupId) commit(r.nodes, [r.groupId]);
    },
    ungroup: () => {
      const groups = top().filter((id) => findNode(doc.nodes, id)?.type === "group");
      if (!groups.length) return;
      const r = ungroupNodes(doc.nodes, groups);
      commit(r.nodes, r.ids);
    },
    order: (direction) => has && commit(reorder(doc.nodes, sel, direction)),
    flip: (axis) => has && commit(flipNodes(doc.nodes, sel, axis)),
    align: (mode) => has && commit(alignNodes(doc.nodes, sel, mode, { x: 0, y: 0, w: doc.width, h: doc.height })),
    distribute: (axis) => has && commit(distributeNodes(doc.nodes, sel, axis)),
    nudge: (dx, dy) => has && commit(translateIds(doc, sel, dx * step, dy * step).nodes),
    toggle: (ids, prop) => {
      const nodes = ids.map((id) => findNode(doc.nodes, id)).filter(Boolean);
      const next = !nodes.every((n) => n[prop]);
      commit(updateNodes(doc.nodes, new Set(ids), (n) => ({ ...n, [prop]: next })));
    },
    rename: (id, name) => commit(updateNodes(doc.nodes, new Set([id]), (n) => ({ ...n, name }))),
    zoom: (factor) => dispatch({ type: "zoom", factor }),
    fit: () => dispatch({ type: "fit" }),
    actualSize: () => dispatch({ type: "zoom-to", z: 1 }),
    step,
  };
}

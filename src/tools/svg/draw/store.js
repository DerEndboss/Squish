// The editor state as a pure reducer: the document with its undo history, the selection, the tool and the view.
// Gestures (dragging, drawing) update the document "live" without making undo steps and end with one step.
import { commit, createHistory, redo, replace, undo } from "../doc/history.js";
import { emptyDoc, findNode, walk } from "../doc/shapes.js";
import { prepareForNodeEdit } from "./nodeedit.js";
import { fitView, viewAtZoom, zoomAround } from "./viewmath.js";

export const DEFAULT_DEFAULTS = {
  fill: "#e5322d",
  stroke: "none",
  sw: 3,
  cap: "round",
  join: "round",
  dash: "",
  opacity: 1,
  sides: 5,
  star: false,
  inner: 0.5,
};

export function gridFor(width, height) {
  const longest = Math.max(width, height);
  if (longest <= 64) return 1;
  if (longest <= 256) return 8;
  return 16;
}

export function initialState(doc = emptyDoc(512, 512)) {
  return {
    hist: createHistory(doc),
    base: null,
    sel: [],
    tool: "select",
    view: { z: 1, x: 0, y: 0 },
    size: { w: 800, h: 600 },
    fitted: false,
    grid: { show: true, snap: true, size: gridFor(doc.width, doc.height) },
    defaults: DEFAULT_DEFAULTS,
    draft: null,
    nodeSel: [],
    clip: [],
    focusText: 0,
  };
}

export const docOf = (state) => state.hist.present;

/** The view in use: the stored one once the user zoomed or panned, otherwise the one that fits the artboard. */
export function effectiveView(state) {
  return state.fitted ? state.view : fitView(docOf(state), state.size.w, state.size.h);
}

function pruneSelection(state, hist) {
  const doc = hist.present;
  const ids = new Set();
  walk(doc.nodes, (n) => ids.add(n.id));
  return state.sel.filter((id) => ids.has(id));
}

function apply(state, patch) {
  return { ...state, ...patch };
}

const HANDLERS = {
  tool: (s, a) => {
    const next = apply(s, { tool: a.tool, draft: null, nodeSel: [], ...(a.prepare ? { sel: [a.prepare] } : {}) });
    const id = a.prepare || (a.tool === "node" && s.sel.length === 1 ? s.sel[0] : null);
    if (!id || a.tool !== "node") return next;
    const doc = prepareForNodeEdit(docOf(s), id);
    return doc === docOf(s) ? next : apply(next, { hist: commit(s.hist, doc, s.hist.present), base: null });
  },
  select: (s, a) => apply(s, { sel: a.ids, nodeSel: [] }),
  view: (s, a) => apply(s, { view: a.view, fitted: true }),
  size: (s, a) => (Math.abs(s.size.w - a.size.w) < 1 && Math.abs(s.size.h - a.size.h) < 1 ? s : apply(s, { size: a.size })),
  fit: (s) => apply(s, { fitted: false }),
  zoom: (s, a) => apply(s, { view: zoomAround(effectiveView(s), a.factor, s.size.w / 2, s.size.h / 2), fitted: true }),
  "zoom-to": (s, a) => apply(s, { view: viewAtZoom(docOf(s), s.size.w, s.size.h, a.z), fitted: true }),
  grid: (s, a) => apply(s, { grid: { ...s.grid, ...a.patch } }),
  defaults: (s, a) => apply(s, { defaults: { ...s.defaults, ...a.patch } }),
  draft: (s, a) => apply(s, { draft: a.draft }),
  nodeSel: (s, a) => apply(s, { nodeSel: a.keys }),
  clip: (s, a) => apply(s, { clip: a.nodes }),
  "focus-text": (s) => apply(s, { focusText: s.focusText + 1 }),
  /** One undo step. `sel` optionally replaces the selection in the same step. */
  commit: (s, a) => {
    const hist = commit(s.hist, a.doc, s.base || s.hist.present);
    return apply(s, { hist, base: null, ...(a.sel ? { sel: a.sel } : {}) });
  },
  /** Live document change during a gesture. */
  live: (s, a) => apply(s, { hist: replace(s.hist, a.doc), base: s.base || s.hist.present }),
  /** Ends a gesture: everything since the first live change becomes one step. */
  end: (s, a) => {
    if (!s.base) return a.sel ? apply(s, { sel: a.sel }) : s;
    const hist = commit(s.hist, s.hist.present, s.base);
    return apply(s, { hist, base: null, ...(a.sel ? { sel: a.sel } : {}) });
  },
  /** Throws away the live change of an interrupted gesture. */
  cancel: (s) => (s.base ? apply(s, { hist: replace(s.hist, s.base), base: null, draft: null }) : apply(s, { draft: null })),
  undo: (s) => {
    const hist = undo(s.hist);
    return apply(s, { hist, base: null, sel: pruneSelection(s, hist), draft: null, nodeSel: [] });
  },
  redo: (s) => {
    const hist = redo(s.hist);
    return apply(s, { hist, base: null, sel: pruneSelection(s, hist), draft: null, nodeSel: [] });
  },
  /** A new document: history starts over. */
  reset: (s, a) => ({ ...initialState(a.doc), view: s.view, size: s.size, fitted: false, defaults: s.defaults, clip: s.clip, tool: "select" }),
};

export function reducer(state, action) {
  const fn = HANDLERS[action.type];
  return fn ? fn(state, action) : state;
}

/** Selected nodes that still exist. */
export function selectedNodes(state) {
  const doc = docOf(state);
  return state.sel.map((id) => findNode(doc.nodes, id)).filter(Boolean);
}

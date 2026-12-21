// What a pointer does with each tool. Every tool is { down, move, up, dbl? } and receives a context:
//   ctx.state    latest editor state          ctx.doc     its document
//   ctx.dispatch reducer dispatch             ctx.zoom    current zoom
//   ctx.drag     { current } the running gesture (null when idle)
// Moves during a gesture dispatch "live" document changes; "up" ends the gesture so it becomes one undo step.
import { moveAnchor, moveHandle, nearestOnSubs, node, splitSegment, toggleSmooth } from "../doc/path.js";
import { rotate } from "../doc/matrix.js";
import { ancestry, topSelection, updateNodes } from "../doc/ops.js";
import { FONTS, applyMatrix, createText, findNode, unionBoxes, worldBox } from "../doc/shapes.js";
import { translateIds } from "./actions.js";
import { buildAtPoint, buildShape, CREATE_TOOLS, isTiny, pencilToPath, penToPath, styleFrom } from "./create.js";
import { boxesIntersect, rectFromPoints, resizeMatrix, rotationDelta, selectionFrame, snapPoint, snapValue } from "./geometry.js";

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const nodesOf = (ctx, ids = ctx.state.sel) => ids.map((id) => findNode(ctx.doc.nodes, id)).filter(Boolean);

function snapped(ctx, p) {
  const { grid } = ctx.state;
  return snapPoint(p, grid.size, grid.snap);
}

function applyTo(doc, ids, fn) {
  return { ...doc, nodes: updateNodes(doc.nodes, new Set(ids), fn) };
}

// ---------- select ----------

function hitId(e) {
  return e.target?.closest?.("[data-nid]")?.getAttribute("data-nid") || null;
}

function startMove(ctx, p, ids, clickId) {
  const top = topSelection(ctx.doc.nodes, ids);
  const box = unionBoxes(top.map((id) => worldBox(findNode(ctx.doc.nodes, id))));
  ctx.drag.current = { kind: "move", start: p, base: ctx.doc, ids: top, box, moved: false, clickId };
}

function startHandle(ctx, handle, p) {
  const nodes = nodesOf(ctx);
  const frame = selectionFrame(nodes);
  if (!frame) return;
  const ids = topSelection(ctx.doc.nodes, ctx.state.sel);
  ctx.drag.current = { kind: handle === "rot" ? "rotate" : "resize", handle, frame, base: ctx.doc, ids, start: p };
}

function startMarquee(ctx, e, p) {
  const add = e.shiftKey;
  ctx.drag.current = { kind: "marquee", start: p, add, prior: add ? ctx.state.sel : [], base: ctx.doc };
  if (!add) ctx.dispatch({ type: "select", ids: [] });
}

function selectDown(ctx, e, p) {
  const handle = e.target?.getAttribute?.("data-handle");
  if (handle) return startHandle(ctx, handle, p);
  const id = hitId(e);
  if (!id) return startMarquee(ctx, e, p);
  const top = ancestry(ctx.doc.nodes, id)?.[0] || id;
  const sel = ctx.state.sel;
  if (e.shiftKey) return toggleInSelection(ctx, p, top);
  if (!sel.includes(top)) ctx.dispatch({ type: "select", ids: [top] });
  return startMove(ctx, p, sel.includes(top) ? sel : [top], top);
}

function toggleInSelection(ctx, p, top) {
  const sel = ctx.state.sel;
  const next = sel.includes(top) ? sel.filter((s) => s !== top) : [...sel, top];
  ctx.dispatch({ type: "select", ids: next });
  return next.includes(top) ? startMove(ctx, p, next, null) : undefined;
}

function moveGesture(ctx, e, p) {
  const d = ctx.drag.current;
  const raw = { x: p.x - d.start.x, y: p.y - d.start.y };
  if (!d.moved && Math.hypot(raw.x, raw.y) * ctx.zoom < 3) return;
  d.moved = true;
  let { x: dx, y: dy } = raw;
  if (e.shiftKey) {
    if (Math.abs(dx) > Math.abs(dy)) dy = 0;
    else dx = 0;
  }
  const { grid } = ctx.state;
  if (grid.snap) {
    dx = snapValue(d.box.x + dx, grid.size, true) - d.box.x;
    dy = snapValue(d.box.y + dy, grid.size, true) - d.box.y;
  }
  ctx.dispatch({ type: "live", doc: translateIds(d.base, d.ids, dx, dy) });
}

function resizeGesture(ctx, e, p) {
  const d = ctx.drag.current;
  const q = d.frame.rot === 0 ? snapped(ctx, p) : p;
  const m = resizeMatrix(d.frame, d.handle, q, { keepRatio: e.shiftKey, fromCenter: e.altKey });
  ctx.dispatch({ type: "live", doc: applyTo(d.base, d.ids, (n) => applyMatrix(n, m)) });
}

function rotateGesture(ctx, e, p) {
  const d = ctx.drag.current;
  const delta = rotationDelta(d.frame.center, d.start, p, { snap: e.shiftKey, base: d.frame.rot });
  const m = rotate(delta, d.frame.center.x, d.frame.center.y);
  ctx.dispatch({ type: "live", doc: applyTo(d.base, d.ids, (n) => applyMatrix(n, m)) });
}

function marqueeGesture(ctx, e, p) {
  const d = ctx.drag.current;
  ctx.dispatch({ type: "draft", draft: { kind: "marquee", rect: rectFromPoints(d.start, p) } });
}

function marqueeEnd(ctx, e, p) {
  const d = ctx.drag.current;
  const rect = rectFromPoints(d.start, p);
  ctx.dispatch({ type: "draft", draft: null });
  const small = rect.w * ctx.zoom < 3 && rect.h * ctx.zoom < 3;
  const inside = small ? [] : ctx.doc.nodes.filter((n) => !n.hidden && !n.locked && boxesIntersect(rect, worldBox(n) || { x: 1e9, y: 1e9, w: 0, h: 0 })).map((n) => n.id);
  const ids = d.add ? [...new Set([...d.prior, ...inside])] : inside;
  ctx.dispatch({ type: "select", ids });
}

function moveEnd(ctx, e) {
  const d = ctx.drag.current;
  if (!d.moved && d.clickId && !e.shiftKey && ctx.state.sel.length > 1) ctx.dispatch({ type: "select", ids: [d.clickId] });
  ctx.dispatch({ type: "end" });
}

const SELECT_MOVES = { move: moveGesture, resize: resizeGesture, rotate: rotateGesture, marquee: marqueeGesture };
const SELECT_ENDS = { move: moveEnd, marquee: marqueeEnd };

function selectMove(ctx, e, p) {
  const d = ctx.drag.current;
  if (d) SELECT_MOVES[d.kind]?.(ctx, e, p);
}

function selectUp(ctx, e, p) {
  const d = ctx.drag.current;
  if (!d) return;
  (SELECT_ENDS[d.kind] || ((c) => c.dispatch({ type: "end" })))(ctx, e, p);
}

function selectDbl(ctx, e) {
  const id = hitId(e);
  const hit = id ? findNode(ctx.doc.nodes, id) : null;
  if (!hit) return;
  ctx.dispatch({ type: "select", ids: [id] });
  if (hit.type === "text") ctx.dispatch({ type: "focus-text" });
  else if (hit.type !== "group") ctx.dispatch({ type: "tool", tool: "node", prepare: id });
}

// ---------- creation tools (rectangle, ellipse, line, polygon and star) ----------

function createDown(ctx, e, p) {
  const tool = ctx.state.tool;
  const start = snapped(ctx, p);
  const node0 = buildShape(tool, start, start, {}, ctx.state.defaults);
  ctx.drag.current = { kind: "create", tool, start, id: node0.id, base: ctx.doc };
}

function createMove(ctx, e, p) {
  const d = ctx.drag.current;
  if (!d) return;
  const end = snapped(ctx, p);
  if (isTiny(d.start, end, ctx.zoom)) return;
  const shape = { ...buildShape(d.tool, d.start, end, { shift: e.shiftKey, alt: e.altKey }, ctx.state.defaults), id: d.id };
  d.moved = true;
  ctx.dispatch({ type: "live", doc: { ...d.base, nodes: [...d.base.nodes, shape] } });
}

function createUp(ctx) {
  const d = ctx.drag.current;
  if (!d) return;
  if (d.moved) {
    ctx.dispatch({ type: "end", sel: [d.id] });
  } else {
    const size = Math.max(4, Math.round(Math.min(ctx.doc.width, ctx.doc.height) / 4));
    const shape = { ...buildAtPoint(d.tool, d.start, size, ctx.state.defaults), id: d.id };
    ctx.dispatch({ type: "commit", doc: { ...ctx.doc, nodes: [...ctx.doc.nodes, shape] }, sel: [d.id] });
  }
  ctx.dispatch({ type: "tool", tool: "select" });
}

// ---------- pen ----------

function penDraft(ctx) {
  return ctx.state.draft?.kind === "pen" ? ctx.state.draft : { kind: "pen", nodes: [], cursor: null };
}

/** Commits the pen path (needs two points) and clears the draft. */
export function finishPen(ctx, closed = false) {
  const draft = penDraft(ctx);
  ctx.dispatch({ type: "draft", draft: null });
  ctx.drag.current = null;
  if (draft.nodes.length < 2) return;
  const path = penToPath(draft.nodes, closed && draft.nodes.length >= 3, ctx.state.defaults);
  ctx.dispatch({ type: "commit", doc: { ...ctx.doc, nodes: [...ctx.doc.nodes, path] }, sel: [path.id] });
}

function penDown(ctx, e, p) {
  const draft = penDraft(ctx);
  const first = draft.nodes[0];
  if (first && draft.nodes.length >= 3 && dist(p, first) * ctx.zoom < 10) return finishPen(ctx, true);
  const q = snapped(ctx, p);
  const nodes = [...draft.nodes, node(q.x, q.y)];
  ctx.dispatch({ type: "draft", draft: { ...draft, nodes, cursor: q } });
  ctx.drag.current = { kind: "pen-handle", index: nodes.length - 1 };
  return undefined;
}

function penMove(ctx, e, p) {
  const draft = penDraft(ctx);
  const d = ctx.drag.current;
  const q = snapped(ctx, p);
  if (!draft.nodes.length) return;
  if (!d) {
    ctx.dispatch({ type: "draft", draft: { ...draft, cursor: q } });
    return;
  }
  const nodes = draft.nodes.map((n, i) => (i === d.index && dist(q, n) * ctx.zoom > 3 ? { ...n, ox: q.x, oy: q.y, ix: 2 * n.x - q.x, iy: 2 * n.y - q.y } : n));
  ctx.dispatch({ type: "draft", draft: { ...draft, nodes, cursor: q } });
}

function penUp(ctx) {
  ctx.drag.current = null;
}

// ---------- pencil ----------

function pencilDown(ctx, e, p) {
  ctx.drag.current = { kind: "pencil", pts: [p] };
  ctx.dispatch({ type: "draft", draft: { kind: "pencil", pts: [p] } });
}

function pencilMove(ctx, e, p) {
  const d = ctx.drag.current;
  if (!d || dist(p, d.pts.at(-1)) * ctx.zoom < 2) return;
  d.pts = [...d.pts, p];
  ctx.dispatch({ type: "draft", draft: { kind: "pencil", pts: d.pts } });
}

function pencilUp(ctx) {
  const d = ctx.drag.current;
  ctx.drag.current = null;
  ctx.dispatch({ type: "draft", draft: null });
  const path = d ? pencilToPath(d.pts, 2 / ctx.zoom, ctx.state.defaults) : null;
  if (path) ctx.dispatch({ type: "commit", doc: { ...ctx.doc, nodes: [...ctx.doc.nodes, path] }, sel: [path.id] });
}

// ---------- text ----------

function textUp(ctx, e, p) {
  const defaults = ctx.state.defaults;
  const side = Math.min(ctx.doc.width, ctx.doc.height);
  const size = Math.max(8, Math.round(side / 16));
  const at = snapped(ctx, p);
  const fill = defaults.fill === "none" ? "#2a1f1c" : defaults.fill;
  const text = createText(at.x, at.y + size * 0.8, "Text", { ...styleFrom(defaults), fill, stroke: "none", size, font: FONTS[0].stack });
  ctx.dispatch({ type: "commit", doc: { ...ctx.doc, nodes: [...ctx.doc.nodes, text] }, sel: [text.id] });
  ctx.dispatch({ type: "tool", tool: "select" });
  ctx.dispatch({ type: "focus-text" });
}

// ---------- node editing ----------

const withPath = (doc, id, fn) => applyTo(doc, [id], (n) => (n.type === "path" ? { ...n, subs: fn(n.subs), poly: undefined } : n));

function pathNodeOf(ctx) {
  const n = nodesOf(ctx)[0];
  return n && n.type === "path" && ctx.state.sel.length === 1 ? n : null;
}

function keyOf(el, attr) {
  const v = el?.getAttribute?.(attr);
  return v ? v.split(":") : null;
}

function nodeDown(ctx, e, p) {
  const path = pathNodeOf(ctx);
  const anchor = keyOf(e.target, "data-node");
  const ctrl = keyOf(e.target, "data-ctrl");
  if (path && anchor) {
    const [si, ni] = anchor.map(Number);
    const key = `${si}:${ni}`;
    const nodeSel = e.shiftKey ? [...new Set([...ctx.state.nodeSel, key])] : [key];
    ctx.dispatch({ type: "nodeSel", keys: nodeSel });
    const n = path.subs[si].nodes[ni];
    ctx.drag.current = { kind: "anchor", id: path.id, si, ni, start: p, orig: { x: n.x, y: n.y }, base: ctx.doc, moved: false };
  } else if (path && ctrl) {
    const [si, ni, which] = [Number(ctrl[0]), Number(ctrl[1]), ctrl[2]];
    ctx.drag.current = { kind: "ctrl", id: path.id, si, ni, which, base: ctx.doc };
  } else {
    nodeBackground(ctx, e, p, path);
  }
}

function nodeBackground(ctx, e, p, path) {
  const id = hitId(e);
  if (path && id === path.id) {
    const hit = nearestOnSubs(path.subs, p);
    if (hit && hit.dist * ctx.zoom < 14) {
      const subs = splitSegment(path.subs, hit.sub, hit.seg, hit.t);
      ctx.dispatch({ type: "commit", doc: withPath(ctx.doc, path.id, () => subs) });
      ctx.dispatch({ type: "nodeSel", keys: [`${hit.sub}:${hit.seg + 1}`] });
      return;
    }
  }
  if (id) ctx.dispatch({ type: "select", ids: [ancestry(ctx.doc.nodes, id)?.[0] || id] });
  else ctx.dispatch({ type: "nodeSel", keys: [] });
}

function anchorMove(ctx, e, p) {
  const d = ctx.drag.current;
  const path = findNode(d.base.nodes, d.id);
  const target = snapped(ctx, { x: d.orig.x + p.x - d.start.x, y: d.orig.y + p.y - d.start.y });
  if (!d.moved && dist(p, d.start) * ctx.zoom < 3) return;
  d.moved = true;
  ctx.dispatch({ type: "live", doc: withPath(d.base, d.id, () => moveAnchor(path.subs, d.si, d.ni, target.x - d.orig.x, target.y - d.orig.y)) });
}

function ctrlMove(ctx, e, p) {
  const d = ctx.drag.current;
  const path = findNode(d.base.nodes, d.id);
  const q = snapped(ctx, p);
  ctx.dispatch({ type: "live", doc: withPath(d.base, d.id, () => moveHandle(path.subs, d.si, d.ni, d.which, q, e.altKey)) });
}

function nodeMove(ctx, e, p) {
  const d = ctx.drag.current;
  if (d?.kind === "anchor") anchorMove(ctx, e, p);
  else if (d?.kind === "ctrl") ctrlMove(ctx, e, p);
}

function nodeUp(ctx) {
  if (ctx.drag.current) ctx.dispatch({ type: "end" });
}

function nodeDbl(ctx, e) {
  const path = pathNodeOf(ctx);
  const anchor = keyOf(e.target, "data-node");
  if (!path || !anchor) return;
  const [si, ni] = anchor.map(Number);
  ctx.dispatch({ type: "commit", doc: withPath(ctx.doc, path.id, (subs) => toggleSmooth(subs, si, ni)) });
}

// ---------- the table ----------

const create = { down: createDown, move: createMove, up: createUp };

export const TOOLS = {
  select: { down: selectDown, move: selectMove, up: selectUp, dbl: selectDbl },
  node: { down: nodeDown, move: nodeMove, up: nodeUp, dbl: nodeDbl },
  pen: { down: penDown, move: penMove, up: penUp },
  pencil: { down: pencilDown, move: pencilMove, up: pencilUp },
  text: { down: () => {}, move: () => {}, up: textUp },
  hand: { down: () => {}, move: () => {}, up: () => {} },
  ...Object.fromEntries(CREATE_TOOLS.map((t) => [t, create])),
};

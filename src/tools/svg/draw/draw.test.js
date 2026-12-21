import { describe, expect, it, vi } from "vitest";
import { createEllipse, createGroup, createRect, emptyDoc, localBox } from "../doc/shapes.js";
import { apply, rotate } from "../doc/matrix.js";
import { initialState, reducer, docOf, gridFor } from "./store.js";
import { handleHit, angleAround, constrainAngle, constrainSquare, rectFromPoints, resizeMatrix, rotationDelta, selectionFrame, snapValue } from "./geometry.js";
import { applyMatrix } from "../doc/shapes.js";
import { dashKind, dashPreset, readBox, setBox, setPolygon, setRadius, setRotationOf, setStyle, translateIds } from "./actions.js";
import { createPolygon } from "../doc/shapes.js";
import { fadeFor } from "./useScrollCue.js";
import { controlOwnsKey, handleKey } from "./shortcuts.js";

const docWith = (...nodes) => ({ ...emptyDoc(200, 200), nodes });

describe("editor store", () => {
  it("makes one undo step for a whole gesture", () => {
    const a = createRect(0, 0, 10, 10);
    let s = initialState(docWith(a));
    s = reducer(s, { type: "live", doc: docWith({ ...a, x: 5 }) });
    s = reducer(s, { type: "live", doc: docWith({ ...a, x: 9 }) });
    s = reducer(s, { type: "end" });
    expect(docOf(s).nodes[0].x).toBe(9);
    s = reducer(s, { type: "undo" });
    expect(docOf(s).nodes[0].x).toBe(0);
    s = reducer(s, { type: "redo" });
    expect(docOf(s).nodes[0].x).toBe(9);
  });
  it("cancels a gesture back to where it started", () => {
    const a = createRect(0, 0, 10, 10);
    let s = initialState(docWith(a));
    s = reducer(s, { type: "live", doc: docWith({ ...a, x: 50 }) });
    s = reducer(s, { type: "cancel" });
    expect(docOf(s).nodes[0].x).toBe(0);
    expect(s.hist.past).toHaveLength(0);
  });
  it("drops selected ids that no longer exist after undo", () => {
    const a = createRect(0, 0, 10, 10);
    const b = createRect(20, 0, 10, 10);
    let s = initialState(docWith(a));
    s = reducer(s, { type: "commit", doc: docWith(a, b), sel: [b.id] });
    expect(s.sel).toEqual([b.id]);
    s = reducer(s, { type: "undo" });
    expect(s.sel).toEqual([]);
  });
  it("starts history over for a new document and keeps defaults", () => {
    let s = initialState();
    s = reducer(s, { type: "defaults", patch: { fill: "#123456" } });
    s = reducer(s, { type: "commit", doc: docWith(createRect(0, 0, 1, 1)) });
    s = reducer(s, { type: "reset", doc: emptyDoc(24, 24) });
    expect(s.hist.past).toHaveLength(0);
    expect(docOf(s).width).toBe(24);
    expect(s.defaults.fill).toBe("#123456");
  });
  it("picks a grid size by artboard", () => {
    expect([gridFor(24, 24), gridFor(128, 128), gridFor(1920, 1080)]).toEqual([1, 8, 16]);
  });
});

describe("selection frame and handles", () => {
  it("frames one rotated node in its own axes and many nodes as a box", () => {
    const r = { ...createRect(0, 0, 100, 40), rot: 90 };
    const f = selectionFrame([r]);
    expect(f.rot).toBe(90);
    const multi = selectionFrame([createRect(0, 0, 10, 10), createRect(20, 20, 10, 10)]);
    expect(multi.box).toEqual({ x: 0, y: 0, w: 30, h: 30 });
    expect(selectionFrame([])).toBeNull();
  });
  it("resizes from a corner handle, keeping the opposite corner fixed", () => {
    const r = createRect(10, 10, 100, 50);
    const f = selectionFrame([r]);
    const m = resizeMatrix(f, "se", { x: 210, y: 110 });
    const out = applyMatrix(r, m);
    expect([out.x, out.y, out.w, out.h]).toEqual([10, 10, 200, 100]);
  });
  it("keeps the ratio with shift and resizes from the centre with alt", () => {
    const r = createRect(0, 0, 100, 50);
    const f = selectionFrame([r]);
    const kept = applyMatrix(r, resizeMatrix(f, "se", { x: 200, y: 60 }, { keepRatio: true }));
    expect(kept.w / kept.h).toBeCloseTo(2);
    const centred = applyMatrix(r, resizeMatrix(f, "e", { x: 150, y: 25 }, { fromCenter: true }));
    expect(centred.x).toBeCloseTo(-50);
    expect(centred.w).toBeCloseTo(200);
  });
  it("resizes along the node's own axes when rotated", () => {
    const r = { ...createRect(0, 0, 100, 40), rot: 90 };
    const f = selectionFrame([r]);
    // the east handle of a node turned 90 degrees clockwise points down: drag it further down
    const east = f.handles.e;
    const out = applyMatrix(r, resizeMatrix(f, "e", { x: east.x, y: east.y + 100 }));
    expect(out.w).toBeCloseTo(200);
    expect(out.h).toBeCloseTo(40);
    expect(out.rot).toBeCloseTo(90);
  });
  it("never collapses to zero", () => {
    const r = createRect(0, 0, 100, 50);
    const f = selectionFrame([r]);
    const out = applyMatrix(r, resizeMatrix(f, "e", { x: 0, y: 25 }));
    expect(out.w).toBeGreaterThan(0);
  });
  it("measures rotation around the centre and snaps to 15 degrees", () => {
    const c = { x: 0, y: 0 };
    expect(angleAround(c, { x: 0, y: -10 })).toBeCloseTo(0);
    expect(angleAround(c, { x: 10, y: 0 })).toBeCloseTo(90);
    expect(rotationDelta(c, { x: 0, y: -10 }, { x: 10, y: 0 })).toBeCloseTo(90);
    expect(rotationDelta(c, { x: 0, y: -10 }, { x: 10, y: -8 }, { snap: true })).toBe(45);
  });
  it("snaps and constrains", () => {
    expect(snapValue(13, 8, true)).toBe(16);
    expect(snapValue(13, 8, false)).toBe(13);
    expect(constrainSquare({ x: 0, y: 0 }, { x: 30, y: -10 })).toEqual({ x: 30, y: -30 });
    const a = constrainAngle({ x: 0, y: 0 }, { x: 10, y: 1 });
    expect(a.y).toBeCloseTo(0);
    expect(rectFromPoints({ x: 5, y: 9 }, { x: 1, y: 2 })).toEqual({ x: 1, y: 2, w: 4, h: 7 });
  });
});

describe("inspector actions", () => {
  const a = createRect(10, 10, 40, 20);
  const g = createGroup([createRect(0, 0, 10, 10), createEllipse(30, 30, 5, 5)]);
  it("sets style on groups through to their children", () => {
    const doc = setStyle(docWith(g), [g.id], { fill: "#000000", opacity: 0.5 });
    expect(doc.nodes[0].opacity).toBe(0.5);
    expect(doc.nodes[0].children.every((c) => c.fill === "#000000" && c.opacity === 1)).toBe(true);
  });
  it("reads and writes position and size", () => {
    const doc = docWith(a);
    expect(readBox([a])).toEqual({ x: 10, y: 10, w: 40, h: 20, rot: 0 });
    const moved = setBox(doc, [a.id], { x: 0, y: 5 });
    expect(readBox(moved.nodes)).toMatchObject({ x: 0, y: 5, w: 40, h: 20 });
    const grown = setBox(doc, [a.id], { w: 80, h: 10 });
    expect(readBox(grown.nodes)).toMatchObject({ x: 10, y: 10, w: 80, h: 10 });
  });
  it("resizes a rotated node without moving its top left corner in its own frame", () => {
    const r = { ...createRect(0, 0, 100, 20), rot: 90 };
    const out = setBox(docWith(r), [r.id], { w: 200 });
    const n = out.nodes[0];
    expect(n.w).toBeCloseTo(200);
    expect(n.rot).toBeCloseTo(90);
    const corner = (node) => apply(rotate(node.rot, node.x + node.w / 2, node.y + node.h / 2), node.x, node.y);
    expect(corner(n).x).toBeCloseTo(corner(r).x);
    expect(corner(n).y).toBeCloseTo(corner(r).y);
  });
  it("sizes a multi selection as one box", () => {
    const b = createRect(100, 0, 10, 10);
    const doc = setBox(docWith(a, b), [a.id, b.id], { w: 200 });
    const box = readBox(doc.nodes);
    expect(box.w).toBeCloseTo(200);
    expect(box.x).toBeCloseTo(10);
  });
  it("sets rotation, radius and polygon sides", () => {
    expect(setRotationOf(docWith(a), a.id, 30).nodes[0].rot).toBe(30);
    expect(setRadius(docWith(a), [a.id], 6).nodes[0].rx).toBe(6);
    const star = createPolygon(0, 0, 100, 100, 5, null);
    const out = setPolygon(docWith(star), star.id, { sides: 8, inner: 0.4 });
    expect(out.nodes[0].subs[0].nodes).toHaveLength(16);
    expect(localBox(out.nodes[0]).w).toBeCloseTo(localBox(star).w);
  });
  it("moves by id and builds dash presets", () => {
    expect(translateIds(docWith(a), [a.id], 5, 5).nodes[0].x).toBe(15);
    expect(dashPreset("dashed", 2).dash).toBe("6 4");
    expect(dashPreset("dotted", 2)).toEqual({ dash: "0 4", cap: "round" });
    expect([dashKind(""), dashKind("6 4"), dashKind("0 4")]).toEqual(["solid", "dashed", "dotted"]);
  });
});

import { buildAtPoint, buildShape, isTiny, pencilToPath, penToPath } from "./create.js";
import { moveAnchor, moveHandle, nearestOnSubs, node, parseD, removeNode, splitSegment, subsToD, toggleSmooth } from "../doc/path.js";
import { DEFAULT_DEFAULTS } from "./store.js";

describe("creation tools", () => {
  const d = DEFAULT_DEFAULTS;
  it("drags a rectangle, square with shift, from the centre with alt", () => {
    const r = buildShape("rect", { x: 10, y: 10 }, { x: 50, y: 30 }, {}, d);
    expect([r.x, r.y, r.w, r.h]).toEqual([10, 10, 40, 20]);
    const sq = buildShape("rect", { x: 0, y: 0 }, { x: 40, y: 10 }, { shift: true }, d);
    expect(sq.w).toBe(sq.h);
    const centred = buildShape("rect", { x: 50, y: 50 }, { x: 60, y: 70 }, { alt: true }, d);
    expect([centred.x, centred.y, centred.w, centred.h]).toEqual([40, 30, 20, 40]);
  });
  it("makes ellipses, lines and stars", () => {
    const e = buildShape("ellipse", { x: 0, y: 0 }, { x: 20, y: 10 }, {}, d);
    expect([e.cx, e.cy, e.rx, e.ry]).toEqual([10, 5, 10, 5]);
    const l = buildShape("line", { x: 0, y: 0 }, { x: 10, y: 1 }, { shift: true }, d);
    expect(l.fill).toBe("none");
    expect(l.stroke).not.toBe("none");
    const star = buildShape("polygon", { x: 0, y: 0 }, { x: 40, y: 40 }, {}, { ...d, star: true, sides: 6 });
    expect(star.subs[0].nodes).toHaveLength(12);
  });
  it("treats a click as a default sized shape", () => {
    expect(isTiny({ x: 0, y: 0 }, { x: 1, y: 1 }, 1)).toBe(true);
    expect(isTiny({ x: 0, y: 0 }, { x: 1, y: 1 }, 10)).toBe(false);
    const r = buildAtPoint("rect", { x: 100, y: 100 }, 40, d);
    expect([r.x, r.y, r.w]).toEqual([80, 80, 40]);
  });
  it("finishes pen and pencil drawings", () => {
    const nodes = [node(0, 0), node(10, 0), node(10, 10)];
    expect(penToPath(nodes, true, d).fill).toBe(d.fill);
    expect(penToPath(nodes, false, d).fill).toBe("none");
    const pts = Array.from({ length: 30 }, (_, i) => ({ x: i * 3, y: Math.sin(i / 3) * 8 }));
    expect(pencilToPath(pts, 1, d).subs[0].nodes.length).toBeGreaterThan(2);
    expect(pencilToPath([{ x: 1, y: 1 }], 1, d)).toBeNull();
  });
});

describe("node editing", () => {
  const square = () => parseD("M0 0L100 0L100 100L0 100Z");
  it("finds the nearest point and splits a segment there", () => {
    const hit = nearestOnSubs(square(), { x: 50, y: -3 });
    expect(hit.seg).toBe(0);
    expect(hit.dist).toBeCloseTo(3, 0);
    const out = splitSegment(square(), 0, hit.seg, hit.t);
    expect(out[0].nodes).toHaveLength(5);
    expect(out[0].nodes[1].x).toBeCloseTo(50, 0);
    expect(subsToD(out)).toContain("L");
  });
  it("splits a curve without changing its shape", () => {
    const subs = parseD("M0 0C0 100 100 100 100 0");
    const out = splitSegment(subs, 0, 0, 0.5);
    expect(out[0].nodes).toHaveLength(3);
    expect(out[0].nodes[1].x).toBeCloseTo(50);
    expect(out[0].nodes[1].y).toBeCloseTo(75);
  });
  it("toggles between corner and smooth", () => {
    const smooth = toggleSmooth(square(), 0, 1);
    expect(smooth[0].nodes[1].ox).not.toBeNull();
    const corner = toggleSmooth(smooth, 0, 1);
    expect(corner[0].nodes[1].ox).toBeNull();
  });
  it("moves anchors with their handles and mirrors smooth handles", () => {
    const base = toggleSmooth(square(), 0, 1);
    const moved = moveAnchor(base, 0, 1, 5, 5);
    expect(moved[0].nodes[1].x).toBe(105);
    expect(moved[0].nodes[1].ox - base[0].nodes[1].ox).toBeCloseTo(5);
    const n = base[0].nodes[1];
    const dragged = moveHandle(base, 0, 1, "out", { x: n.x, y: n.y + 30 });
    const m = dragged[0].nodes[1];
    expect(m.ix).toBeCloseTo(n.x);
    expect(m.iy).toBeLessThan(n.y);
    const free = moveHandle(base, 0, 1, "out", { x: n.x, y: n.y + 30 }, true);
    expect(free[0].nodes[1].ix).toBeCloseTo(n.ix);
  });
  it("removes nodes but keeps a path alive", () => {
    expect(removeNode(square(), 0, 0)[0].nodes).toHaveLength(3);
    const two = parseD("M0 0L5 5");
    expect(removeNode(two, 0, 0)).toHaveLength(0);
  });
});

import { prepareForNodeEdit } from "./nodeedit.js";
import { createPath } from "../doc/shapes.js";

describe("node edit preparation", () => {
  it("turns shapes into paths and bakes rotation", () => {
    const r = { ...createRect(0, 0, 100, 50), rot: 90 };
    const doc = prepareForNodeEdit(docWith(r), r.id);
    const p = doc.nodes[0];
    expect(p.type).toBe("path");
    expect(p.rot).toBe(0);
    expect(localBox(p).w).toBeCloseTo(50);
    expect(localBox(p).h).toBeCloseTo(100);
    const again = prepareForNodeEdit(doc, r.id);
    expect(again).toBe(doc);
    expect(prepareForNodeEdit(docWith(createPath([])), "nope").nodes).toHaveLength(1);
  });
  it("is applied when the node tool is chosen", () => {
    const r = createRect(0, 0, 10, 10);
    let s = initialState(docWith(r));
    s = reducer(s, { type: "select", ids: [r.id] });
    s = reducer(s, { type: "tool", tool: "node" });
    expect(docOf(s).nodes[0].type).toBe("path");
    s = reducer(s, { type: "undo" });
    expect(docOf(s).nodes[0].type).toBe("rect");
  });
});

import { cssColor, hexToHsv, hexToRgb, hsvToHex, normalizeHex, rgbToHex } from "./color.js";
import { effectiveView } from "./store.js";

describe("colour helpers", () => {
  it("normalises hex input", () => {
    expect(normalizeHex("#ABC")).toBe("#aabbcc");
    expect(normalizeHex("e5322d")).toBe("#e5322d");
    expect(normalizeHex("red")).toBeNull();
    expect(normalizeHex("#12")).toBeNull();
  });
  it("round trips through HSV", () => {
    for (const hex of ["#e5322d", "#2f80ed", "#7ac74f", "#000000", "#ffffff", "#8a817c"]) expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    expect(rgbToHex(hexToRgb("#102030"))).toBe("#102030");
    expect(cssColor("none")).toBe("transparent");
    expect(cssColor("#fff")).toBe("#fff");
  });
});

describe("view in the store", () => {
  it("fits until the user zooms, then keeps their view", () => {
    let s = initialState(docWith());
    s = reducer(s, { type: "size", size: { w: 1000, h: 500 } });
    const fit = effectiveView(s);
    expect(fit.z).toBeCloseTo((500 - 80) / 200);
    s = reducer(s, { type: "zoom", factor: 2 });
    expect(effectiveView(s).z).toBeCloseTo(fit.z * 2);
    s = reducer(s, { type: "fit" });
    expect(effectiveView(s).z).toBeCloseTo(fit.z);
    s = reducer(s, { type: "zoom-to", z: 1 });
    expect(effectiveView(s).z).toBe(1);
  });
});

describe("touch handles", () => {
  it("are 44px for fingers on a big shape and shrink only as far as small shapes need", () => {
    const big = { w: 400, h: 300 };
    expect(handleHit(big, 1, true)).toBe(44);
    expect(handleHit({ w: 80, h: 80 }, 1, true)).toBeCloseTo(80 / 2.2, 5);
    expect(handleHit({ w: 10, h: 10 }, 1, true)).toBe(28);
    expect(handleHit(big, 1, false)).toBe(20);
  });
});

describe("scroll cue", () => {
  it("says which edge of a strip still has content", () => {
    expect(fadeFor(0, 300, 300)).toBe("none");
    expect(fadeFor(0, 300, 500)).toBe("end");
    expect(fadeFor(100, 300, 500)).toBe("both");
    expect(fadeFor(200, 300, 500)).toBe("start");
  });
});

describe("keys and focused controls", () => {
  const press = (key, html, extra = {}) => {
    document.body.innerHTML = html;
    return { key, target: document.body.firstElementChild, ...extra };
  };
  const cmds = () => ({ nudge: vi.fn(), remove: vi.fn(), setTool: vi.fn() });

  it("leaves Enter, Space and the arrows to a focused link, button, tab or slider", () => {
    expect(controlOwnsKey(press("Enter", '<a href="#/edit">Edit</a>'))).toBe(true);
    expect(controlOwnsKey(press("Enter", "<button>Zoom in</button>"))).toBe(true);
    expect(controlOwnsKey(press(" ", '<div role="tab">Layers</div>'))).toBe(true);
    expect(controlOwnsKey(press("ArrowLeft", '<div role="slider"></div>'))).toBe(true);
    expect(controlOwnsKey(press("Enter", "<svg><g></g></svg>"))).toBe(false);
  });

  it("keeps Delete, Escape and the tool letters for the editor even on a focused button", () => {
    expect(controlOwnsKey(press("Delete", "<button>Layer</button>"))).toBe(false);
    expect(controlOwnsKey(press("Escape", "<button>Layer</button>"))).toBe(false);
    expect(controlOwnsKey(press("r", "<button>Layer</button>"))).toBe(false);
  });

  it("does not claim Enter when there is no pen path to finish, so the browser default stays", () => {
    const extra = { enter: () => false };
    expect(handleKey({ key: "Enter" }, cmds(), extra)).toBe(false);
    expect(handleKey({ key: "Enter" }, cmds(), { enter: () => true })).toBe(true);
  });

  it("still handles the arrows and Delete on the canvas", () => {
    const c = cmds();
    expect(handleKey({ key: "ArrowRight", shiftKey: true }, c, {})).toBe(true);
    expect(c.nudge).toHaveBeenCalledWith(10, 0);
    expect(handleKey({ key: "Delete" }, c, {})).toBe(true);
    expect(c.remove).toHaveBeenCalled();
  });
});

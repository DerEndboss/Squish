import { describe, expect, it } from "vitest";
import { IDENTITY, decompose, invert, mul, parseTransform, rotate, scale, translate, apply } from "./matrix.js";
import { boundsOfSubs, parseD, polygonSubs, simplify, smoothStroke, subsToD } from "./path.js";
import {
  applyMatrix, createEllipse, createLine, createPolygon, createRect, createText, createGroup, emptyDoc,
  flipNode, localBox, regenPolygon, setRotation, worldBox, toPath, countNodes,
} from "./shapes.js";
import { docToSvg, docToTree } from "./serialize.js";
import { parseSvg, notEditable } from "./parse.js";
import { alignNodes, distributeNodes, duplicateNodes, groupNodes, moveNode, reorder, removeNodes, topSelection, ungroupNodes, updateNodes } from "./ops.js";
import { commit, createHistory, redo, replace, undo } from "./history.js";

const close = (a, b, d = 6) => expect(a).toBeCloseTo(b, d);

describe("matrix", () => {
  it("multiplies and inverts", () => {
    const m = mul(translate(10, 5), mul(rotate(30), scale(2, 3)));
    const inv = invert(m);
    const p = apply(inv, ...Object.values(apply(m, 7, 9)));
    close(p.x, 7);
    close(p.y, 9);
  });
  it("decomposes translate * rotate * scale", () => {
    const d = decompose(mul(translate(4, 6), mul(rotate(25), scale(2, 3))));
    close(d.rot, 25);
    close(d.sx, 2);
    close(d.sy, 3);
    close(d.skew, 0);
  });
  it("reads a mirror as a flipped x scale", () => {
    const d = decompose([-1, 0, 0, 1, 10, 0]);
    close(d.rot, 0);
    close(d.sx, -1);
    close(d.sy, 1);
  });
  it("parses transform lists", () => {
    const m = parseTransform("translate(10 20) scale(2)");
    expect(m).toEqual([2, 0, 0, 2, 10, 20]);
    expect(parseTransform("")).toBe(IDENTITY);
    expect(parseTransform("bogus(1)")).toBeNull();
  });
});

describe("path maths", () => {
  it("round trips path data", () => {
    const d = "M10 10L50 10C60 10 70 20 70 30L10 30Z";
    expect(subsToD(parseD(d))).toBe(d);
  });
  it("handles relative commands, H/V, arcs and quadratics", () => {
    const subs = parseD("m10 10h20v20h-20z M50 50 a10 10 0 0 1 20 0 q5 5 10 0");
    expect(subs).toHaveLength(2);
    expect(subs[0].closed).toBe(true);
    expect(subs[0].nodes).toHaveLength(4);
    const b = boundsOfSubs([subs[1]]);
    close(b.x, 50, 3);
    close(b.y, 40, 3);
  });
  it("merges a closing segment that ends on the start", () => {
    expect(parseD("M0 0L10 0L10 10L0 0Z")[0].nodes).toHaveLength(3);
  });
  it("rejects malformed data", () => {
    expect(parseD("M10 L")).toBeNull();
    expect(parseD("hello")).toBeNull();
  });
  it("measures tight bounds of curves", () => {
    const b = boundsOfSubs(parseD("M0 0C0 100 100 100 100 0"));
    close(b.h, 75, 3);
  });
  it("simplifies and smooths a freehand stroke", () => {
    const pts = Array.from({ length: 50 }, (_, i) => ({ x: i, y: Math.sin(i / 8) * 10 + (i % 2) * 0.2 }));
    expect(simplify(pts, 1).length).toBeLessThan(pts.length);
    const nodes = smoothStroke(pts, 1);
    expect(nodes[0].ix).toBeNull();
    expect(nodes[1].ox).not.toBeNull();
  });
  it("builds polygons and stars", () => {
    expect(polygonSubs(0, 0, 100, 100, 5)[0].nodes).toHaveLength(5);
    expect(polygonSubs(0, 0, 100, 100, 5, 0.5)[0].nodes).toHaveLength(10);
  });
});

describe("shapes", () => {
  it("moves and rotates a rectangle without changing its size", () => {
    const r = createRect(10, 10, 40, 20);
    const t = applyMatrix(r, translate(5, 5));
    expect([t.x, t.y, t.w, t.h, t.rot]).toEqual([15, 15, 40, 20, 0]);
    const spun = applyMatrix(r, rotate(90, 30, 20));
    close(spun.rot, 90);
    close(spun.w, 40);
    close(spun.x + spun.w / 2, 30);
    close(spun.y + spun.h / 2, 20);
  });
  it("keeps stroke width when resizing, scales it when asked", () => {
    const r = { ...createRect(0, 0, 10, 10), stroke: "#000", sw: 4 };
    expect(applyMatrix(r, scale(2)).sw).toBe(4);
    expect(applyMatrix(r, scale(2), { scaleStroke: true }).sw).toBe(8);
  });
  it("resizes a rotated shape along its own axes", () => {
    const r = { ...createRect(0, 0, 100, 40), rot: 90 };
    const c = { x: 50, y: 20 };
    // stretch the rotated rectangle's local width by 2 about its centre
    const along = mul(rotate(90, c.x, c.y), mul(mul(translate(c.x, c.y), scale(2, 1)), mul(translate(-c.x, -c.y), rotate(-90, c.x, c.y))));
    const out = applyMatrix(r, along);
    close(out.w, 200);
    close(out.h, 40);
    close(out.rot, 90);
  });
  it("turns a skewed rectangle into a path", () => {
    const out = applyMatrix(createRect(0, 0, 10, 10), [1, 0, 0.5, 1, 0, 0]);
    expect(out.type).toBe("path");
    expect(boundsOfSubs(out.subs).w).toBeCloseTo(15);
  });
  it("sets the rotation and measures the rotated box", () => {
    const r = setRotation(createRect(0, 0, 100, 20), 90);
    const b = worldBox(r);
    close(b.w, 20);
    close(b.h, 100);
    const e = setRotation(createEllipse(50, 50, 40, 20), 90);
    close(worldBox(e).w, 40);
  });
  it("flips a path in place", () => {
    const p = createLine(0, 0, 10, 4);
    const f = flipNode(p, "x");
    expect(f.rot).toBe(0);
    close(f.subs[0].nodes[0].x, 10);
    close(f.subs[0].nodes[1].x, 0);
  });
  it("regenerates a star inside the same box", () => {
    const s = createPolygon(0, 0, 100, 100, 5, null);
    const star = regenPolygon(s, { sides: 6, inner: 0.5 });
    expect(star.subs[0].nodes).toHaveLength(12);
  });
  it("converts rounded rectangles and ellipses to paths", () => {
    expect(toPath(createRect(0, 0, 20, 20, {}, 4)).subs[0].nodes).toHaveLength(8);
    const e = toPath(createEllipse(10, 10, 10, 5));
    close(boundsOfSubs(e.subs).w, 20, 3);
  });
  it("sizes a group from its children", () => {
    const g = createGroup([createRect(0, 0, 10, 10), createRect(20, 20, 10, 10)]);
    expect(localBox(g)).toEqual({ x: 0, y: 0, w: 30, h: 30 });
    const moved = applyMatrix(g, translate(5, 0));
    expect(localBox(moved).x).toBe(5);
  });
});

describe("serialise and parse", () => {
  const sample = () => {
    const doc = emptyDoc(200, 100);
    doc.nodes = [
      { ...createRect(10, 10, 80, 40, { fill: "#112233", stroke: "#fff", sw: 3, dash: "4 2" }, 6), rot: 20 },
      createEllipse(150, 50, 20, 20),
      createLine(0, 0, 50, 50),
      createText(10, 90, "Hi <you>", { size: 20 }),
      createGroup([createPolygon(100, 60, 30, 30, 5, 0.5)]),
    ];
    return doc;
  };
  it("writes readable SVG with a viewBox", () => {
    const svg = docToSvg(sample());
    expect(svg).toContain('viewBox="0 0 200 100"');
    expect(svg).toContain("<circle");
    expect(svg).toContain("Hi &lt;you&gt;");
    expect(svg).toContain('transform="rotate(20 ');
    expect(svg).not.toContain("data-nid");
    expect(svg.split("\n").length).toBeGreaterThan(5);
  });
  it("round trips: parse(serialise(doc)) keeps geometry", () => {
    const first = docToSvg(sample());
    const parsed = parseSvg(first);
    expect(parsed.ok).toBe(true);
    expect(parsed.doc.width).toBe(200);
    expect(countNodes(parsed.doc.nodes)).toBe(countNodes(sample().nodes) + 0);
    const second = docToSvg(parsed.doc);
    // identical up to the generated ids
    expect(second).toBe(first);
  });
  it("bakes group and element transforms", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g transform="translate(10 20)"><rect width="10" height="10" transform="translate(5 5)"/></g></svg>';
    const { doc } = parseSvg(svg);
    const r = doc.nodes[0].children[0];
    expect([r.x, r.y, r.w, r.h]).toEqual([15, 25, 10, 10]);
  });
  it("applies inherited style and stylesheet classes", () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><style>.a{fill:#f00}</style><g stroke="#00f" stroke-width="2"><rect class="a" width="5" height="5"/><circle r="2" style="fill:#0f0"/></g></svg>';
    const { doc } = parseSvg(svg);
    const [rect, circle] = doc.nodes[0].children;
    expect([rect.fill, rect.stroke, rect.sw]).toEqual(["#f00", "#00f", 2]);
    expect(circle.fill).toBe("#0f0");
  });
  it("keeps gradients as defs and reports unknown elements", () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10"><defs><linearGradient id="g"><stop offset="0" stop-color="red"/></linearGradient></defs><rect width="5" height="5" fill="url(#g)"/><image href="data:image/png;base64,AAAA" width="2" height="2"/></svg>';
    const out = parseSvg(svg);
    expect(out.doc.defs).toHaveLength(1);
    expect(out.doc.nodes[0].fill).toBe("url(#g)");
    expect(notEditable(out.notes).map((n) => n.tag)).toContain("image");
    expect(docToSvg(out.doc)).toContain("linearGradient");
  });
  it("shifts content for a viewBox with an offset", () => {
    const { doc } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 10 50 50"><rect x="10" y="10" width="5" height="5"/></svg>');
    expect(doc.nodes[0].x).toBe(0);
    expect(doc.width).toBe(50);
  });
  it("fails cleanly on junk", () => {
    expect(parseSvg("not svg").ok).toBe(false);
    expect(parseSvg("<svg><rect></svg>").ok).toBe(false);
  });
  it("tags elements for the canvas when asked", () => {
    const tree = docToTree(sample(), { ids: true });
    expect(tree.c[0].a["data-nid"]).toBeTruthy();
  });
});

describe("tree operations", () => {
  const a = createRect(0, 0, 10, 10);
  const b = createRect(20, 0, 10, 10);
  const c = createRect(50, 0, 10, 10);
  const nodes = [a, b, c];
  it("reorders", () => {
    expect(reorder(nodes, [a.id], "front").map((n) => n.id)).toEqual([b.id, c.id, a.id]);
    expect(reorder(nodes, [c.id], "back").map((n) => n.id)).toEqual([c.id, a.id, b.id]);
    expect(reorder(nodes, [a.id], "forward").map((n) => n.id)).toEqual([b.id, a.id, c.id]);
    expect(reorder(nodes, [c.id], "backward").map((n) => n.id)).toEqual([a.id, c.id, b.id]);
  });
  it("groups and ungroups", () => {
    const { nodes: grouped, groupId } = groupNodes(nodes, [a.id, c.id]);
    expect(grouped).toHaveLength(2);
    expect(grouped.find((n) => n.id === groupId).children).toHaveLength(2);
    const free = ungroupNodes(grouped, [groupId]);
    expect(free.nodes).toHaveLength(3);
    expect(free.ids).toHaveLength(2);
  });
  it("duplicates with new ids above the original", () => {
    const out = duplicateNodes(nodes, [a.id]);
    expect(out.nodes).toHaveLength(4);
    expect(out.nodes[1].id).not.toBe(a.id);
    expect(out.nodes[1].x).toBe(12);
  });
  it("aligns and distributes", () => {
    const left = alignNodes(nodes, [a.id, b.id, c.id], "left");
    expect(left.map((n) => n.x)).toEqual([0, 0, 0]);
    const spread = distributeNodes(nodes, [a.id, b.id, c.id], "h");
    expect(spread.map((n) => n.x)).toEqual([0, 25, 50]);
    expect(alignNodes([a], [a.id], "right", { x: 0, y: 0, w: 100, h: 100 })[0].x).toBe(90);
  });
  it("removes and updates without touching other nodes", () => {
    expect(removeNodes(nodes, new Set([b.id]))).toHaveLength(2);
    const out = updateNodes(nodes, new Set([b.id]), (n) => ({ ...n, fill: "#000" }));
    expect(out[0]).toBe(a);
    expect(out[1].fill).toBe("#000");
    expect(updateNodes(nodes, new Set(["nope"]), (n) => n)).toBe(nodes);
  });
  it("moves nodes for layer dragging", () => {
    expect(moveNode(nodes, a.id, c.id, "after").map((n) => n.id)).toEqual([b.id, c.id, a.id]);
    const { nodes: grouped, groupId } = groupNodes(nodes, [b.id, c.id]);
    const into = moveNode(grouped, a.id, groupId, "into");
    expect(into).toHaveLength(1);
    expect(into[0].children).toHaveLength(3);
    expect(moveNode(grouped, groupId, b.id, "before")).toBe(grouped);
  });
  it("picks only top level selections", () => {
    const { nodes: grouped, groupId } = groupNodes(nodes, [a.id, b.id]);
    expect(topSelection(grouped, [groupId, a.id])).toEqual([groupId]);
  });
});

describe("history", () => {
  it("undoes, redoes and drops the future on a new step", () => {
    let h = createHistory("a");
    h = commit(h, "b");
    h = commit(h, "c");
    h = undo(h);
    expect(h.present).toBe("b");
    h = redo(h);
    expect(h.present).toBe("c");
    h = undo(undo(h));
    h = commit(h, "z");
    expect(h.future).toEqual([]);
    expect(h.present).toBe("z");
  });
  it("records one step for a whole drag", () => {
    let h = createHistory({ x: 0 });
    const base = h.present;
    h = replace(h, { x: 1 });
    h = replace(h, { x: 2 });
    h = commit(h, h.present, base);
    expect(h.past).toEqual([{ x: 0 }]);
    expect(undo(h).present).toEqual({ x: 0 });
  });
});

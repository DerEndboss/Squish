import { describe, expect, it } from "vitest";
import {
  arrowHead,
  dragObjectHandle,
  handlesOf,
  hitHandle,
  hitObject,
  isUsable,
  moveObject,
  newShape,
  newText,
  objectBox,
  overlayBox,
  snapAngle,
  stretchShape,
} from "./annotate.js";

const measure = (font, text) => text.length * 10;
const style = { fill: null, stroke: "#000000", width: 4 };
const textStyle = { size: 20, font: "sans", bold: false, italic: false, color: "#000000" };

describe("shapes", () => {
  it("stretches from the press point and normalises the box", () => {
    const s = stretchShape(newShape("rect", 50, 50, style), 50, 50, { x: 10, y: 20 });
    expect(objectBox(s, measure)).toEqual({ x: 10, y: 20, w: 40, h: 30 });
  });

  it("keeps a square with shift", () => {
    const s = stretchShape(newShape("ellipse", 0, 0, style), 0, 0, { x: 40, y: -10 }, true);
    const b = objectBox(s, measure);
    expect(b.w).toBe(b.h);
    expect(s.x2).toBe(40);
    expect(s.y2).toBe(-40);
  });

  it("snaps a line to 45 degree steps", () => {
    const p = snapAngle(0, 0, 100, 8);
    expect(p.y).toBeCloseTo(0);
    const q = snapAngle(0, 0, 50, 60);
    expect(q.x).toBeCloseTo(q.y);
  });

  it("hits a line near its segment only", () => {
    const l = { ...newShape("line", 0, 0, style), x2: 100, y2: 0 };
    expect(hitObject(l, { x: 50, y: 6 }, 8, measure)).toBe(true);
    expect(hitObject(l, { x: 50, y: 40 }, 8, measure)).toBe(false);
  });

  it("finds handles and drags a corner", () => {
    const r = { ...newShape("rect", 10, 10, style), x2: 110, y2: 60 };
    expect(handlesOf(r, measure)).toHaveLength(8);
    expect(hitHandle(r, { x: 111, y: 61 }, 6, measure)).toBe("se");
    const dragged = dragObjectHandle(r, "se", { x: 210, y: 160 }, measure);
    expect(objectBox(dragged, measure)).toEqual({ x: 10, y: 10, w: 200, h: 150 });
  });

  it("moves a line by moving both ends", () => {
    const l = { ...newShape("line", 0, 0, style), x2: 10, y2: 10 };
    expect(moveObject(l, 5, 7)).toMatchObject({ x1: 5, y1: 7, x2: 15, y2: 17 });
  });

  it("drags one end of a line", () => {
    const l = { ...newShape("arrow", 0, 0, style), x2: 10, y2: 10 };
    expect(dragObjectHandle(l, "p1", { x: -4, y: -2 }, measure)).toMatchObject({ x1: -4, y1: -2, x2: 10, y2: 10 });
  });

  it("builds an arrow head at the end point", () => {
    const a = { ...newShape("arrow", 0, 0, style), x2: 200, y2: 0 };
    const [tip, left, right] = arrowHead(a);
    expect(tip).toEqual({ x: 200, y: 0 });
    expect(left.x).toBeLessThan(200);
    expect(left.y).toBeCloseTo(-right.y);
  });

  it("drops accidental taps", () => {
    expect(isUsable(newShape("rect", 5, 5, style), measure)).toBe(false);
    expect(isUsable({ ...newShape("rect", 5, 5, style), x2: 50, y2: 50 }, measure)).toBe(true);
  });
});

describe("text", () => {
  it("measures a multi-line box", () => {
    const t = { ...newText(10, 20, textStyle), text: "hello\nhi" };
    expect(objectBox(t, measure)).toEqual({ x: 10, y: 20, w: 50, h: 50 });
  });

  it("is empty until something is typed", () => {
    const t = newText(0, 0, textStyle);
    expect(isUsable(t, measure)).toBe(false);
    expect(isUsable({ ...t, text: "x" }, measure)).toBe(true);
  });

  it("scales its size from the corner handle", () => {
    const t = { ...newText(0, 0, textStyle), text: "hello" };
    const bigger = dragObjectHandle(t, "se", { x: 100, y: 40 }, measure);
    expect(bigger.size).toBe(40);
    expect(hitHandle(t, { x: 51, y: 26 }, 6, measure)).toBe("se");
  });
});

describe("overlayBox", () => {
  it("pads a shape for its stroke and cuts it to the image", () => {
    const r = { ...newShape("rect", -50, 10, style), x2: 60, y2: 40 };
    const box = overlayBox(r, measure, 100, 100);
    expect(box.x).toBe(0);
    expect(box.y).toBe(6);
    expect(box.w).toBe(64);
  });

  it("leaves room for an arrow head", () => {
    const a = { ...newShape("arrow", 20, 20, { ...style, width: 10 }), x2: 80, y2: 20 };
    const box = overlayBox(a, measure, 200, 200);
    expect(box.x + box.w).toBeGreaterThan(80 + 40);
  });

  it("is null when the object is outside the image", () => {
    const r = { ...newShape("rect", 500, 500, style), x2: 600, y2: 600 };
    expect(overlayBox(r, measure, 100, 100)).toBeNull();
  });

  it("covers the text box with slack for slanted letters", () => {
    const t = { ...newText(10, 10, textStyle), text: "hello" };
    const box = overlayBox(t, measure, 400, 400);
    expect(box.x).toBeLessThan(10);
    expect(box.w).toBeGreaterThan(50);
  });
});

import { describe, expect, it } from "vitest";
import { frameGeometry, frameOffset, panBy, positionForKey, positionFromPointer } from "./compareMath.js";

describe("frameGeometry", () => {
  it("fits a wide picture into the box and the window equals the frame", () => {
    const g = frameGeometry({ imgW: 4000, imgH: 2000, boxW: 1000, boxH: 800, zoomed: false });
    expect(g).toMatchObject({ frameW: 1000, frameH: 500, viewW: 1000, viewH: 500, canPan: false });
  });

  it("fits a tall picture by height and may enlarge a small one", () => {
    expect(frameGeometry({ imgW: 1000, imgH: 4000, boxW: 1000, boxH: 800, zoomed: false })).toMatchObject({ frameW: 200, frameH: 800 });
    expect(frameGeometry({ imgW: 100, imgH: 50, boxW: 400, boxH: 400, zoomed: false })).toMatchObject({ frameW: 400, frameH: 200 });
  });

  it("shows the real size when zoomed and allows panning only when it overflows", () => {
    const big = frameGeometry({ imgW: 4000, imgH: 2000, boxW: 1000, boxH: 800, zoomed: true });
    expect(big).toMatchObject({ frameW: 4000, frameH: 2000, viewW: 1000, viewH: 800, canPan: true });
    const small = frameGeometry({ imgW: 300, imgH: 200, boxW: 1000, boxH: 800, zoomed: true });
    expect(small).toMatchObject({ viewW: 300, viewH: 200, canPan: false });
  });

  it("is empty until the box is measured", () => {
    expect(frameGeometry({ imgW: 10, imgH: 10, boxW: 0, boxH: 0, zoomed: false }).frameW).toBe(0);
  });
});

describe("pan", () => {
  const geo = { frameW: 4000, frameH: 2000, viewW: 1000, viewH: 800 };

  it("centres by default and clamps at the edges", () => {
    expect(frameOffset(geo, { x: 0.5, y: 0.5 })).toEqual({ x: -1500, y: -600 });
    expect(frameOffset(geo, { x: 0, y: 0 })).toEqual({ x: -0, y: -0 });
    expect(frameOffset(geo, { x: 3, y: -1 })).toEqual({ x: -3000, y: -0 });
  });

  it("moves the picture with the pointer", () => {
    expect(panBy({ x: 0.5, y: 0.5 }, -300, 0, geo).x).toBeCloseTo(0.6);
    expect(panBy({ x: 0.5, y: 0.5 }, 99999, 0, geo).x).toBe(0);
  });
});

describe("divider", () => {
  it("maps the pointer to a percentage inside the window", () => {
    expect(positionFromPointer(150, 100, 200)).toBe(25);
    expect(positionFromPointer(50, 100, 200)).toBe(0);
    expect(positionFromPointer(900, 100, 200)).toBe(100);
    expect(positionFromPointer(10, 0, 0)).toBe(50);
  });

  it("handles the slider keys", () => {
    expect(positionForKey(50, "ArrowRight")).toBe(52);
    expect(positionForKey(50, "ArrowLeft", true)).toBe(40);
    expect(positionForKey(99, "ArrowRight", true)).toBe(100);
    expect(positionForKey(50, "Home")).toBe(0);
    expect(positionForKey(50, "End")).toBe(100);
    expect(positionForKey(50, "a")).toBeNull();
  });
});

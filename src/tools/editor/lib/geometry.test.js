import { describe, expect, it } from "vitest";
import {
  applyMatrix,
  cropMatrix,
  flipMatrix,
  quarterTurnMatrix,
  clampRectInto,
  clampView,
  constrainRect,
  downscaleSteps,
  dragRect,
  fitRectToRatio,
  fitView,
  hitRectHandle,
  largestInscribedRect,
  limitPixels,
  percentDims,
  rectFromPoints,
  rectInsideRotated,
  resizeFrom,
  rotatedBoundsSize,
  roundRect,
  toDoc,
  toScreen,
  zoomAt,
} from "./geometry.js";

describe("rectangles", () => {
  it("normalises a drag in any direction", () => {
    expect(rectFromPoints(50, 40, 10, 10)).toEqual({ x: 10, y: 10, w: 40, h: 30 });
  });

  it("rounds to whole pixels without losing the far edge", () => {
    expect(roundRect({ x: 1.4, y: 2.6, w: 10.2, h: 5.1 })).toEqual({ x: 1, y: 3, w: 11, h: 5 });
  });

  it("moves a rectangle back inside the bounds", () => {
    expect(clampRectInto({ x: 90, y: -5, w: 30, h: 20 }, { w: 100, h: 100 })).toEqual({ x: 70, y: 0, w: 30, h: 20 });
    expect(clampRectInto({ x: 0, y: 0, w: 300, h: 20 }, { w: 100, h: 100 }).w).toBe(100);
  });
});

describe("dragRect", () => {
  const start = { x: 100, y: 100, w: 200, h: 100 };

  it("moves the east edge freely", () => {
    expect(dragRect(start, "e", 50, 99)).toEqual({ x: 100, y: 100, w: 250, h: 100 });
  });

  it("never collapses below the minimum size", () => {
    const out = dragRect(start, "w", 500, 0, { min: 10 });
    expect(out.w).toBe(10);
    expect(out.x + out.w).toBe(300);
  });

  it("keeps the ratio and the opposite corner when dragging a corner", () => {
    const out = dragRect(start, "se", 100, 0, { ratio: 2 });
    expect(out.w / out.h).toBeCloseTo(2);
    expect(out.x).toBe(100);
    expect(out.y).toBe(100);
    expect(out.w).toBe(300);
  });

  it("keeps the ratio when an edge is dragged and centres the other axis", () => {
    const out = dragRect(start, "s", 0, 100, { ratio: 2 });
    expect(out.h).toBe(200);
    expect(out.w).toBe(400);
    expect(out.x + out.w / 2).toBe(200);
  });

  it("anchors the bottom-right corner for a north-west drag", () => {
    const out = dragRect(start, "nw", -50, -50, { ratio: 2 });
    expect(out.x + out.w).toBeCloseTo(300);
    expect(out.y + out.h).toBeCloseTo(200);
  });
});

describe("constrainRect", () => {
  const inside = (r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= 100 && r.y + r.h <= 100;

  it("returns the target when it is valid", () => {
    const next = { x: 10, y: 10, w: 50, h: 50 };
    expect(constrainRect({ x: 0, y: 0, w: 20, h: 20 }, next, inside)).toBe(next);
  });

  it("stops at the boundary instead of leaving it", () => {
    const out = constrainRect({ x: 0, y: 0, w: 50, h: 50 }, { x: 0, y: 0, w: 200, h: 200 }, inside);
    expect(inside(out)).toBe(true);
    expect(out.w).toBeGreaterThan(95);
  });
});

describe("straighten bounds", () => {
  it("accepts the whole image at zero degrees and rejects it when rotated", () => {
    const full = { x: 0, y: 0, w: 400, h: 300 };
    expect(rectInsideRotated(full, 400, 300, 0)).toBe(true);
    expect(rectInsideRotated(full, 400, 300, 5)).toBe(false);
  });

  it("keeps the full frame at zero degrees", () => {
    const r = largestInscribedRect(400, 300, 0);
    expect(r).toEqual({ x: 0, y: 0, w: 400, h: 300 });
  });

  it("shrinks a square to 1/sqrt(2) when it is rotated 45 degrees", () => {
    const r = largestInscribedRect(100, 100, 45);
    expect(r.w).toBeCloseTo(100 / Math.SQRT2, 0);
    expect(r.w).toBeCloseTo(r.h, 3);
    expect(rectInsideRotated(r, 100, 100, 45, 0.02)).toBe(true);
  });

  it("keeps a requested ratio and stays inside the rotated image", () => {
    const r = largestInscribedRect(400, 300, 10, 1);
    expect(r.w).toBeCloseTo(r.h, 3);
    expect(rectInsideRotated(r, 400, 300, 10, 0.02)).toBe(true);
    expect(r.x + r.w / 2).toBeCloseTo(200, 3);
  });

  it("is symmetric for negative angles", () => {
    const a = largestInscribedRect(400, 300, 7);
    const b = largestInscribedRect(400, 300, -7);
    expect(a.w).toBeCloseTo(b.w, 3);
  });

  it("measures the bounding box of a rotated image", () => {
    const b = rotatedBoundsSize(100, 50, 90);
    expect(b.w).toBeCloseTo(50);
    expect(b.h).toBeCloseTo(100);
  });

  it("fits a rectangle to a ratio around its centre", () => {
    const out = fitRectToRatio({ x: 0, y: 0, w: 400, h: 400 }, 2);
    expect(out).toEqual({ x: 0, y: 100, w: 400, h: 200 });
  });
});

describe("hitRectHandle", () => {
  const r = { x: 100, y: 100, w: 200, h: 100 };

  it("finds corners, edges and the inside", () => {
    expect(hitRectHandle(r, 101, 99, 10)).toBe("nw");
    expect(hitRectHandle(r, 300, 150, 10)).toBe("e");
    expect(hitRectHandle(r, 200, 100, 10)).toBe("n");
    expect(hitRectHandle(r, 200, 150, 10)).toBe("move");
    expect(hitRectHandle(r, 20, 20, 10)).toBeNull();
  });
});

describe("resize maths", () => {
  it("keeps the aspect ratio when locked", () => {
    expect(resizeFrom(4000, 3000, "w", 1000, true)).toEqual({ w: 1000, h: 750 });
    expect(resizeFrom(4000, 3000, "h", 600, true)).toEqual({ w: 800, h: 600 });
  });

  it("changes one side only when unlocked", () => {
    expect(resizeFrom(4000, 3000, "w", 1000, false)).toEqual({ w: 1000, h: 3000 });
  });

  it("never produces a zero size", () => {
    expect(resizeFrom(10, 10, "w", 0, true)).toEqual({ w: 1, h: 1 });
    expect(percentDims(3, 3, 1)).toEqual({ w: 1, h: 1 });
  });

  it("computes percent sizes", () => {
    expect(percentDims(4000, 3000, 25)).toEqual({ w: 1000, h: 750 });
  });

  it("limits the pixel count and keeps the shape", () => {
    const out = limitPixels(8000, 6000, 12_000_000);
    expect(out.w * out.h).toBeLessThanOrEqual(12_000_000);
    expect(out.w / out.h).toBeCloseTo(8 / 6, 1);
    expect(limitPixels(100, 100, 1e6)).toEqual({ w: 100, h: 100 });
  });

  it("steps down by halves and ends on the target", () => {
    const steps = downscaleSteps(4000, 3000, 500, 375);
    expect(steps.at(-1)).toEqual({ w: 500, h: 375 });
    expect(steps[0]).toEqual({ w: 2000, h: 1500 });
    expect(downscaleSteps(100, 100, 100, 100)).toEqual([]);
    expect(downscaleSteps(100, 100, 70, 70)).toEqual([{ w: 70, h: 70 }]);
  });
});

describe("view", () => {
  it("fits an image into the viewport and centres it", () => {
    const v = fitView(1000, 800, 2000, 1000, 0);
    expect(v.zoom).toBe(0.5);
    expect(v.x).toBe(0);
    expect(v.y).toBe(150);
  });

  it("never enlarges past the cap when fitting", () => {
    expect(fitView(1000, 800, 100, 100).zoom).toBe(1);
  });

  it("keeps the point under the cursor fixed while zooming", () => {
    const v = { zoom: 1, x: 10, y: 20 };
    const next = zoomAt(v, 2, 110, 120);
    const before = toDoc(v, 110, 120);
    const after = toDoc(next, 110, 120);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("converts back and forth", () => {
    const v = { zoom: 2, x: 5, y: 7 };
    const s = toScreen(v, 10, 10);
    expect(toDoc(v, s.x, s.y)).toEqual({ x: 10, y: 10 });
  });

  it("does not let the image leave the viewport", () => {
    const v = clampView({ zoom: 1, x: -5000, y: 5000 }, 800, 600, 1000, 1000);
    expect(v.x).toBe(80 - 1000);
    expect(v.y).toBe(600 - 80);
  });
});

describe("canvas matrices", () => {
  it("turns a quarter clockwise: the top-left corner goes to the top-right", () => {
    const m = quarterTurnMatrix(400, 300, 1);
    expect(applyMatrix(m, 0, 0)).toEqual({ x: 300, y: 0 });
    expect(applyMatrix(m, 400, 300)).toEqual({ x: 0, y: 400 });
  });

  it("turns a quarter counter-clockwise: the top-left corner goes to the bottom-left", () => {
    const m = quarterTurnMatrix(400, 300, -1);
    expect(applyMatrix(m, 0, 0)).toEqual({ x: 0, y: 400 });
    expect(applyMatrix(m, 400, 0)).toEqual({ x: 0, y: 0 });
  });

  it("mirrors horizontally and vertically", () => {
    expect(applyMatrix(flipMatrix(400, 300, "h"), 10, 20)).toEqual({ x: 390, y: 20 });
    expect(applyMatrix(flipMatrix(400, 300, "v"), 10, 20)).toEqual({ x: 10, y: 280 });
  });

  it("only shifts when the crop is not straightened", () => {
    expect(cropMatrix({ x: 30, y: 40, w: 100, h: 100 }, 0, 400, 300).map((v) => v + 0)).toEqual([1, 0, 0, 1, -30, -40]);
  });

  it("keeps the image centre where the rotation leaves it", () => {
    const m = cropMatrix({ x: 0, y: 0, w: 400, h: 300 }, 12, 400, 300);
    const c = applyMatrix(m, 200, 150);
    expect(c.x).toBeCloseTo(200);
    expect(c.y).toBeCloseTo(150);
  });
});

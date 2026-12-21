import { describe, expect, it } from "vitest";
import { FIT, clampView, panBy, zoomAt } from "./view.js";

describe("zoom and pan", () => {
  it("keeps the point under the cursor fixed", () => {
    const v = zoomAt(FIT, 2, 100, 50, 400, 200);
    expect(v.z).toBe(2);
    // point (100, 50) in content space stays at (100, 50) on screen
    expect((100 - v.x) / v.z).toBeCloseTo(100);
    expect((50 - v.y) / v.z).toBeCloseTo(50);
  });
  it("never leaves the content", () => {
    const v = clampView({ z: 2, x: 50, y: -999 }, 400, 200);
    expect(v).toEqual({ z: 2, x: 0, y: -200 });
  });
  it("resets the offset at fit and caps the zoom", () => {
    expect(clampView({ z: 0.5, x: 10, y: 10 }, 100, 100)).toEqual(FIT);
    expect(zoomAt({ z: 30, x: 0, y: 0 }, 10, 0, 0, 100, 100).z).toBe(32);
  });
  it("pans within bounds", () => {
    expect(panBy({ z: 2, x: 0, y: 0 }, -30, 5, 100, 100)).toEqual({ z: 2, x: -30, y: 0 });
  });
});

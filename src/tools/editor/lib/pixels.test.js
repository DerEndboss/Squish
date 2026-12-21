import { describe, expect, it } from "vitest";
import {
  DEFAULT_ADJUST,
  applyAdjust,
  applyFilter,
  blurImage,
  blurSigmaFor,
  boxSizes,
  clipRect,
  fillRegion,
  isNeutralAdjust,
  pixelateRegion,
  runSteps,
  scaleStep,
  sharpenImage,
} from "./pixels.js";

function image(w, h, fill = [0, 0, 0, 255]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) data.set(fill, i * 4);
  return { data, width: w, height: h };
}

const px = (img, x, y) => [...img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4)];

describe("adjust", () => {
  it("leaves neutral settings untouched", () => {
    const img = image(2, 2, [10, 120, 250, 255]);
    expect(isNeutralAdjust(DEFAULT_ADJUST)).toBe(true);
    applyAdjust(img, DEFAULT_ADJUST);
    expect(px(img, 0, 0)).toEqual([10, 120, 250, 255]);
  });

  it("brightens and darkens", () => {
    const up = applyAdjust(image(1, 1, [100, 100, 100, 255]), { ...DEFAULT_ADJUST, brightness: 50 });
    const down = applyAdjust(image(1, 1, [100, 100, 100, 255]), { ...DEFAULT_ADJUST, brightness: -50 });
    expect(px(up, 0, 0)[0]).toBeGreaterThan(100);
    expect(px(down, 0, 0)[0]).toBeLessThan(100);
  });

  it("exposure moves the midtones the right way", () => {
    const up = applyAdjust(image(1, 1, [100, 100, 100, 255]), { ...DEFAULT_ADJUST, exposure: 50 });
    expect(px(up, 0, 0)[0]).toBeGreaterThan(130);
  });

  it("contrast pushes values away from the middle", () => {
    const img = image(2, 1);
    img.data.set([60, 60, 60, 255, 200, 200, 200, 255]);
    applyAdjust(img, { ...DEFAULT_ADJUST, contrast: 60 });
    expect(px(img, 0, 0)[0]).toBeLessThan(60);
    expect(px(img, 1, 0)[0]).toBeGreaterThan(200);
  });

  it("minus 100 saturation gives grey", () => {
    const img = applyAdjust(image(1, 1, [200, 50, 20, 255]), { ...DEFAULT_ADJUST, saturation: -100 });
    const [r, g, b] = px(img, 0, 0);
    expect(Math.abs(r - g)).toBeLessThanOrEqual(1);
    expect(Math.abs(g - b)).toBeLessThanOrEqual(1);
  });

  it("vibrance boosts muted colours more than vivid ones", () => {
    const muted = applyAdjust(image(1, 1, [140, 120, 110, 255]), { ...DEFAULT_ADJUST, vibrance: 100 });
    const vivid = applyAdjust(image(1, 1, [250, 20, 10, 255]), { ...DEFAULT_ADJUST, vibrance: 100 });
    const spread = (p) => Math.max(...p.slice(0, 3)) - Math.min(...p.slice(0, 3));
    expect(spread(px(muted, 0, 0)) / 30).toBeGreaterThan(1.6);
    expect(spread(px(vivid, 0, 0)) / 240).toBeLessThan(1.15);
  });

  it("warmth raises red and lowers blue, alpha is kept", () => {
    const img = applyAdjust(image(1, 1, [120, 120, 120, 77]), { ...DEFAULT_ADJUST, warmth: 80 });
    const [r, , b, a] = px(img, 0, 0);
    expect(r).toBeGreaterThan(120);
    expect(b).toBeLessThan(120);
    expect(a).toBe(77);
  });
});

describe("filters", () => {
  it("amount zero is the original, one is the full look", () => {
    const base = [200, 100, 50, 255];
    expect(px(applyFilter(image(1, 1, base), "sepia", 0), 0, 0)).toEqual(base);
    const full = px(applyFilter(image(1, 1, base), "invert", 1), 0, 0);
    expect(full).toEqual([55, 155, 205, 255]);
  });

  it("blends halfway", () => {
    const half = px(applyFilter(image(1, 1, [0, 0, 0, 255]), "invert", 0.5), 0, 0);
    expect(half[0]).toBeGreaterThanOrEqual(127);
    expect(half[0]).toBeLessThanOrEqual(128);
  });

  it("mono removes colour", () => {
    const [r, g, b] = px(applyFilter(image(1, 1, [255, 0, 0, 255]), "mono", 1), 0, 0);
    expect(r).toBe(g);
    expect(g).toBe(b);
  });

  it("ignores an unknown id", () => {
    expect(px(applyFilter(image(1, 1, [1, 2, 3, 255]), "nope", 1), 0, 0)).toEqual([1, 2, 3, 255]);
  });
});

describe("blur and sharpen", () => {
  it("produces odd box sizes", () => {
    for (const s of boxSizes(7)) expect(s % 2).toBe(1);
  });

  it("keeps a flat image flat", () => {
    const img = blurImage(image(9, 9, [90, 90, 90, 255]), 3);
    expect(px(img, 4, 4)).toEqual([90, 90, 90, 255]);
  });

  it("spreads a bright pixel but keeps the total light", () => {
    const img = image(21, 21);
    img.data.set([255, 255, 255, 255], (10 * 21 + 10) * 4);
    const before = img.data.reduce((s, v, i) => (i % 4 === 0 ? s + v : s), 0);
    blurImage(img, 2);
    const after = img.data.reduce((s, v, i) => (i % 4 === 0 ? s + v : s), 0);
    expect(px(img, 10, 10)[0]).toBeLessThan(120);
    expect(px(img, 12, 10)[0]).toBeGreaterThan(0);
    expect(Math.abs(after - before) / before).toBeLessThan(0.05);
  });

  it("does not darken the edge of transparent areas", () => {
    const img = image(8, 1, [255, 0, 0, 0]);
    for (let x = 0; x < 4; x += 1) img.data.set([255, 0, 0, 255], x * 4);
    blurImage(img, 1.5);
    const edge = px(img, 4, 0);
    expect(edge[3]).toBeGreaterThan(0);
    expect(edge[0]).toBeGreaterThan(240);
  });

  it("sharpening raises contrast across an edge", () => {
    const img = image(10, 1, [100, 100, 100, 255]);
    for (let x = 5; x < 10; x += 1) img.data.set([160, 160, 160, 255], x * 4);
    sharpenImage(img, 1.2, 1.5);
    expect(px(img, 4, 0)[0]).toBeLessThan(100);
    expect(px(img, 5, 0)[0]).toBeGreaterThan(160);
  });

  it("scales the blur amount with the image size", () => {
    expect(blurSigmaFor(100, 4000, 3000)).toBeGreaterThan(blurSigmaFor(100, 400, 300) * 9);
    expect(blurSigmaFor(0, 4000, 3000)).toBe(0);
  });
});

describe("regions", () => {
  it("clips a rectangle to the image", () => {
    expect(clipRect({ x: -5, y: 2, w: 20, h: 100 }, 10, 10)).toEqual({ x: 0, y: 2, w: 10, h: 8 });
  });

  it("pixelates only inside the rectangle and averages each block", () => {
    const img = image(4, 4);
    img.data.set([200, 0, 0, 255], 0);
    pixelateRegion(img, { x: 0, y: 0, w: 2, h: 2 }, 2);
    expect(px(img, 0, 0)[0]).toBe(50);
    expect(px(img, 1, 1)[0]).toBe(50);
    expect(px(img, 2, 2)).toEqual([0, 0, 0, 255]);
  });

  it("fills a region with a colour", () => {
    const img = fillRegion(image(3, 3), { x: 1, y: 1, w: 1, h: 1 }, [9, 8, 7, 255]);
    expect(px(img, 1, 1)).toEqual([9, 8, 7, 255]);
    expect(px(img, 0, 0)).toEqual([0, 0, 0, 255]);
  });
});

describe("steps", () => {
  it("scales lengths but not colours", () => {
    expect(scaleStep({ op: "blur", sigma: 8 }, 0.25).sigma).toBe(2);
    expect(scaleStep({ op: "region", rect: { x: 40, y: 40, w: 80, h: 80 } }, 0.5).rect).toEqual({ x: 20, y: 20, w: 40, h: 40 });
    expect(scaleStep({ op: "filter", id: "mono", amount: 1 }, 0.5).amount).toBe(1);
  });

  it("runs several steps in order", () => {
    const img = image(2, 2, [100, 100, 100, 255]);
    runSteps(img, [
      { op: "filter", id: "invert", amount: 1 },
      { op: "region", mode: "fill", rect: { x: 0, y: 0, w: 1, h: 1 }, color: "#102030" },
    ]);
    expect(px(img, 0, 0)).toEqual([16, 32, 48, 255]);
    expect(px(img, 1, 1)).toEqual([155, 155, 155, 255]);
  });
});

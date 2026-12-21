import { describe, expect, it } from "vitest";
import { editedBase, maxSideFor, scaledDims, searchQuality, targetBytes } from "./exportCalc.js";

describe("export maths", () => {
  it("scales dimensions and never returns zero", () => {
    expect(scaledDims(4000, 3000, 50)).toEqual({ w: 2000, h: 1500 });
    expect(scaledDims(3, 3, 1)).toEqual({ w: 1, h: 1 });
  });

  it("turns a scale into a long side for the engine", () => {
    expect(maxSideFor(4000, 3000, 100)).toBe(0);
    expect(maxSideFor(4000, 3000, 25)).toBe(1000);
  });

  it("names the edited file", () => {
    expect(editedBase("holiday photo.HEIC")).toBe("holiday photo-edited");
    expect(editedBase("a-edited.png")).toBe("a-edited");
    expect(editedBase("")).toBe("image-edited");
  });

  it("parses a target size", () => {
    expect(targetBytes("300", "kB")).toBe(300000);
    expect(targetBytes("1,5", "MB")).toBe(1500000);
    expect(targetBytes("", "kB")).toBeNull();
    expect(targetBytes("-2", "kB")).toBeNull();
  });
});

describe("searchQuality", () => {
  const curve = (q) => q * 1000;

  it("returns the top quality when it already fits", async () => {
    const out = await searchQuality(async (q) => curve(q), 500_000);
    expect(out).toEqual({ quality: 100, size: 100000, fits: true });
  });

  it("finds the highest quality under the limit within the run cap", async () => {
    let runs = 0;
    const out = await searchQuality(async (q) => {
      runs += 1;
      return curve(q);
    }, 62_500);
    expect(out.fits).toBe(true);
    expect(out.size).toBeLessThanOrEqual(62_500);
    expect(out.quality).toBeGreaterThanOrEqual(60);
    expect(runs).toBeLessThanOrEqual(7);
  });

  it("reports when nothing fits", async () => {
    const out = await searchQuality(async (q) => curve(q), 1000);
    expect(out.fits).toBe(false);
    expect(out.quality).toBe(5);
  });

  it("stops when asked to", async () => {
    let runs = 0;
    await searchQuality(async (q) => {
      runs += 1;
      return curve(q);
    }, 62_500, { shouldStop: () => runs >= 3 });
    expect(runs).toBe(3);
  });
});

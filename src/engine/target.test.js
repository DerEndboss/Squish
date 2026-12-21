import { describe, expect, it } from "vitest";
import { searchTarget, stepsFor } from "./target.js";

/** A fake encoder: size grows with the setting, and every call is recorded. */
function fake(sizeOf) {
  const calls = [];
  const encodeAt = async (value) => {
    calls.push(value);
    return new Uint8Array(sizeOf(value));
  };
  return { encodeAt, calls };
}

describe("searchTarget", () => {
  it("finds the highest setting that fits", async () => {
    const { encodeAt, calls } = fake((q) => q * 1000);
    const r = await searchTarget({ encodeAt, limit: 62_500, lo: 1, hi: 95, tolerance: 0 });
    expect(r.fits).toBe(true);
    expect(r.value).toBe(62);
    expect(r.bytes.byteLength).toBe(62_000);
    expect(calls.length).toBeLessThanOrEqual(stepsFor(1, 95));
    expect(calls.length).toBeLessThanOrEqual(8);
  });

  it("stops early once the result is close enough below the limit", async () => {
    const { encodeAt, calls } = fake((q) => q * 1000);
    const r = await searchTarget({ encodeAt, limit: 50_500, lo: 1, hi: 95, tolerance: 0.03 });
    expect(r.value).toBe(49);
    expect(calls.length).toBeLessThan(stepsFor(1, 95));
  });

  it("takes the top setting when even that fits", async () => {
    const { encodeAt } = fake((q) => q * 10);
    const r = await searchTarget({ encodeAt, limit: 1_000_000, lo: 1, hi: 95, tolerance: 0 });
    expect(r).toMatchObject({ fits: true, value: 95 });
  });

  it("delivers the closest result when the target is out of reach", async () => {
    const { encodeAt, calls } = fake((q) => 5000 + q * 1000);
    const r = await searchTarget({ encodeAt, limit: 3000, lo: 1, hi: 95 });
    expect(r.fits).toBe(false);
    expect(r.value).toBe(1);
    expect(r.bytes.byteLength).toBe(6000);
    expect(calls).toContain(1);
  });

  it("keeps the best fitting probe even when the size is not monotonic", async () => {
    // quality 40 is a lucky small output, quality 41 to 47 are bigger than the limit
    const sizeOf = (q) => (q === 40 ? 90 : q > 40 ? 500 : q * 2);
    const { encodeAt } = fake(sizeOf);
    const r = await searchTarget({ encodeAt, limit: 100, lo: 1, hi: 95, tolerance: 0 });
    expect(r.fits).toBe(true);
    expect(r.bytes.byteLength).toBeLessThanOrEqual(100);
    expect(r.value).toBeGreaterThanOrEqual(40);
  });

  it("reports progress after every encode", async () => {
    const { encodeAt } = fake((q) => q * 1000);
    const seen = [];
    await searchTarget({ encodeAt, limit: 30_000, lo: 2, hi: 256, tolerance: 0, onStep: (p) => seen.push(p) });
    expect(seen.length).toBeGreaterThan(3);
    expect(seen[0]).toMatchObject({ step: 1 });
    expect(seen.every((p) => p.steps === stepsFor(2, 256))).toBe(true);
    expect(seen.at(-1).step).toBe(seen.length);
  });

  it("can be cancelled between encodes", async () => {
    const { encodeAt, calls } = fake((q) => q * 1000);
    let stop = false;
    const run = searchTarget({
      encodeAt: async (v) => {
        stop = true;
        return encodeAt(v);
      },
      limit: 30_000,
      lo: 1,
      hi: 95,
      shouldStop: () => stop,
    });
    await expect(run).rejects.toThrow("cancelled");
    expect(calls.length).toBe(1);
  });
});

describe("stepsFor", () => {
  it("is about six to eight for the ranges in use", () => {
    expect(stepsFor(1, 95)).toBe(7);
    expect(stepsFor(2, 256)).toBe(8);
  });
});

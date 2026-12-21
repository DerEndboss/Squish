import { describe, expect, it } from "vitest";
import { paintHandle, strokeMarquee } from "./paint.js";

const PAL = { accent: "accent-colour", light: "light-colour", dark: "dark-colour" };

/** A context that records what it was asked to draw. */
function recorder() {
  const calls = [];
  const ctx = new Proxy(
    { calls },
    {
      get: (target, key) => (key in target ? target[key] : (...args) => calls.push([String(key), ...args])),
      set: (target, key, value) => {
        calls.push([`set ${String(key)}`, value]);
        return true;
      },
    },
  );
  return { ctx, calls };
}

describe("canvas chrome", () => {
  it("draws a selection as a crisp 1px accent line over a faint halo", () => {
    const { ctx, calls } = recorder();
    strokeMarquee(ctx, PAL, 10, 20, 100, 50);
    const strokes = calls.filter(([name]) => name === "strokeRect");
    expect(strokes).toHaveLength(2);
    expect(strokes.at(-1).slice(1)).toEqual([10.5, 20.5, 100, 50]);
    expect(calls).toContainEqual(["set strokeStyle", "accent-colour"]);
    expect(calls.at(-1)[0]).toBe("restore");
    expect(calls.filter(([name]) => name === "set lineWidth").map((c) => c[1])).toEqual([3, 1]);
  });

  it("draws a handle as a light square with a 1px accent border, centred on the point", () => {
    const { ctx, calls } = recorder();
    paintHandle(ctx, PAL, 100, 50, 8);
    expect(calls).toContainEqual(["set fillStyle", "light-colour"]);
    expect(calls).toContainEqual(["set strokeStyle", "accent-colour"]);
    expect(calls).toContainEqual(["fillRect", 96.5, 46.5, 8, 8]);
    expect(calls).toContainEqual(["strokeRect", 96.5, 46.5, 8, 8]);
  });
});

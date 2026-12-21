import { describe, expect, it } from "vitest";
import { flattenOn, flattenOnWhite } from "./pipeline.js";

const pixel = (r, g, b, a) => ({ data: new Uint8ClampedArray([r, g, b, a]), width: 1, height: 1 });

describe("flattenOn", () => {
  it("paints transparent pixels onto the chosen background", () => {
    expect(Array.from(flattenOn(pixel(10, 20, 30, 0), [255, 136, 0]).data)).toEqual([255, 136, 0, 255]);
    expect(Array.from(flattenOnWhite(pixel(10, 20, 30, 0)).data)).toEqual([255, 255, 255, 255]);
  });

  it("blends half transparent pixels and leaves opaque ones alone", () => {
    expect(Array.from(flattenOn(pixel(0, 0, 0, 128), [255, 255, 255]).data)).toEqual([127, 127, 127, 255]);
    expect(Array.from(flattenOn(pixel(1, 2, 3, 255), [9, 9, 9]).data)).toEqual([1, 2, 3, 255]);
  });
});

import { describe, expect, it } from "vitest";
import { hexToRgb, normalizeHex, readableOn, sizeDefaults, toHex } from "./colors.js";

describe("colours", () => {
  it("round-trips hex", () => {
    expect(toHex({ r: 255, g: 0, b: 16 })).toBe("#ff0010");
    expect(hexToRgb("#ff0010")).toEqual({ r: 255, g: 0, b: 16 });
  });

  it("normalises user input", () => {
    expect(normalizeHex("ABC")).toBe("#aabbcc");
    expect(normalizeHex(" #E5322D ")).toBe("#e5322d");
    expect(normalizeHex("nope")).toBeNull();
    expect(normalizeHex("#12345")).toBeNull();
  });

  it("picks readable text", () => {
    expect(readableOn("#ffffff")).toBe("#1f1a19");
    expect(readableOn("#101010")).toBe("#ffffff");
  });

  it("scales tool sizes with the image", () => {
    expect(sizeDefaults(4000, 3000).brush).toBeGreaterThan(sizeDefaults(400, 300).brush);
    expect(sizeDefaults(10, 10).brush).toBeGreaterThanOrEqual(4);
    expect(sizeDefaults(20000, 20000).text).toBeLessThanOrEqual(600);
  });
});

import { describe, expect, it } from "vitest";
import { savedText } from "../optimize/saved.js";
import { placePanel } from "./place.js";
import { clampSplit, splitForKey } from "./split.js";

describe("popover placement", () => {
  const rect = { right: 400, bottom: 40 };
  it("aligns the right edge of the panel with the trigger", () => {
    expect(placePanel(rect, 1440, 320)).toEqual({ top: 46, left: 80, width: 320 });
  });
  it("keeps the panel inside a narrow window", () => {
    expect(placePanel({ right: 60, bottom: 40 }, 390, 352)).toEqual({ top: 46, left: 8, width: 352 });
    expect(placePanel({ right: 390, bottom: 40 }, 320, 352)).toEqual({ top: 46, left: 8, width: 304 });
  });
});

describe("compare divider", () => {
  it("moves by two, ten with shift, and jumps to the ends", () => {
    expect(splitForKey("ArrowRight", 50, false)).toBe(52);
    expect(splitForKey("ArrowLeft", 50, true)).toBe(40);
    expect(splitForKey("Home", 50, false)).toBe(0);
    expect(splitForKey("End", 50, false)).toBe(100);
  });
  it("stays between the edges and ignores other keys", () => {
    expect(splitForKey("ArrowRight", 99, true)).toBe(100);
    expect(splitForKey("ArrowLeft", 1, true)).toBe(0);
    expect(splitForKey("a", 50, false)).toBeUndefined();
    expect(clampSplit(140)).toBe(100);
  });
});

describe("optimize status line", () => {
  it("says how much smaller, or that there is no gain", () => {
    expect(savedText(1000, 420)).toBe("−58% smaller");
    expect(savedText(1000, 1000)).toBe("0% no gain");
    expect(savedText(1000, 1200)).toBe("0% no gain");
  });
});

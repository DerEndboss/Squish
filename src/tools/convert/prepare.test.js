import { describe, expect, it } from "vitest";
import { isHeic, isSvg, needsPrepare, svgRasterSize, svgSize } from "./prepare.js";

const root = (attrs) => {
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" ${attrs}/>`, "image/svg+xml");
  return doc.documentElement;
};

describe("svgSize", () => {
  it("reads width and height", () => {
    expect(svgSize(root('width="120" height="80"'))).toEqual({ width: 120, height: 80 });
    expect(svgSize(root('width="120px" height="80px"'))).toEqual({ width: 120, height: 80 });
  });

  it("falls back to the viewBox", () => {
    expect(svgSize(root('viewBox="0 0 24 12"'))).toEqual({ width: 24, height: 12 });
    expect(svgSize(root('width="100" viewBox="0 0 24 12"'))).toEqual({ width: 100, height: 50 });
  });

  it("sizes a bare svg like a browser does: 300 x 150", () => {
    expect(svgSize(root('width="100%" height="100%"'))).toEqual({ width: 300, height: 150 });
    expect(svgSize(root(""))).toEqual({ width: 300, height: 150 });
    expect(svgSize(root('width="80"'))).toEqual({ width: 80, height: 150 });
  });

  it("uses the viewBox when the sizes are percentages", () => {
    expect(svgSize(root('width="100%" height="100%" viewBox="0 0 40 20"'))).toEqual({ width: 40, height: 20 });
  });
});

describe("svgRasterSize", () => {
  it("draws small vector art crisp and caps huge ones", () => {
    expect(svgRasterSize({ width: 24, height: 12 })).toEqual({ width: 2048, height: 1024 });
    expect(svgRasterSize({ width: 3000, height: 1500 })).toEqual({ width: 3000, height: 1500 });
    expect(svgRasterSize({ width: 9000, height: 3000 })).toEqual({ width: 4096, height: 1365 });
  });
});

describe("file kinds", () => {
  it("detects svg and heic by type or name", () => {
    expect(isSvg({ type: "image/svg+xml", name: "a" })).toBe(true);
    expect(isSvg({ type: "", name: "logo.SVG" })).toBe(true);
    expect(isHeic({ type: "", name: "IMG_0001.HEIC" })).toBe(true);
    expect(isHeic({ type: "image/heif", name: "x" })).toBe(true);
    expect(isHeic({ type: "image/avif", name: "x.avif" })).toBe(false);
    expect(needsPrepare({ type: "image/png", name: "x.png" })).toBe(false);
  });
});

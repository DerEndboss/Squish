import { describe, expect, it } from "vitest";
import ImageTracer from "imagetracerjs";
import { DEFAULT_PRESET, PRESETS, backgroundFor, presetParams, toleranceFor, tracerOptions, traceSize } from "./params.js";
import { backgroundIndex, buildSvg, cornerColor } from "./build.js";
import { parseSvg } from "../doc/parse.js";

function image(w, h, paint) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = paint(x, y);
      data.set([r, g, b, a], (y * w + x) * 4);
    }
  }
  return { width: w, height: h, data };
}

const redOnWhite = (x, y) => (x > 10 && x < 40 && y > 10 && y < 40 ? [220, 30, 30, 255] : [255, 255, 255, 255]);

describe("parameter mapping", () => {
  it("maps detail to a tolerance that gets tighter", () => {
    expect(toleranceFor(0)).toBeCloseTo(10);
    expect(toleranceFor(50)).toBeCloseTo(1);
    expect(toleranceFor(100)).toBeCloseTo(0.1);
    expect(toleranceFor(-20)).toBeCloseTo(10);
  });
  it("builds tracer options from params and never reuses the object", () => {
    const params = presetParams("logo");
    const a = tracerOptions(params);
    const b = tracerOptions(params);
    expect(a).not.toBe(b);
    expect(a.numberofcolors).toBe(6);
    expect(a.pathomit).toBe(16);
    expect(a.rightangleenhance).toBe(true);
    expect(a.blurradius).toBe(0);
    expect(tracerOptions({ ...params, colors: 500, blur: 9 })).toMatchObject({ numberofcolors: 64, blurradius: 5 });
    expect(tracerOptions({ ...params, colors: 0 }).numberofcolors).toBe(2);
  });
  it("uses a fixed black and white palette for line art", () => {
    const o = tracerOptions(presetParams("lineart"));
    expect(o.pal).toHaveLength(2);
    expect(tracerOptions(presetParams("logo")).pal).toBeUndefined();
  });
  it("has six presets and a valid default", () => {
    expect(PRESETS.map((p) => p.id)).toEqual(["logo", "illustration", "photo", "lineart", "sketch", "posterize"]);
    expect(presetParams(DEFAULT_PRESET).preset).toBe(DEFAULT_PRESET);
    expect(presetParams("nope").preset).toBe(DEFAULT_PRESET);
  });
  it("caps big images and says so", () => {
    expect(traceSize(4000, 2000)).toEqual({ w: 1600, h: 800, scaled: true });
    expect(traceSize(800, 600)).toEqual({ w: 800, h: 600, scaled: false });
    expect(traceSize(400, 400, 160).scaled).toBe(true);
  });
});

describe("tracing", () => {
  const img = image(50, 50, redOnWhite);
  const trace = (params, extra = {}) => {
    const data = ImageTracer.imagedataToTracedata(img, tracerOptions(params));
    return buildSvg(data, { outW: 100, outH: 100, mode: params.mode, removeBg: params.removeBg, corner: cornerColor(img), ...extra });
  };
  it("traces a red square on white into valid, editable SVG at the original size", () => {
    const out = trace(presetParams("logo"));
    expect(out.svg).toContain('viewBox="0 0 100 100"');
    expect(out.svg.toLowerCase()).toContain("#dc1e1e");
    expect(out.paths).toBeGreaterThanOrEqual(2);
    const parsed = parseSvg(out.svg);
    expect(parsed.ok).toBe(true);
    expect(parsed.doc.nodes.length).toBe(out.paths);
  });
  it("removes the background colour when asked", () => {
    const withBg = trace({ ...presetParams("logo"), removeBg: false });
    const without = trace({ ...presetParams("logo"), removeBg: true });
    expect(without.paths).toBe(withBg.paths - 1);
    expect(without.svg).not.toContain("#ffffff");
  });
  it("draws outlines only in stroke mode", () => {
    const out = trace({ ...presetParams("sketch"), colors: 2 }, { strokeWidth: 2 });
    expect(out.svg).toContain('fill="none"');
    expect(out.svg).toContain("stroke-width");
  });
  it("drops transparent colours", () => {
    const clear = image(30, 30, (x, y) => (x > 8 && x < 20 && y > 8 && y < 20 ? [0, 0, 255, 255] : [0, 0, 0, 0]));
    const data = ImageTracer.imagedataToTracedata(clear, tracerOptions({ ...presetParams("logo"), colors: 2 }));
    const out = buildSvg(data, { outW: 30, outH: 30 });
    expect(out.svg).toContain("#0000ff");
    expect(out.paths).toBe(1);
  });
  it("finds the background palette entry", () => {
    expect(backgroundIndex([{ r: 0, g: 0, b: 0, a: 255 }, { r: 250, g: 250, b: 250, a: 255 }], { r: 255, g: 255, b: 255, a: 255 })).toBe(1);
  });
});

describe("black and white on a photo with dark corners", () => {
  const darkCorners = image(60, 60, (x, y) => {
    const edge = Math.min(x, y, 59 - x, 59 - y);
    return edge < 12 ? [10, 10, 20, 255] : [240, 200, 60, 255];
  });
  const lineart = (params) => {
    const data = ImageTracer.imagedataToTracedata(darkCorners, tracerOptions(params));
    const corner = cornerColor(darkCorners);
    return buildSvg(data, { outW: 60, outH: 60, removeBg: params.removeBg, corner: backgroundFor(params, corner) });
  };
  it("keeps black ink and drops white, not the other way round", () => {
    const out = lineart(presetParams("lineart"));
    expect(out.svg).toContain("#000000");
    expect(out.svg).not.toContain("#ffffff");
  });
  it("leaves the corner heuristic to the other styles and to transparent corners", () => {
    const dark = { r: 10, g: 10, b: 20, a: 255 };
    expect(backgroundFor(presetParams("logo"), dark)).toBe(dark);
    const clear = { r: 0, g: 0, b: 0, a: 0 };
    expect(backgroundFor(presetParams("lineart"), clear)).toBe(clear);
    expect(backgroundFor(presetParams("lineart"), dark)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  });
});

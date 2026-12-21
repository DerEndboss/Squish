import { describe, expect, it } from "vitest";
import { builtinPlugins, optimize } from "svgo/browser";
import { DEFAULT_OPTIONS, TOGGLES, buildConfig } from "./config.js";
import { sampleSvg } from "./sample.js";
import { guardSvg, sanitizeSvg } from "../shared/sanitize.js";

const run = (options = {}, text = sampleSvg()) => {
  const clean = sanitizeSvg(text, { keepForeign: true });
  return optimize(clean.svg, buildConfig({ ...DEFAULT_OPTIONS, ...options })).data;
};

describe("svgo configuration", () => {
  it("shrinks the messy sample and keeps the viewBox", () => {
    const out = run();
    expect(out.length).toBeLessThan(sampleSvg().length / 2);
    expect(out).toContain("viewBox");
    expect(out).not.toContain("inkscape");
    expect(out).not.toContain("metadata");
  });
  it("keeps editor data when the toggle is off", () => {
    expect(run({ editor: false, metadata: false })).toContain("inkscape");
  });
  it("rounds numbers by the precision setting", () => {
    const text = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M1.23456789 2.3456789L5.5555555 6.6666666"/></svg>';
    expect(run({ precision: 1 }, text)).toContain("1.2");
    expect(run({ precision: 1 }, text)).not.toContain("1.23");
    expect(run({ precision: 6 }, text)).toContain("1.234568");
  });
  it("can drop width and height, and the viewBox on request", () => {
    const text = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10"><rect width="5" height="5"/></svg>';
    expect(run({ dimensions: true }, text)).not.toMatch(/ width="10"/);
    expect(run({ keepViewBox: false }, text)).not.toContain("viewBox");
    expect(run({}, text)).toContain("viewBox");
  });
  it("keeps title and description unless asked to remove them", () => {
    const text = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>Logo</title><desc>A logo</desc><rect width="5" height="5"/></svg>';
    expect(run({}, text)).toContain("<title>");
    expect(run({}, text)).toContain("<desc>");
    expect(run({ title: true }, text)).not.toContain("<title>");
  });
  it("every toggle names real svgo plugins from the default preset", () => {
    const preset = builtinPlugins.find((p) => p.name === "preset-default");
    const known = new Set(preset.plugins.map((p) => p.name));
    for (const t of TOGGLES) for (const name of t.plugins) expect(known.has(name), name).toBe(true);
    for (const name of ["convertPathData", "cleanupNumericValues", "convertTransform"]) expect(known.has(name), name).toBe(true);
    const extras = new Set(builtinPlugins.map((p) => p.name));
    for (const name of ["removeTitle", "removeViewBox", "removeDimensions"]) expect(extras.has(name), name).toBe(true);
  });
  it("produces readable output when asked", () => {
    expect(run({ pretty: true }).split("\n").length).toBeGreaterThan(3);
  });
});

describe("optimizer output guard", () => {
  const wrapped = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:f="http://www.w3.org/1999/xlink" viewBox="0 0 10 10">${inner}</svg>`;
  it("keeps clean output byte for byte", () => {
    const out = run();
    expect(guardSvg(out)).toBe(out);
  });
  it("removes what a final check still finds", () => {
    const dirty = wrapped('<image f:href="http://evil.example/a.png" width="1" height="1"/><rect width="1" height="1" style="fill:\\75rl(http://evil.example/b)"/><style>@\\69mport "http://evil.example/c.css";</style>');
    expect(guardSvg(dirty)).not.toContain("evil.example");
  });
  it("never lets a payload through the whole pipeline", () => {
    const text = wrapped('<image f:href="http://evil.example/a.png" width="1" height="1"/><path d="M0 0" f:href="http://evil.example/b"/><rect width="1" height="1" style="background-image:image-set(\'http://evil.example/c.png\' 1x)"/>');
    for (const editor of [true, false]) expect(guardSvg(run({ editor, metadata: false }, text))).not.toContain("evil.example");
  });
  it("refuses output that is not an svg", () => {
    expect(() => guardSvg("<nope/>")).toThrow();
  });
});

describe("inspector groups", () => {
  it("lists every switch in exactly one group", async () => {
    const { OPTION_GROUPS } = await import("./config.js");
    const grouped = OPTION_GROUPS.flatMap((g) => g.ids).sort();
    expect(grouped).toEqual(TOGGLES.map((t) => t.id).sort());
  });
});

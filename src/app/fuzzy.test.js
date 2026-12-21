import { describe, expect, it } from "vitest";
import { fold, matchScore } from "./fuzzy.js";

describe("fuzzy matching", () => {
  it("matches everything for an empty query", () => {
    expect(matchScore("", ["Convert"])).toBeGreaterThan(0);
    expect(matchScore("   ", ["Convert"])).toBeGreaterThan(0);
  });

  it("ignores case and Latin accents", () => {
    expect(fold("Éditer Ünïcode")).toBe("editer unicode");
    expect(matchScore("CONV", ["Convertir"])).toBeGreaterThan(0);
    expect(matchScore("optimizar", ["Optimizár"])).toBeGreaterThan(0);
  });

  it("prefers the start of a word over the middle of one", () => {
    expect(matchScore("trace", ["Trace"])).toBeGreaterThan(matchScore("race", ["Trace"]));
    expect(matchScore("sv", ["Go to SVG"])).toBeGreaterThan(matchScore("vg", ["Go to SVG"]));
  });

  it("needs every word of the query to match", () => {
    expect(matchScore("go trace", ["Go to Trace"])).toBeGreaterThan(0);
    expect(matchScore("go draw", ["Go to Trace"])).toBe(0);
  });

  it("finds a loose subsequence of two or more letters, in order", () => {
    expect(matchScore("cvt", ["Convert"])).toBeGreaterThan(0);
    expect(matchScore("tvc", ["Convert"])).toBe(0);
    expect(matchScore("z", ["Convert"])).toBe(0);
    expect(matchScore("heic", ["Change theme Theme: automatic"])).toBe(0); // far-apart letters are not a match
  });

  it("searches every text of a candidate, such as the English name next to a translation", () => {
    expect(matchScore("nachz", ["Gehe zu Nachzeichnen", "Go to Trace"])).toBeGreaterThan(0);
    expect(matchScore("trace", ["Gehe zu Nachzeichnen", "Go to Trace"])).toBeGreaterThan(0);
    expect(matchScore("xyz", ["Gehe zu Nachzeichnen", "Go to Trace"])).toBe(0);
  });

  it("works for scripts without Latin letters", () => {
    expect(matchScore("转换", ["转换", "Convert"])).toBeGreaterThan(0);
    expect(matchScore("बदलें", ["बदलें", "Convert"])).toBeGreaterThan(0);
  });
});

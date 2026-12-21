import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadLang } from "../i18n/core.js";
import { chooseLang } from "../i18n/index.js";
import { TOOLS } from "../tools/registry.js";
import { pageDescription, pageTitle, usePageMeta } from "./pageMeta.js";

function Probe({ entry }) {
  usePageMeta(entry);
  return null;
}

const description = () => document.querySelector('meta[name="description"]').content;

describe("page meta", () => {
  beforeEach(() => {
    document.head.innerHTML = '<meta name="description" content="x">';
  });
  afterEach(async () => {
    localStorage.clear();
    await loadLang("en");
  });

  it("keeps the full title on the landing entry and names the others", () => {
    expect(pageTitle("convert")).toMatch(/^Squish: convert/);
    expect(pageTitle("edit")).toBe("Edit - Squish");
    expect(pageTitle("trace")).toBe("Trace - Squish");
    expect(pageTitle("optimize")).toBe("Optimize - Squish");
    expect(pageTitle("draw")).toBe("Draw - Squish");
  });

  it("gives every entry its own description that promises privacy", () => {
    const all = TOOLS.map((t) => pageDescription(t.id));
    expect(new Set(all).size).toBe(TOOLS.length);
    for (const text of all) expect(text).toMatch(/nothing is uploaded/);
  });

  it("updates title and description when the entry changes", () => {
    const { rerender } = render(<Probe entry="convert" />);
    expect(document.title).toMatch(/^Squish: convert/);
    rerender(<Probe entry="optimize" />);
    expect(document.title).toBe("Optimize - Squish");
    expect(description()).toMatch(/SVG file smaller/);
  });

  it("follows the language", async () => {
    render(<Probe entry="draw" />);
    await act(() => chooseLang("de"));
    expect(document.title).toBe("Zeichnen - Squish");
    expect(description()).toMatch(/nichts wird hochgeladen/);
  });
});

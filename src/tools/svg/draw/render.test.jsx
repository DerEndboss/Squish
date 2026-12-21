import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseSvg } from "../doc/parse.js";
import { docToSvg } from "../doc/serialize.js";
import { emptyDoc } from "../doc/shapes.js";
import { cleanDoc, loadDoc } from "./storage.js";
import { propName, renderContent, renderTree } from "./render.jsx";

const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100">${inner}</svg>`;
const html = (doc) => renderToStaticMarkup(<svg>{renderContent(doc)}</svg>);

describe("imported styles never reach the page", () => {
  const sources = [
    "<defs><style>body{outline:1px solid red}</style></defs>",
    "<symbol id=\"s\"><style>body{outline:1px solid red}</style><rect width=\"1\" height=\"1\"/></symbol>",
    "<image href=\"data:image/png;base64,AAAA\" width=\"1\" height=\"1\"><style>body{outline:1px solid red}</style></image>",
    "<use href=\"#s\"><style>body{outline:1px solid red}</style></use>",
  ];
  for (const inner of sources) {
    it(`drops <style> from ${inner.slice(0, 12)}`, () => {
      const r = parseSvg(wrap(inner));
      expect(r.ok).toBe(true);
      expect(JSON.stringify(r.doc)).not.toContain('"t":"style"');
      expect(html(r.doc)).not.toContain("<style");
      expect(docToSvg(r.doc)).not.toContain("<style");
    });
  }

  it("keeps the colours that a stylesheet gave to gradient stops", () => {
    const r = parseSvg(wrap('<defs><style>.s0{stop-color:#ff0000}.s1{stop-color:#0000ff}</style><linearGradient id="g"><stop class="s0" offset="0"/><stop class="s1" offset="1" style="stop-opacity:.5"/></linearGradient></defs><rect width="9" height="9" fill="url(#g)"/>'));
    const svg = docToSvg(r.doc);
    expect(svg).toContain("stop-color:#ff0000");
    expect(svg).toContain("stop-color:#0000ff;stop-opacity:.5");
    expect(svg).not.toContain("<style");
  });

  it("cleans a drawing saved before the fix", () => {
    const poisoned = {
      ...emptyDoc(100, 100),
      defs: [{ t: "defs", a: {}, c: [{ t: "style", a: {}, c: ["body{outline:1px solid red}"] }, { t: "linearGradient", a: { id: "g", dangerouslySetInnerHTML: "x" }, c: [] }] }],
      nodes: [{ id: "n1", type: "raw", locked: true, tree: { t: "image", a: { xlinkHref: "http://127.0.0.1:5999/a.png", "xlink:href": "http://127.0.0.1:5999/b.png" }, c: [{ t: "style", a: {}, c: ["x{}"] }] } }],
    };
    const storage = { getItem: () => JSON.stringify(poisoned) };
    for (const doc of [loadDoc(storage), poisoned]) {
      const out = html(doc);
      expect(out).not.toContain("<style");
      expect(out).not.toContain("127.0.0.1");
      expect(out).not.toMatch(/dangerously/i);
    }
    expect(JSON.stringify(cleanDoc(poisoned))).not.toContain("style");
  });
});

describe("render props", () => {
  it("never maps an attribute onto a React-only prop", () => {
    for (const name of ["dangerously-set-inner-h-t-m-l", "xlink-href", "on-click", "children", "ref", "key", "xml-base"]) expect(propName(name)).toBeNull();
    expect(propName("stroke-width")).toBe("strokeWidth");
    expect(propName("xlink:href")).toBe("xlinkHref");
    expect(propName("class")).toBe("className");
    expect(propName("viewBox")).toBe("viewBox");
  });
  it("renders a crafted tree without throwing", () => {
    const tree = { t: "g", a: { dangerouslySetInnerHTML: "x", "dangerously-set-inner-h-t-m-l": "<img src=x>", children: "y" }, c: [{ t: "image", a: { xlinkHref: "http://x.example/a.png" }, c: [] }] };
    const out = renderToStaticMarkup(<svg>{renderTree(tree, 0)}</svg>);
    expect(out).not.toContain("x.example");
    expect(out).not.toContain("<img");
  });
});

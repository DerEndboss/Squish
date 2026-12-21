import { describe, expect, it } from "vitest";
import { cleanInlineTree, sanitizeCss, sanitizeSvg, wasStripped, emptyReport } from "./sanitize.js";

const wrap = (inner, attrs = "") => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10" ${attrs}>${inner}</svg>`;

describe("sanitizeSvg", () => {
  it("keeps harmless drawings untouched", () => {
    const out = sanitizeSvg(wrap('<g fill="red"><rect width="5" height="5"/><path d="M0 0L5 5"/></g>'));
    expect(out.ok).toBe(true);
    expect(wasStripped(out.report)).toBe(false);
    expect(out.svg).toContain('<rect width="5" height="5"/>');
  });
  it("removes script elements", () => {
    const out = sanitizeSvg(wrap('<script>alert(1)</script><rect width="5" height="5"/>'));
    expect(out.svg).not.toContain("script");
    expect(out.svg).not.toContain("alert");
    expect(out.report.scripts).toBe(1);
  });
  it("removes event handler attributes", () => {
    const out = sanitizeSvg(wrap('<rect width="5" height="5" onclick="x()" onmouseover="y()"/>', 'onload="z()"'));
    expect(out.svg).not.toMatch(/on(click|load|mouseover)/);
    expect(out.report.handlers).toBe(3);
  });
  it("removes javascript: links in href and xlink:href", () => {
    const out = sanitizeSvg(wrap('<a href="javascript:alert(1)"><text>x</text></a><use xlink:href="javascript:alert(2)"/>'));
    expect(out.svg).not.toContain("javascript");
    expect(out.report.scripts).toBe(2);
  });
  it("removes foreignObject with its content", () => {
    const out = sanitizeSvg(wrap('<foreignObject width="5" height="5"><div xmlns="http://www.w3.org/1999/xhtml"><img src="x"/></div></foreignObject>'));
    expect(out.svg).not.toContain("foreignObject");
    expect(out.svg).not.toContain("div");
    expect(out.report.foreignObject).toBe(1);
  });
  it("keeps internal references and data images, drops external ones", () => {
    const ok = sanitizeSvg(wrap('<defs><rect id="r" width="1" height="1"/></defs><use href="#r"/><image href="data:image/png;base64,AAAA" width="1" height="1"/>'));
    expect(ok.svg).toContain('href="#r"');
    expect(ok.svg).toContain("data:image/png");
    expect(wasStripped(ok.report)).toBe(false);
    const bad = sanitizeSvg(wrap('<use href="https://evil.example/x.svg#a"/><image xlink:href="//evil.example/a.png" width="1" height="1"/><image href="data:text/html,hi" width="1" height="1"/>'));
    expect(bad.svg).not.toContain("evil.example");
    expect(bad.svg).not.toContain("data:text");
    expect(bad.report.external).toBe(3);
  });
  it("cleans css: @import and external url()", () => {
    const out = sanitizeSvg(wrap('<style>@import url(https://evil.example/a.css); .a{fill:url(#g)} .b{background:url("https://evil.example/p.png")}</style><rect style="fill:url(//x.example/y)" width="1" height="1"/>'));
    expect(out.svg).not.toContain("evil.example");
    expect(out.svg).not.toContain("x.example");
    expect(out.svg).toContain("url(#g)");
    expect(out.report.external).toBeGreaterThanOrEqual(3);
  });
  it("blocks external paint in presentation attributes", () => {
    const out = sanitizeSvg(wrap('<rect width="1" height="1" fill="url(https://evil.example/a.svg#x)" filter="url(#ok)"/>'));
    expect(out.svg).not.toContain("evil.example");
    expect(out.svg).toContain("url(#ok)");
  });
  it("drops animations that target href or handlers", () => {
    const out = sanitizeSvg(wrap('<a><animate attributeName="href" values="javascript:alert(1)"/></a><rect width="1" height="1"><set attributeName="onclick" to="x()"/><animate attributeName="x" to="3" dur="1s"/></rect>'));
    expect(out.svg).not.toContain("javascript");
    expect(out.svg).not.toContain("onclick");
    expect(out.svg).toContain('attributeName="x"');
  });
  it("drops unknown elements such as html embeds", () => {
    const out = sanitizeSvg(wrap('<iframe src="https://evil.example"/><rect width="1" height="1"/>'));
    expect(out.svg).not.toContain("iframe");
  });
  it("keeps editor data only when asked", () => {
    const src = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 1 1"><rect inkscape:label="a" width="1" height="1"/></svg>';
    expect(sanitizeSvg(src).svg).not.toContain("inkscape:label");
    expect(sanitizeSvg(src, { keepForeign: true }).svg).toContain("inkscape:label");
  });
  it("rejects input that is not an svg document", () => {
    expect(sanitizeSvg("hello").ok).toBe(false);
    expect(sanitizeSvg("").ok).toBe(false);
    expect(sanitizeSvg("<html><body/></html>").ok).toBe(false);
    expect(sanitizeSvg("<svg><g></svg>").ok).toBe(false);
  });
  it("escapes text content", () => {
    const out = sanitizeSvg(wrap("<text>a &lt;b&gt; &amp; c</text>"));
    expect(out.svg).toContain("a &lt;b&gt; &amp; c");
  });
});

describe("sanitizeCss", () => {
  it("neutralises expression and script urls", () => {
    const report = emptyReport();
    const css = sanitizeCss("a{width:expression(alert(1));background:url(javascript:x)}", report);
    expect(css).not.toMatch(/expression\s*\(/);
    expect(css).not.toContain("javascript");
    expect(wasStripped(report)).toBe(true);
  });
});

describe("bypasses of the text matches", () => {
  const out = (inner, attrs) => sanitizeSvg(wrap(inner, attrs), { keepForeign: true });
  const noHost = (r) => {
    expect(r.ok).toBe(true);
    expect(r.svg).not.toMatch(/evil\.example/);
  };
  it("drops CSS escapes that spell url( or @import", () => {
    noHost(out('<rect width="1" height="1" stroke="\\75rl(http://evil.example/a.svg)"/>'));
    noHost(out('<rect width="1" height="1" style="fill:\\75rl(http://evil.example/a.svg)"/>'));
    noHost(out("<defs><style>body{background:\\75rl(http://evil.example/b.png)} @\\69mport 'http://evil.example/c.css';</style></defs>"));
  });
  it("drops functions that fetch strings and comment-split tokens", () => {
    noHost(out('<defs><style>a{background-image:image-set("http://evil.example/x.png" 1x)} b{background:-webkit-image-set("http://evil.example/y.png" 1x)}</style></defs>'));
    noHost(out('<defs><style>a{background:u/**/rl(http://evil.example/z.png)} @font-face{font-family:x;src:url(http://evil.example/f.woff)}</style></defs>'));
    noHost(out('<rect width="1" height="1" style="background:element(#a) cross-fade(\'http://evil.example/p.png\')"/>'));
  });
  it("keeps harmless css and local references", () => {
    const r = out('<defs><style>.a{fill:url(#g);stroke:red} .b{fill:url("data:image/png;base64,AAAA")}</style></defs>');
    expect(r.svg).toContain("url(#g)");
    expect(r.svg).toContain("data:image/png");
    expect(r.svg).toContain("stroke:red");
  });
  it("reads a rebound xlink prefix as xlink", () => {
    const src = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:f="http://www.w3.org/1999/xlink" viewBox="0 0 1 1"><image f:href="http://evil.example/a.png" width="1" height="1"/><path f:href="http://evil.example/b.png" d="M0 0"/></svg>';
    noHost(sanitizeSvg(src, { keepForeign: true }));
    noHost(sanitizeSvg(src));
  });
  it("drops href and src of foreign namespaces", () => {
    const src = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:x="urn:x" viewBox="0 0 1 1"><rect x:href="http://evil.example/a" x:src="http://evil.example/b" x:label="ok" width="1" height="1"/></svg>';
    const r = sanitizeSvg(src, { keepForeign: true });
    noHost(r);
    expect(r.svg).toContain("x:label");
  });
  it("allows data images only on image elements", () => {
    const r = out('<image href="data:image/png;base64,AAAA" width="1" height="1"/><use href="data:image/svg+xml,%3Csvg/%3E"/>');
    expect(r.svg).toContain("data:image/png");
    expect(r.svg).not.toContain("svg+xml");
  });
  it("drops attribute names that are not SVG (camelCase aliases and framework props)", () => {
    const r = out('<image xlinkHref="http://evil.example/a.png" dangerouslySetInnerHTML="x" children="y" viewBox="0 0 1 1" width="1" height="1"/>');
    noHost(r);
    expect(r.svg).not.toMatch(/dangerously|children|xlinkHref/);
    expect(r.svg).toContain("viewBox");
  });
  it("rejects documents nested deeper than the limit", () => {
    const deep = `${"<g>".repeat(400)}<rect width="1" height="1"/>${"</g>".repeat(400)}`;
    expect(sanitizeSvg(wrap(deep)).ok).toBe(false);
    expect(sanitizeSvg(wrap("<g>".repeat(50) + "</g>".repeat(50))).ok).toBe(true);
  });
});

describe("cleanInlineTree", () => {
  it("removes style elements, unknown tags and unsafe attributes at any depth", () => {
    const tree = {
      t: "g",
      a: { fill: "\\75rl(http://evil.example/a)", onclick: "x()", dangerouslySetInnerHTML: "z", "data-nid": "n1" },
      c: [
        { t: "style", a: {}, c: ["body{outline:1px solid red}"] },
        { t: "iframe", a: { src: "http://evil.example" }, c: [] },
        { t: "defs", a: {}, c: [{ t: "style", a: {}, c: ["a{}"] }, { t: "rect", a: { width: "1", style: "fill:url(http://evil.example/p)" }, c: [] }] },
        "text",
      ],
    };
    const clean = cleanInlineTree(tree);
    const text = JSON.stringify(clean);
    expect(text).not.toMatch(/"t":"style"|iframe|evil\.example|onclick|dangerously/);
    expect(clean.a["data-nid"]).toBe("n1");
    expect(clean.c).toHaveLength(2);
  });
  it("does not change a clean tree", () => {
    const tree = { t: "svg", a: { viewBox: "0 0 1 1" }, c: [{ t: "linearGradient", a: { id: "g", gradientUnits: "userSpaceOnUse" }, c: [{ t: "stop", a: { offset: "0", "stop-color": "#fff" }, c: [] }] }, { t: "use", a: { "xlink:href": "#g" }, c: [] }] };
    expect(cleanInlineTree(tree)).toEqual(tree);
  });
  it("gives up on trees that are too deep", () => {
    let tree = { t: "rect", a: {}, c: [] };
    for (let i = 0; i < 400; i += 1) tree = { t: "g", a: {}, c: [tree] };
    expect(JSON.stringify(cleanInlineTree(tree))).not.toContain("rect");
  });
});

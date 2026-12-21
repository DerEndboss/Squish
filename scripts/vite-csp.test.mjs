import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { scriptHashes, withCsp } from "./vite-csp.mjs";

const hash = (text) => `'sha256-${createHash("sha256").update(text).digest("base64")}'`;
const page = `<!doctype html><html><head>
<script type="application/ld+json">{"a":1}</script>
<script>var theme = 1;</script>
<script type="module" src="/assets/index.js"></script>
</head><body></body></html>`;

describe("content security policy", () => {
  it("hashes inline scripts only, not data blocks or script files", () => {
    expect(scriptHashes(page)).toEqual([hash("var theme = 1;")]);
  });

  it("puts a strict policy meta at the top of the head", () => {
    const html = withCsp(page);
    expect(html).toMatch(/<head>\s*<meta http-equiv="Content-Security-Policy"/);
    const content = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
    expect(content).toContain(`script-src 'self' 'wasm-unsafe-eval' ${hash("var theme = 1;")}`);
    expect(content).toContain("object-src 'none'");
    expect(content).toContain("base-uri 'none'");
    expect(content).not.toMatch(/(?<!wasm-)unsafe-eval/);
    expect(content).not.toMatch(/script-src[^;]*unsafe-inline/);
  });
});

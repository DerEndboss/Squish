import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildManifest, renderWorker, shouldPrecache } from "./vite-sw.mjs";

describe("shouldPrecache", () => {
  it("keeps the shell and small codecs, leaves the big ones for first use", () => {
    expect(shouldPrecache("index.html", 2000)).toBe(true);
    expect(shouldPrecache("assets/webp_enc-x.wasm", 281 * 1024)).toBe(true);
    expect(shouldPrecache("assets/avif_enc-x.wasm", 3.4 * 1024 * 1024)).toBe(false);
    expect(shouldPrecache("assets/heic-to-x.js", 10 * 1024)).toBe(false);
    expect(shouldPrecache("og.png", 100)).toBe(false);
    expect(shouldPrecache("robots.txt", 10)).toBe(false);
    expect(shouldPrecache("sw.js", 100)).toBe(false);
  });
});

describe("buildManifest and renderWorker", () => {
  const dir = mkdtempSync(join(tmpdir(), "squish-sw-"));
  mkdirSync(join(dir, "assets"));
  writeFileSync(join(dir, "index.html"), "<html></html>");
  writeFileSync(join(dir, "assets", "app-abc.js"), "console.log(1)");
  writeFileSync(join(dir, "assets", "big.wasm"), Buffer.alloc(500 * 1024));

  it("lists precached and all files and derives a content version", () => {
    const manifest = buildManifest(dir);
    expect(manifest.precache).toEqual(["assets/app-abc.js", "index.html"]);
    expect(manifest.all).toContain("assets/big.wasm");
    expect(manifest.version).toMatch(/^[0-9a-f]{12}$/);
    writeFileSync(join(dir, "assets", "app-abc.js"), "console.log(2)");
    expect(buildManifest(dir).version).not.toBe(manifest.version);
  });

  it("injects the manifest into the worker source", () => {
    const source = renderWorker({ version: "v1", precache: ["index.html"], all: ["index.html"] });
    expect(source).toContain('const BUILD = {"version":"v1"');
    expect(source).not.toContain("__BUILD__");
  });
});

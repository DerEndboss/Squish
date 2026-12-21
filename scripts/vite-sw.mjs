// Vite plugin: after the bundle is written, lists the output files and writes dist/sw.js from scripts/sw.template.js.
// No dependency: the service worker is hand-written and only needs the file list and a version hash.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const KB = 1024;

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

/** Small files are precached; big codecs and the HEIC chunk are fetched and cached on first use. */
export function shouldPrecache(path, size) {
  if (["sw.js", "og.png", "robots.txt", "sitemap.xml"].includes(path) || /heic/i.test(path)) return false;
  return size <= (path.endsWith(".wasm") ? 400 * KB : 1024 * KB);
}

export function buildManifest(outDir) {
  const files = walk(outDir)
    .map((f) => ({ path: relative(outDir, f).split("\\").join("/"), file: f, size: statSync(f).size }))
    .filter((f) => f.path !== "sw.js")
    .sort((a, b) => a.path.localeCompare(b.path));
  const precache = files.filter((f) => shouldPrecache(f.path, f.size));
  const hash = createHash("sha256");
  for (const f of precache) hash.update(f.path).update(readFileSync(f.file));
  return { version: hash.digest("hex").slice(0, 12), precache: precache.map((f) => f.path), all: files.map((f) => f.path) };
}

export function renderWorker(build) {
  const template = readFileSync(resolve(here, "sw.template.js"), "utf8");
  return template.replace(/\/\*__BUILD__\*\/ \{[^\n]*\};/, () => `${JSON.stringify(build)};`);
}

export default function serviceWorker() {
  let outDir = "dist";
  return {
    name: "squish-service-worker",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle: {
      order: "post",
      handler() {
        writeFileSync(join(outDir, "sw.js"), renderWorker(buildManifest(outDir)));
      },
    },
  };
}

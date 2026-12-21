// PWA smoke test against a production build that is already being served (npm run build && npm run preview).
// Checks the manifest and icons, that the service worker takes control, then goes offline and proves that the shell,
// every tool route and a PNG to WebP conversion in the real worker (WASM codec) still work.
// Usage: node scripts/smoke-pwa.mjs [url]   (default http://127.0.0.1:4173/)
import { launch } from "./browser.mjs";

const url = new URL(process.argv[2] || "http://127.0.0.1:4173/");
const failures = [];
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
  if (!ok) failures.push(name);
};

/** display_override starts with the window controls overlay (standalone as the fallback) and a file handler takes images. */
function isNative(manifest) {
  const accept = manifest.file_handlers?.[0]?.accept || {};
  return manifest.display_override?.[0] === "window-controls-overlay" && manifest.display_override.includes("standalone") && ["image/png", "image/jpeg", "image/svg+xml"].every((t) => t in accept);
}

async function checkManifest(page) {
  const href = await page.evaluate(() => document.querySelector('link[rel="manifest"]')?.href);
  const manifest = await (await fetch(href)).json();
  check("manifest has name, display, scope", manifest.name === "Squish" && manifest.display === "standalone" && !!manifest.scope);
  check("manifest start_url is inside scope", new URL(manifest.start_url, href).href.startsWith(new URL(manifest.scope, href).href));
  const sizes = manifest.icons.map((i) => `${i.sizes}/${i.purpose}`);
  check("manifest icons 192, 512 and maskable", ["192x192/any", "512x512/any", "512x512/maskable"].every((s) => sizes.includes(s)), sizes.join(" "));
  for (const icon of manifest.icons) {
    const res = await fetch(new URL(icon.src, href));
    check(`icon ${icon.src} is an image`, res.ok && (res.headers.get("content-type") || "").startsWith("image/"));
  }
  check("manifest merges the title bar and opens images from the file manager", isNative(manifest));
  check("manifest has share_target and shortcuts", !!manifest.share_target && manifest.shortcuts.length === 5);
}

/** PNG to WebP or AVIF in a fresh production worker. Returns "magic bytes, size, dimensions" or throws. */
function convertInWorker(page, workerUrl, format = "webp") {
  return page.evaluate(async ([src, format]) => {
    const canvas = new OffscreenCanvas(320, 200);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#e5322d";
    ctx.fillRect(0, 0, 320, 200);
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 20; i++) ctx.fillRect(i * 15, (i * 37) % 180, 12, 12);
    const file = new File([await canvas.convertToBlob({ type: "image/png" })], "probe.png", { type: "image/png" });
    const worker = new Worker(src, { type: "module" });
    const result = await new Promise((resolve, reject) => {
      worker.onmessage = (e) => {
        if (e.data.progress !== undefined) return; // progress ticks come before the result
        if (e.data.ok) resolve(e.data);
        else reject(new Error(e.data.error));
      };
      worker.onerror = (e) => reject(new Error(e.message || "worker error"));
      worker.postMessage({ id: 1, file, options: { format, quality: 80, pngMode: "lossless", colors: 128, maxSide: 0 } });
    });
    worker.terminate();
    const head = String.fromCharCode(...result.bytes.slice(0, 4)) + String.fromCharCode(...result.bytes.slice(4, 12));
    return `${head.replace(/[^\x20-\x7e]/g, "")} ${result.bytes.byteLength} B ${result.outWidth}x${result.outHeight}`;
  }, [workerUrl, format]);
}

async function renderedRoutes(page) {
  const seen = [];
  for (const hash of ["#/convert", "#/edit", "#/svg", "#/svg/optimize", "#/svg/draw"]) {
    await page.goto(new URL(hash, url).href);
    await page.waitForSelector(`.nav-item[aria-current="page"][href="${hash}"]`, { timeout: 8000 });
    await page.waitForFunction(() => !document.querySelector(".loading"), null, { timeout: 8000 });
    seen.push(hash);
  }
  return seen;
}

const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(url.href, { waitUntil: "networkidle" });
await page.evaluate(() => navigator.serviceWorker.ready);
if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload({ waitUntil: "networkidle" });
check("service worker controls the page", await page.evaluate(() => !!navigator.serviceWorker.controller));
await checkManifest(page);

const sw = await (await fetch(new URL("sw.js", url))).text();
const workerPath = sw.match(/assets\/worker-[\w-]+\.js/)?.[0];
check("production worker chunk found", !!workerPath);
const workerUrl = workerPath ? new URL(workerPath, url).href : "";
const MAGIC = { webp: /^RIFF.*WEBP/, avif: /ftypavif/ };
if (workerUrl) {
  for (const format of ["webp", "avif"]) {
    const online = await convertInWorker(page, workerUrl, format).catch((e) => `ERROR ${e.message}`);
    check(`online: PNG to ${format}`, MAGIC[format].test(online), online);
  }
}
await renderedRoutes(page);

await context.setOffline(true);
await page.goto(url.href);
await page.waitForSelector("#main", { timeout: 8000 });
check("offline: shell loads", true);
check("offline: all tool routes render", (await renderedRoutes(page)).length === 5);
if (workerUrl) {
  for (const format of ["webp", "avif"]) {
    const offline = await convertInWorker(page, workerUrl, format).catch((e) => `ERROR ${e.message}`);
    check(`offline: PNG to ${format} (codec ${format === "avif" ? "cached on first use" : "precached"})`, MAGIC[format].test(offline), offline);
  }
}
check("no page errors", errors.length === 0, errors.join("; "));
await context.close();
await browser.close();
if (failures.length) process.exit(1);

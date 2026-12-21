// Captures README screenshots of the five sidebar entries (light and dark, desktop and phone) from the production preview:
// each one empty and, with a demo image, at work. It waits for frame and tool selectors, never for fixed delays alone.
// Usage: npm run screenshots [-- --out <dir>]   (builds first when dist/ is missing; writes <dir>/<entry>[-empty]-<theme>-<device>.png,
// default docs/screenshots; on desktop also compare-<theme>-desktop.png and palette-<theme>-desktop.png)
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launch } from "./browser.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outArg = process.argv.indexOf("--out");
const out = outArg > 0 ? resolve(process.argv[outArg + 1]) : join(root, "docs", "screenshots");
const vite = join(root, "node_modules", "vite", "bin", "vite.js");
// The five sidebar entries and their hashes (src/tools/registry.js).
const TOOLS = { convert: "#/convert", edit: "#/edit", trace: "#/svg", optimize: "#/svg/optimize", draw: "#/svg/draw" };
const THEMES = ["light", "dark"];
const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
};

function freePort() {
  return new Promise((done, fail) => {
    const server = createServer();
    server.once("error", fail);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => done(port));
    });
  });
}

function run(args) {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [vite, ...args], { cwd: root, stdio: "inherit" });
    child.once("exit", (code) => (code === 0 ? done() : fail(new Error(`vite ${args[0]} exited with ${code}`))));
  });
}

async function startPreview(port) {
  const child = spawn(process.execPath, [vite, "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort", "--bypass-lock"], { cwd: root, stdio: "ignore" });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/`)).ok) return child;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  child.kill();
  throw new Error("preview server did not start");
}

/** Draws a landscape photo-like image in the page and returns it as PNG and JPEG bytes. */
async function makeDemoImages(browser, dir) {
  const page = await browser.newPage();
  await page.setContent("<canvas id=c width=1600 height=1066></canvas>");
  const data = await page.evaluate(async () => {
    const c = document.getElementById("c");
    const x = c.getContext("2d");
    const sky = x.createLinearGradient(0, 0, 0, 700);
    sky.addColorStop(0, "#f6c9a3");
    sky.addColorStop(1, "#fbe9d4");
    x.fillStyle = sky;
    x.fillRect(0, 0, 1600, 1066);
    x.fillStyle = "#fff4e2";
    x.beginPath();
    x.arc(1180, 290, 120, 0, Math.PI * 2);
    x.fill();
    const hills = [["#c4837a", 640, 0.0016], ["#a4554f", 760, 0.0011], ["#6b2f2f", 890, 0.0009]];
    for (const [color, base, freq] of hills) {
      x.fillStyle = color;
      x.beginPath();
      x.moveTo(0, 1066);
      for (let i = 0; i <= 1600; i += 8) x.lineTo(i, base + Math.sin(i * freq * 6 + base) * 70 + Math.sin(i * freq * 17) * 18);
      x.lineTo(1600, 1066);
      x.fill();
    }
    const blob = (type) => new Promise((r) => c.toBlob(r, type, 0.92));
    const b64 = (b) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(",")[1]); f.readAsDataURL(b); });
    return { png: await b64(await blob("image/png")), jpg: await b64(await blob("image/jpeg")) };
  });
  await page.close();
  writeFileSync(join(dir, "sunset-hills.png"), Buffer.from(data.png, "base64"));
  writeFileSync(join(dir, "sunset-hills.jpg"), Buffer.from(data.jpg, "base64"));
  writeFileSync(join(dir, "badge.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><circle cx="100" cy="100" r="80" fill="#e5322d"/><path d="M60 100h80M60 80h80M60 120h80" stroke="#fff" stroke-width="10" stroke-linecap="round"/></svg>`);
  return { photo: join(dir, "sunset-hills.jpg"), png: join(dir, "sunset-hills.png"), svg: join(dir, "badge.svg") };
}

const demoFor = (tool, demo) => ({ convert: [demo.photo, demo.png], edit: [demo.photo], trace: [demo.png], optimize: [demo.svg], draw: [demo.svg] })[tool];

// What to wait for once the demo images are in: a real result on screen, not a fixed timeout.
const READY = {
  convert: (page) => page.waitForFunction(() => document.querySelectorAll('.row[data-status="done"]').length >= 2, null, { timeout: 30000 }),
  edit: (page) => page.waitForSelector(".ed-view canvas", { timeout: 30000 }),
  trace: async (page) => {
    await page.getByRole("button", { name: /download svg/i }).and(page.locator(":enabled")).waitFor({ timeout: 30000 });
    await page.getByText(/tracing your image/i).waitFor({ state: "detached", timeout: 30000 });
  },
  optimize: (page) => page.getByText(/optimizing/i).first().waitFor({ state: "detached", timeout: 30000 }),
  draw: (page) => page.getByRole("application", { name: /drawing canvas/i }).waitFor({ timeout: 30000 }),
};

async function shoot(page, theme, device, name) {
  const file = join(out, `${name}-${theme}-${device}.png`);
  await page.screenshot({ path: file });
  console.log(file);
}

async function open(page, tool) {
  await page.goto(`${page.url().split("#")[0]}${TOOLS[tool]}`, { waitUntil: "networkidle" });
  await page.waitForSelector(`.nav-item[aria-current="page"][href="${TOOLS[tool]}"]`);
  await page.waitForFunction(() => !document.querySelector(".loading"));
  await page.waitForTimeout(250);
}

/** Edit with the Filters panel open and a look applied, so the shot shows an effect. */
async function applyLook(page) {
  await page.getByRole("button", { name: /^filters$/i }).first().click();
  await page.locator(".ed-thumb", { hasText: /^Warm$/ }).click();
  await page.waitForTimeout(400);
}

async function openCompare(page) {
  await page.getByRole("button", { name: /compare/i }).first().click();
  await page.waitForSelector("dialog[open], [role=dialog]");
  await page.waitForTimeout(600);
}

/** The command palette with a query typed, so the shot shows the list narrowing down. */
async function openPalette(page) {
  await page.keyboard.press("Control+k");
  await page.locator(".palette-input").waitFor();
  await page.keyboard.type("svg");
  await page.waitForTimeout(250);
}

async function captureTool(page, tool, theme, device, demo) {
  await open(page, tool);
  await shoot(page, theme, device, `${tool}-empty`);
  await page.locator('input[type="file"]').first().setInputFiles(demoFor(tool, demo));
  await READY[tool](page);
  if (tool === "edit") await applyLook(page);
  await page.waitForTimeout(500);
  await shoot(page, theme, device, tool);
  if (tool === "convert" && device === "desktop") {
    await openCompare(page);
    await shoot(page, theme, device, "compare");
    await page.keyboard.press("Escape");
    await openPalette(page);
    await shoot(page, theme, device, "palette");
    await page.keyboard.press("Escape");
  }
}

async function capture(browser, base, demo) {
  for (const [device, options] of Object.entries(DEVICES)) {
    for (const theme of THEMES) {
      const context = await browser.newContext({ ...options, colorScheme: theme, locale: "en-US", reducedMotion: "reduce" });
      await context.addInitScript((t) => localStorage.setItem("squish:theme", t), theme);
      const page = await context.newPage();
      await page.goto(base, { waitUntil: "networkidle" });
      for (const tool of Object.keys(TOOLS)) await captureTool(page, tool, theme, device, demo);
      await context.close();
    }
  }
}

async function main() {
  if (!existsSync(join(root, "dist", "index.html"))) await run(["build"]);
  mkdirSync(out, { recursive: true });
  const port = await freePort();
  const server = await startPreview(port);
  const browser = await launch();
  try {
    const demo = await makeDemoImages(browser, mkdtempSync(join(tmpdir(), "squish-demo-")));
    await capture(browser, `http://127.0.0.1:${port}/`, demo);
  } finally {
    await browser.close();
    server.kill();
  }
}

await main();

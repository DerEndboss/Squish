// End-to-end smoke test of the Workbench frame and the tools against a production build that is already being served
// (npm run build && npm run preview). Checks the frame (sidebar entry, top bar title, status bar, no page scroll on desktop,
// bottom bar on a phone), then drives the real UI: converts an image in Convert, opens one in Edit, runs the sample in
// Trace and opens Optimize and Draw. Fails on any page error, console error or Content-Security-Policy violation.
// Usage: node scripts/smoke-app.mjs [url]   (default http://127.0.0.1:4173/)
import { deflateSync } from "node:zlib";
import { launch } from "./browser.mjs";

const url = new URL(process.argv[2] || "http://127.0.0.1:4173/");
const failures = [];
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
  if (!ok) failures.push(name);
};

/** A small gradient PNG, built by hand so the script needs no image library. */
function samplePng(width = 320, height = 200) {
  const crc = (buf) => {
    let c = ~0;
    for (const byte of buf) {
      c ^= byte;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) raw.set([(x * 255) / width, (y * 255) / height, 120 + ((x ^ y) & 63)], y * (width * 3 + 1) + 1 + x * 3);
  }
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const png = { name: "smoke.png", mimeType: "image/png", buffer: samplePng() };
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "en-US" });
const page = await context.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text()}`));
await page.addInitScript(() => addEventListener("securitypolicyviolation", (e) => console.error(`CSP ${e.violatedDirective} blocked ${e.blockedURI}`)));

const TITLES = { convert: "Convert", edit: "Edit", trace: "Trace", optimize: "Optimize", draw: "Draw" };
const HASHES = { convert: "#/convert", edit: "#/edit", trace: "#/svg", optimize: "#/svg/optimize", draw: "#/svg/draw" };

async function tool(id) {
  await page.goto(new URL(HASHES[id], url).href);
  await page.waitForSelector(`.nav-item[aria-current="page"][href="${HASHES[id]}"]`);
  await page.waitForFunction(() => !document.querySelector(".loading"));
}

/** The frame around whatever tool is open: right entry, title, status bar, and a page that does not scroll. */
async function checkFrame(id) {
  const frame = await page.evaluate(() => ({
    current: [...document.querySelectorAll('.sidebar [aria-current="page"]')].length,
    title: document.querySelector(".topbar h1")?.textContent,
    status: !!document.querySelector(".statusbar")?.getBoundingClientRect().height,
    scrolls: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1,
    main: !!document.querySelector("main#main"),
  }));
  check(`${id}: one sidebar entry is current and the top bar names the tool`, frame.current === 1 && frame.title === TITLES[id], `${frame.current} current, title ${frame.title}`);
  check(`${id}: status bar is present and the page itself does not scroll`, frame.status && !frame.scrolls && frame.main);
}

/** Tab through the page: focus must never scroll the page itself (a hidden input outside its panel once did, and the frame
 *  slid up with a blank band under it). Panels scroll inside themselves instead. */
async function checkTabbing(id, presses = 70) {
  let top = 0;
  for (let i = 0; i < presses; i++) {
    await page.keyboard.press("Tab");
    top = Math.max(top, await page.evaluate(() => document.documentElement.scrollTop));
  }
  const overflow = await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
  check(`${id}: tabbing through the page never scrolls it`, top === 0 && overflow <= 1, `scrollTop ${top}, overflow ${overflow}`);
}

await page.goto(url.href, { waitUntil: "networkidle" });
await tool("convert");
await checkFrame("convert");
await page.locator('[data-testid="file-input"]').setInputFiles(png);
await page.waitForSelector('.row[data-status="done"]', { timeout: 20000 }).catch(() => {});
check("convert: the image is converted", (await page.locator('.row[data-status="done"]').count()) === 1);

await tool("edit");
await checkFrame("edit");
await page.locator('.ed-drop input[type="file"]').setInputFiles(png);
await page.waitForSelector(".ed-view canvas", { timeout: 20000 }).catch(() => {});
check("edit: the image opens in the workspace", (await page.locator(".ed-view canvas").count()) > 0);

await tool("trace");
await checkFrame("trace");
await page.getByRole("button", { name: /try a sample/i }).click();
const download = page.getByRole("button", { name: /download svg/i });
await download.waitFor({ timeout: 30000 }).catch(() => {});
check("trace: the sample is traced", await download.isVisible().catch(() => false));
await checkTabbing("trace");

await tool("optimize");
await checkFrame("optimize");
check("optimize: the tool renders", await page.getByText("Make any SVG smaller").isVisible().catch(() => false));
await page.getByRole("button", { name: /try a sample/i }).click();
await page.getByRole("button", { name: /download svg/i }).waitFor({ timeout: 30000 }).catch(() => {});
await checkTabbing("optimize");

await tool("draw");
await checkFrame("draw");
check("draw: the canvas renders", await page.getByRole("application", { name: /drawing canvas/i }).isVisible().catch(() => false));

// switching entries inside the svg module keeps the one tool mounted
await page.locator('.sidebar a[href="#/svg"]').click();
await page.waitForSelector('.nav-item[aria-current="page"][href="#/svg"]');
check("trace: the traced sample is still there after visiting Optimize and Draw", await download.isVisible().catch(() => false));

// a phone: the sidebar is the bottom bar, the status bar is gone, nothing overflows sideways
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(new URL("#/convert", url).href);
await page.waitForFunction(() => !document.querySelector(".loading"));
const phone = await page.evaluate(() => {
  const bar = document.querySelector(".sidebar").getBoundingClientRect();
  const items = [...document.querySelectorAll(".sidebar .nav-item")].filter((a) => a.getBoundingClientRect().width > 0).length;
  return { atBottom: Math.abs(bar.bottom - innerHeight) <= 1, items, noStatus: getComputedStyle(document.querySelector(".statusbar")).display === "none", overflow: document.documentElement.scrollWidth > innerWidth + 1 };
});
check("phone: five tools in a fixed bottom bar, no status bar, no sideways overflow", phone.atBottom && phone.items === 5 && phone.noStatus && !phone.overflow, JSON.stringify(phone));
await page.setViewportSize({ width: 320, height: 640 });
check("320px: nothing overflows sideways", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

check("no page errors, console errors or CSP violations", problems.length === 0, problems.join(" | "));
await browser.close();
if (failures.length) process.exit(1);

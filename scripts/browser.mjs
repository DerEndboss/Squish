// Shared helper for the Playwright smoke and screenshot scripts: finds the newest local Chromium and launches it.
import { chromium } from "playwright-core";
import { readdirSync } from "node:fs";
import { homedir } from "node:os";

export function findChromium() {
  const root = `${homedir()}/.cache/ms-playwright`;
  const dirs = readdirSync(root).filter((d) => d.startsWith("chromium-")).sort();
  return `${root}/${dirs.at(-1)}/chrome-linux64/chrome`;
}

export function launch() {
  return chromium.launch({ executablePath: findChromium(), args: ["--no-sandbox"] });
}

/** Screenshot of a URL at a viewport and theme: node-callable helper used by the visual checks. */
export async function shot(browser, { url, path, width, height, theme = "light", actions }) {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate((t) => localStorage.setItem("squish:theme", t), theme);
  await page.reload({ waitUntil: "networkidle" });
  if (actions) await actions(page);
  await page.screenshot({ path, fullPage: false });
  await ctx.close();
}

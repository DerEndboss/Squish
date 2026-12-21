// Computes the contrast of every text pair in src/tokens.css (WCAG 2): body text needs 4.5:1.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const tokensCss = readFileSync(resolve(import.meta.dirname, "tokens.css"), "utf8");

const [light, dark] = [tokensCss.slice(0, tokensCss.indexOf('\n:root[data-theme="dark"]')), tokensCss.slice(tokensCss.indexOf('\n:root[data-theme="dark"]'))];

function vars(block) {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

function parse(value) {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) return { rgb: [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)), a: 1 };
  const fn = value.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*(?:\/\s*([\d.]+))?\s*\)$/);
  if (fn) return { rgb: [fn[1], fn[2], fn[3]].map(Number), a: fn[4] === undefined ? 1 : Number(fn[4]) };
  throw new Error(`cannot parse ${value}`);
}

const over = (top, bottom) => ({ rgb: top.rgb.map((c, i) => c * top.a + bottom.rgb[i] * (1 - top.a)), a: 1 });
const channel = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = ({ rgb }) => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
const ratio = (fg, bg) => {
  const [a, b] = [luminance(over(fg, bg)), luminance(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};

const themes = { light: vars(light), dark: { ...vars(light), ...vars(dark) } };
const color = (theme, name) => parse(themes[theme][name]);

// [foreground, background] pairs that carry text
const PAIRS = [
  ["ink", "panel"], ["ink", "canvas"], ["ink", "hover"], ["ink", "field"], ["ink", "accent-soft"],
  ["muted", "panel"], ["muted", "canvas"], ["muted", "hover"], ["muted", "press"], ["muted", "field"],
  ["accent-ink", "accent"], ["accent-ink", "accent-hover"],
  ["danger", "panel"], ["danger", "canvas"], ["danger", "danger-soft"],
  ["success", "panel"], ["success", "canvas"], ["success", "hover"],
  ["warn", "panel"], ["warn", "warn-soft"],
  ["tip-ink", "tip"],
];

describe.each(["light", "dark"])("%s tokens", (theme) => {
  it.each(PAIRS)("%s on %s reaches 4.5:1", (fg, bg) => {
    const backdrop = color(theme, "color-panel");
    expect(ratio(color(theme, `color-${fg}`), over(color(theme, `color-${bg}`), backdrop))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["field", "panel", "canvas"])("draws control edges (inputs, secondary buttons, switch tracks) at 3:1 on %s", (bg) => {
    expect(ratio(color(theme, "color-control-line"), color(theme, `color-${bg}`))).toBeGreaterThanOrEqual(3);
  });

  it("keeps the accent usable as a focus ring and control edge (3:1) on the panel", () => {
    expect(ratio(color(theme, "color-accent"), color(theme, "color-panel"))).toBeGreaterThanOrEqual(3);
  });
});

describe("theme-color hexes", () => {
  const read = (file) => readFileSync(resolve(import.meta.dirname, "..", file), "utf8");

  it("index.html carries the panel colour of each theme, so the title bar matches the top bar", () => {
    const metas = [...read("index.html").matchAll(/<meta name="theme-color"([^>]*)>/g)].map((m) => ({ media: /media="([^"]*)"/.exec(m[1])?.[1], content: /content="(#[0-9a-f]{6})"/i.exec(m[1])?.[1] }));
    expect(metas.find((m) => !m.media)?.content).toBe(themes.light["color-panel"]);
    expect(metas.find((m) => m.media === "(prefers-color-scheme: dark)")?.content).toBe(themes.dark["color-panel"]);
  });

  it("the web manifest uses the light panel colour", () => {
    const manifest = JSON.parse(read("public/manifest.webmanifest"));
    expect(manifest.theme_color).toBe(themes.light["color-panel"]);
    expect(manifest.background_color).toBe(themes.light["color-app"]);
  });
});

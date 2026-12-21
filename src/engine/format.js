// Formatting helpers for sizes and percentages. Pure, no DOM.
import { fixed, locale } from "../i18n/core.js";

const UNITS = ["B", "kB", "MB", "GB"];

/** 1536 -> "1.5 kB" (decimal comma in German and Spanish). Decimal units, because that is what file managers show. */
export function formatBytes(n) {
  if (!Number.isFinite(n) || n < 0) return "-";
  let value = n;
  let unit = 0;
  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const digits = unit === 0 || value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${fixed(value, digits)} ${UNITS[unit]}`;
}

/** Share saved as a whole percent, negative when the file grew. */
export function savedPercent(before, after) {
  if (!before) return 0;
  return Math.round((1 - after / before) * 100);
}

/** 58 -> "58%" in English, "58 %" in German and Spanish. */
export function formatPercent(pct) {
  return new Intl.NumberFormat(locale(), { style: "percent", maximumFractionDigits: 0 }).format(pct / 100);
}

/** 1920, 1080 -> "1920 × 1080" */
export function formatDimensions(width, height) {
  return `${width} × ${height}`;
}

/** A target the way people type it: 2000 -> "2 kB", 1500000 -> "1.5 MB"; anything else falls back to formatBytes. */
export function formatTarget(bytes) {
  if (bytes >= 1_000_000 && bytes % 100_000 === 0) return `${fixed(bytes / 1_000_000, bytes % 1_000_000 === 0 ? 0 : 1)} MB`;
  if (bytes >= 1000 && bytes % 1000 === 0) return `${fixed(bytes / 1000, 0)} kB`;
  return formatBytes(bytes);
}

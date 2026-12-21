// Pure helpers for the export panel: sizes, names and the quality search for a target file size.
import { formatBytes } from "../../../engine/format.js";

export const SCALES = [100, 75, 50, 25];

export function scaledDims(w, h, percent) {
  const f = Math.min(100, Math.max(1, percent)) / 100;
  return { w: Math.max(1, Math.round(w * f)), h: Math.max(1, Math.round(h * f)) };
}

/** The engine fits an image inside a square box, so a scale becomes the new long side (0 = keep). */
export function maxSideFor(w, h, percent) {
  return percent >= 100 ? 0 : Math.max(1, Math.round(Math.max(w, h) * (percent / 100)));
}

/** "holiday photo.HEIC" -> "holiday photo-edited" (the extension is added by the caller). */
export function editedBase(name) {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name).trim() || "image";
  return base.endsWith("-edited") ? base : `${base}-edited`;
}

/** "320" or "1.5" with a unit -> bytes; null when it is empty or not a positive number. */
export function targetBytes(value, unit) {
  const n = Number(String(value).replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * (unit === "MB" ? 1_000_000 : 1000));
}

export function describeSize(bytes) {
  return formatBytes(bytes);
}

async function narrow(encode, limit, low, high, best, { maxRuns, shouldStop }) {
  let found = best;
  let lo = low;
  let hi = high;
  for (let run = 2; run < maxRuns && hi - lo > 1 && !shouldStop(); run += 1) {
    const mid = Math.round((lo + hi) / 2);
    const size = await encode(mid);
    if (size <= limit) {
      found = { quality: mid, size, fits: true };
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return found;
}

/**
 * Finds the highest quality whose output still fits `limit` bytes with a short binary search.
 * `encode(quality)` resolves to the size in bytes. Returns { quality, size, fits }; when even the lowest quality is
 * too big, `fits` is false and the lowest result is returned. At most `maxRuns` encodes.
 */
export async function searchQuality(encode, limit, { lo = 5, hi = 100, maxRuns = 7, shouldStop = () => false } = {}) {
  const top = await encode(hi);
  if (top <= limit) return { quality: hi, size: top, fits: true };
  const bottom = await encode(lo);
  if (bottom > limit) return { quality: lo, size: bottom, fits: false };
  return narrow(encode, limit, lo, hi, { quality: lo, size: bottom, fits: true }, { maxRuns, shouldStop });
}

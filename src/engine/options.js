// The option model of one conversion run, plus the pure helpers around it.
import { msg } from "../i18n/core.js";

export const FORMATS = [
  { id: "keep", label: msg("Keep") },
  { id: "jpeg", label: "JPEG", mime: "image/jpeg", ext: "jpg" },
  { id: "png", label: "PNG", mime: "image/png", ext: "png" },
  { id: "webp", label: "WebP", mime: "image/webp", ext: "webp" },
  { id: "avif", label: "AVIF", mime: "image/avif", ext: "avif" },
];

export const PNG_MODES = [
  { id: "lossless", label: msg("Lossless") },
  { id: "reduce", label: msg("Reduce colors") },
];

export const DEFAULT_OPTIONS = {
  format: "keep",
  quality: 80,
  pngMode: "lossless",
  colors: 128,
  maxSide: 0, // 0 = keep the original size
  targetBytes: 0, // 0 = no target; otherwise the search picks quality (or the colour count) to fit
  background: "#ffffff", // what transparent pixels turn into when the output is JPEG
  keepFormat: "", // what "keep" means for inputs we cannot write back (HEIC): "" = by the input's type
};

/** Longest-side presets of the resize control; 0 is "original". */
export const SIZE_PRESETS = [0, 3840, 2560, 1920, 1280, 800, 512];

/** The search range of the target-size mode, per encoder setting. */
export const TARGET_RANGE = { quality: [1, 90], colors: [2, 256] };

const BY_MIME = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

/** True when a file can be written back in its own format (JPEG, PNG, WebP, AVIF); GIF, SVG, HEIC, BMP... cannot. */
export const canKeepFormat = (file) => Object.hasOwn(BY_MIME, file.type);

/** The target format id for a file: an explicit choice, or the file's own when it is one we can write. */
export function resolveFormat(file, options) {
  if (options.format !== "keep") return options.format;
  return options.keepFormat || BY_MIME[file.type] || "png";
}

export function extensionOf(formatId) {
  return FORMATS.find((f) => f.id === formatId)?.ext || "png";
}

export function mimeOf(formatId) {
  return FORMATS.find((f) => f.id === formatId)?.mime || "image/png";
}

/** "holiday photo.HEIC" -> "holiday photo.webp" */
export function outputName(name, formatId) {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  return `${base}.${extensionOf(formatId)}`;
}

/** Fit inside a maxSide x maxSide box, keep the aspect ratio, never enlarge. 0 = no limit. */
export function fitSize(width, height, maxSide) {
  const limit = Math.floor(Number(maxSide) || 0);
  if (limit <= 0) return { width, height };
  const longest = Math.max(width, height);
  if (longest <= limit) return { width, height };
  const scale = limit / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Make names unique inside one zip: a.png, a (2).png */
export function uniqueNames(names) {
  const seen = new Map();
  return names.map((name) => {
    const count = seen.get(name) || 0;
    seen.set(name, count + 1);
    if (count === 0) return name;
    const dot = name.lastIndexOf(".");
    return dot > 0 ? `${name.slice(0, dot)} (${count + 1})${name.slice(dot)}` : `${name} (${count + 1})`;
  });
}

/** Quality has no meaning for PNG, so the UI hides the slider then. */
export function usesQuality(formatId) {
  return formatId === "jpeg" || formatId === "webp" || formatId === "avif";
}

const UNIT_BYTES = { kB: 1000, MB: 1_000_000 };

/** The target in bytes from what the user typed ("1.5", "MB"), or 0 when it is not a usable number. */
export function targetBytesFrom(value, unit) {
  const bytes = Math.round(Number(value) * (UNIT_BYTES[unit] || 0));
  return Number.isFinite(bytes) && bytes >= 1000 ? bytes : 0;
}

/** "#RRGGBB" or "#RGB" to [r, g, b]; white for anything else. */
export function parseHex(color) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color).trim());
  if (!m) return [255, 255, 255];
  const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

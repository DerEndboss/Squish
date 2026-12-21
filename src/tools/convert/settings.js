// What the user picked in the settings panel, kept in localStorage under a versioned key, and the plain engine options
// derived from it. Everything loaded from storage is validated: a hand-edited or old value falls back to the default.
import { DEFAULT_OPTIONS, FORMATS, PNG_MODES, SIZE_PRESETS, targetBytesFrom } from "../../engine/options.js";

export const SETTINGS_KEY = "squish:convert:v1";
export const MIN_SIDE = 16;
export const MAX_SIDE = 16384;

export const DEFAULT_SETTINGS = {
  format: DEFAULT_OPTIONS.format,
  quality: DEFAULT_OPTIONS.quality,
  pngMode: DEFAULT_OPTIONS.pngMode,
  colors: DEFAULT_OPTIONS.colors,
  size: "original", // "original", a preset like "1920", or "custom"
  customSide: 1600,
  targetOn: false,
  targetValue: "200",
  targetUnit: "kB",
  background: DEFAULT_OPTIONS.background,
};

const SIZE_CHOICES = ["original", ...SIZE_PRESETS.filter(Boolean).map(String), "custom"];

const int = (value, lo, hi, fallback) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};

function sanitizeTarget(raw, s) {
  s.targetOn = raw.targetOn === true;
  if (typeof raw.targetValue === "string" && raw.targetValue.length <= 12) s.targetValue = raw.targetValue;
  if (raw.targetUnit === "kB" || raw.targetUnit === "MB") s.targetUnit = raw.targetUnit;
}

/** Merge a stored object over the defaults, dropping anything invalid. */
export function sanitizeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== "object") return s;
  if (FORMATS.some((f) => f.id === raw.format)) s.format = raw.format;
  if (PNG_MODES.some((m) => m.id === raw.pngMode)) s.pngMode = raw.pngMode;
  if (SIZE_CHOICES.includes(raw.size)) s.size = raw.size;
  s.quality = int(raw.quality, 1, 100, s.quality);
  s.colors = int(raw.colors, 2, 256, s.colors);
  const side = Math.round(Number(raw.customSide));
  if (side >= MIN_SIDE && side <= MAX_SIDE) s.customSide = side; // an empty or tiny value falls back to the default
  sanitizeTarget(raw, s);
  if (/^#[0-9a-f]{6}$/i.test(raw.background || "")) s.background = raw.background.toLowerCase();
  return s;
}

export function loadSettings(storage = globalThis.localStorage) {
  try {
    return sanitizeSettings(JSON.parse(storage.getItem(SETTINGS_KEY)));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings, storage = globalThis.localStorage) {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // private mode or a full quota: the settings just do not persist
  }
}

/** Longest side in px for the engine: 0 keeps the original size. */
export function maxSideOf(settings) {
  if (settings.size === "original") return 0;
  if (settings.size === "custom") {
    const n = Number(settings.customSide);
    return n >= MIN_SIDE ? Math.min(MAX_SIDE, Math.round(n)) : 0; // a half-typed number does not resize
  }
  return Number(settings.size) || 0;
}

/** The plain options object the worker receives. */
export function engineOptions(settings) {
  return {
    format: settings.format,
    quality: settings.quality,
    pngMode: settings.pngMode,
    colors: settings.colors,
    maxSide: maxSideOf(settings),
    targetBytes: settings.targetOn ? targetBytesFrom(settings.targetValue, settings.targetUnit) : 0,
    background: settings.background,
  };
}

/** True when the target switch is on but the typed number cannot be used (so the UI can say so). */
export function targetInvalid(settings) {
  return settings.targetOn && targetBytesFrom(settings.targetValue, settings.targetUnit) === 0;
}

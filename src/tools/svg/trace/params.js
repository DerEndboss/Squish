// Trace settings and how they map onto imagetracerjs options. Pure, shared by the UI and the worker.
import { msg } from "../../../i18n/core.js";

export const MAX_TRACE_SIDE = 1600;

/** Presets. `colors` and friends are the starting values; the user can move every slider afterwards. */
export const PRESETS = [
  { id: "logo", label: msg("Logo / icon"), note: msg("Few colors, crisp edges"), p: { colors: 6, detail: 55, speckle: 16, blur: 0, corners: true, mode: "fill", removeBg: false } },
  { id: "illustration", label: msg("Illustration"), note: msg("Flat shapes, smooth curves"), p: { colors: 16, detail: 50, speckle: 8, blur: 1, corners: false, mode: "fill", removeBg: false } },
  { id: "photo", label: msg("Photo"), note: msg("Many colors, more detail"), p: { colors: 32, detail: 60, speckle: 4, blur: 2, corners: false, mode: "fill", removeBg: false } },
  { id: "lineart", label: msg("Black and white"), note: msg("Line art on transparent"), p: { colors: 2, detail: 60, speckle: 10, blur: 0, corners: true, mode: "fill", removeBg: true } },
  { id: "sketch", label: msg("Sketch"), note: msg("Outlines only"), p: { colors: 4, detail: 45, speckle: 20, blur: 1, corners: false, mode: "stroke", removeBg: true } },
  { id: "posterize", label: msg("Posterize"), note: msg("A few bold colors"), p: { colors: 4, detail: 30, speckle: 24, blur: 3, corners: false, mode: "fill", removeBg: false } },
];

export const DEFAULT_PRESET = "illustration";

export function presetParams(id) {
  const preset = PRESETS.find((p) => p.id === id) || PRESETS[1];
  return { preset: preset.id, ...preset.p };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Detail 0..100 to the curve fitting tolerance: 0 is 10 (loose), 50 is 1, 100 is 0.1 (tight). */
export function toleranceFor(detail) {
  return 10 ** (1 - clamp(detail, 0, 100) / 50);
}

/** The imagetracerjs option object for a params object. A fresh object each call: the library mutates what it is given. */
export function tracerOptions(params, extra = {}) {
  const tol = toleranceFor(params.detail);
  const blur = clamp(Math.round(params.blur), 0, 5);
  const lineart = params.preset === "lineart";
  return {
    ltres: tol,
    qtres: tol,
    pathomit: clamp(Math.round(params.speckle), 0, 100),
    rightangleenhance: Boolean(params.corners),
    colorsampling: lineart ? 0 : 2,
    numberofcolors: clamp(Math.round(params.colors), 2, 64),
    mincolorratio: 0,
    colorquantcycles: lineart ? 1 : 3,
    layering: 0,
    roundcoords: 1,
    blurradius: blur,
    blurdelta: 20,
    ...(lineart ? { pal: [{ r: 0, g: 0, b: 0, a: 255 }, { r: 255, g: 255, b: 255, a: 255 }] } : {}),
    ...extra,
  };
}

const WHITE = { r: 255, g: 255, b: 255, a: 255 };

/**
 * The color "Remove the background" drops. Normally the color of the image corners. Black and white always drops white:
 * it promises dark ink on transparent, and a photo with dark corners would otherwise come out as white shapes nobody can see.
 */
export function backgroundFor(params, corner) {
  return params.preset === "lineart" && corner.a > 127 ? WHITE : corner;
}

/** The longest side the image is traced at. */
export function traceSize(width, height, cap = MAX_TRACE_SIDE) {
  const longest = Math.max(width, height);
  if (longest <= cap) return { w: width, h: height, scaled: false };
  const k = cap / longest;
  return { w: Math.max(1, Math.round(width * k)), h: Math.max(1, Math.round(height * k)), scaled: true };
}

/** Stroke width of outline traces in SVG units of the traced image. */
export function strokeWidthFor(width, height) {
  return Math.max(1, Math.round(Math.max(width, height) / 600));
}

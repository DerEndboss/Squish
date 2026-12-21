// Turning a file into an ImageBitmap the editor can work on, with the limits that keep the browser alive.
import { tr } from "../../../i18n/core.js";
import { makeCanvas } from "../lib/paint.js";

/** Above this the editor warns that big edits will be slow. */
export const WARN_PIXELS = 40_000_000;
/** Above this the image is refused: canvases that large fail or go blank in several browsers. */
export const MAX_PIXELS = 100_000_000;
export const MAX_SIDE = 16_384;

export function checkSize(w, h) {
  if (!w || !h) return tr("This image has no size.");
  if (w > MAX_SIDE || h > MAX_SIDE || w * h > MAX_PIXELS) {
    return tr("This image is too large to edit here (limit {limit} megapixels). Shrink it with Convert first.", { limit: MAX_PIXELS / 1e6 });
  }
  return null;
}

/** An Error the UI can tell apart: `code` is "too-large" for the size limit. */
function sizeError(message) {
  const error = new Error(message);
  error.code = "too-large";
  return error;
}

function isHeic(file) {
  return /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name || "");
}

function isSvg(file) {
  return file.type === "image/svg+xml" || /\.svg$/i.test(file.name || "");
}

async function viaImageElement(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const natural = Math.max(img.naturalWidth, img.naturalHeight);
    const scale = natural && natural < 1024 ? 1024 / natural : 1;
    const w = Math.round((img.naturalWidth || 1024) * scale);
    const h = Math.round((img.naturalHeight || 1024) * scale);
    const canvas = makeCanvas(w, h);
    canvas.getContext("2d").drawImage(img, 0, 0, w, h);
    return await createImageBitmap(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function viaHeic(file) {
  const { heicTo } = await import("heic-to/csp");
  const blob = await heicTo({ blob: file, type: "image/png" });
  return createImageBitmap(blob);
}

/**
 * createImageBitmap is the only decoder that reports a corrupt or truncated raster honestly. An <img> element accepts a
 * cut-off JPEG (the header is intact) and then paints nothing, which would open as a blank canvas, so it is used only
 * for SVG, the one format createImageBitmap cannot read. HEIC goes through the lazy decoder where the browser lacks it.
 */
async function decode(file) {
  try {
    return await createImageBitmap(file);
  } catch {
    try {
      if (isHeic(file)) return await viaHeic(file);
      if (isSvg(file)) return await viaImageElement(file);
    } catch {
      /* falls through to the readable error */
    }
    throw new Error(tr("This file could not be opened as an image."));
  }
}

/** Decode any image the browser can draw (plus HEIC through a lazy decoder). Throws a readable error. */
export async function loadBitmap(file) {
  const bitmap = await decode(file);
  const problem = checkSize(bitmap.width, bitmap.height);
  if (problem) {
    bitmap.close();
    throw sizeError(problem);
  }
  return bitmap;
}

/** A blank canvas as a bitmap. `color` is a CSS colour, or null for a transparent canvas. */
export async function blankBitmap(w, h, color) {
  const problem = checkSize(w, h);
  if (problem) throw sizeError(problem);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  if (color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
  }
  return createImageBitmap(canvas);
}

// Decode -> resize -> encode. Runs inside a worker, but only needs OffscreenCanvas
// and WebAssembly, so it is plain async functions.
//
// SVG does NOT work here: createImageBitmap cannot decode SVG in a worker. The Convert tool rasterizes SVG (and
// decodes HEIC) before the file gets here, so everything this module sees is a bitmap format the browser can read.
import { encode as encodeJpeg } from "@jsquash/jpeg";
import { encode as encodePng } from "@jsquash/png";
import optimisePng from "@jsquash/oxipng/optimise.js";
import { encode as encodeWebp } from "@jsquash/webp";
import { encode as encodeAvif } from "@jsquash/avif";
import resize from "@jsquash/resize";
import UPNG from "upng-js";
import { animationOf } from "./animation.js";
import { kindOf, stripMetadata } from "./metadata.js";
import { TARGET_RANGE, fitSize, mimeOf, parseHex, resolveFormat } from "./options.js";
import { searchTarget, stepsFor } from "./target.js";

const THUMB_SIZE = 192;
const BIG_IMAGE_PIXELS = 3_000_000;

/** Any format the browser can draw (JPEG, PNG, WebP, AVIF, GIF, BMP, ICO...) -> ImageData. */
export async function decodeFile(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0);
    return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

/** JPEG has no alpha: paint transparent pixels onto a background colour ([r, g, b]) instead of black. */
export function flattenOn(imageData, [r, g, b] = [255, 255, 255]) {
  const px = imageData.data;
  const back = [r, g, b];
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3];
    if (a === 255) continue;
    const k = a / 255;
    for (let c = 0; c < 3; c += 1) px[i + c] = Math.round(px[i + c] * k + back[c] * (1 - k));
    px[i + 3] = 255;
  }
  return imageData;
}

export function flattenOnWhite(imageData) {
  return flattenOn(imageData, [255, 255, 255]);
}

async function encodePngReduce(imageData, colors, level = 3) {
  const count = Math.max(2, Math.min(256, Math.round(colors)));
  const bytes = UPNG.encode([imageData.data.buffer.slice(0)], imageData.width, imageData.height, count);
  return new Uint8Array(await optimisePng(bytes, { level }));
}

async function encodePngLossless(imageData) {
  return new Uint8Array(await optimisePng(await encodePng(imageData), { level: 3 }));
}

function avifOptions(imageData, quality) {
  const big = imageData.width * imageData.height > BIG_IMAGE_PIXELS;
  return { quality, speed: big ? 8 : 6 };
}

const RAW_ENCODERS = {
  jpeg: (img, o, q = o.quality) => encodeJpeg(img, { quality: q }),
  webp: (img, o, q = o.quality) => encodeWebp(img, { quality: q }),
  avif: (img, o, q = o.quality) => encodeAvif(img, avifOptions(img, q)),
  png: (img, o) => (o.pngMode === "reduce" ? encodePngReduce(img, o.colors) : encodePngLossless(img)),
};

export async function encodeImage(imageData, formatId, options) {
  const source = formatId === "jpeg" ? flattenOn(imageData, parseHex(options.background || "#ffffff")) : imageData;
  return new Uint8Array(await RAW_ENCODERS[formatId](source, options));
}

/** Resize the picture and give back a small preview of the original for the results list. */
async function makeThumb(imageData, size = THUMB_SIZE) {
  const scale = Math.min(1, size / Math.max(imageData.width, imageData.height));
  const width = Math.max(1, Math.round(imageData.width * scale));
  const height = Math.max(1, Math.round(imageData.height * scale));
  const bitmap = await createImageBitmap(imageData, { resizeWidth: width, resizeHeight: height, resizeQuality: "medium" });
  try {
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext("2d").drawImage(bitmap, 0, 0);
    return await canvas.convertToBlob({ type: "image/webp", quality: 0.82 });
  } finally {
    bitmap.close();
  }
}

/** The original bytes without metadata, when keeping them is safe (same format, not resized, upright). */
async function strippedOriginal(file, formatId, resized) {
  if (resized || file.type !== mimeOf(formatId)) return null;
  const stripped = stripMetadata(new Uint8Array(await file.arrayBuffer()));
  // An orientation other than 1 would show sideways once the tag is gone: re-encode instead.
  if (!stripped || stripped.orientation !== 1 || kindOf(stripped.bytes) !== formatId) return null;
  return stripped.bytes;
}

function searchSetting(formatId, options, image, hooks) {
  const isPng = formatId === "png";
  const [lo, hi] = isPng ? TARGET_RANGE.colors : TARGET_RANGE.quality;
  const encodeAt = async (value) => {
    await hooks.tick?.();
    hooks.check?.();
    const out = isPng ? await encodePngReduce(image, value, 2) : await RAW_ENCODERS[formatId](image, options, value);
    return new Uint8Array(out);
  };
  hooks.onProgress?.({ phase: "search", step: 0, steps: stepsFor(lo, hi) });
  return searchTarget({
    encodeAt,
    limit: options.targetBytes,
    lo,
    hi,
    onStep: (p) => hooks.onProgress?.({ phase: "search", ...p }),
    shouldStop: hooks.shouldStop,
  });
}

async function encodeOnce(image, formatId, options, hooks) {
  hooks.onProgress?.({ phase: "encode" });
  if (!options.targetBytes) return { bytes: new Uint8Array(await RAW_ENCODERS[formatId](image, options)), value: null, fits: true };
  const found = await searchSetting(formatId, options, image, hooks);
  return { bytes: found.bytes, value: found.value, fits: found.fits };
}

/** Decode, take the preview of the original, and work out the target size. */
async function readSource(file, options, hooks) {
  hooks.onProgress?.({ phase: "decode" });
  const image = await decodeFile(file);
  hooks.check?.();
  const thumb = hooks.thumb ? await makeThumb(image) : null;
  const target = fitSize(image.width, image.height, options.maxSide);
  const resized = target.width !== image.width || target.height !== image.height;
  return { image, original: { width: image.width, height: image.height }, thumb, target, resized };
}

async function shapeImage(source, formatId, options, hooks) {
  let { image } = source;
  if (source.resized) {
    hooks.onProgress?.({ phase: "resize" });
    image = await resize(image, { width: source.target.width, height: source.target.height, method: "lanczos3" });
  }
  if (formatId === "jpeg") flattenOn(image, parseHex(options.background || "#ffffff"));
  return image;
}

/** The stripped original is the answer without encoding when it already fits the target, or when it is an APNG. */
function keepsOriginal(kept, animation, { targetBytes }) {
  if (!kept) return false;
  return targetBytes ? kept.byteLength <= targetBytes : animation === "png";
}

/**
 * One full run. Returns the bytes and what happened to them:
 * { bytes, formatId, kept, width, height, outWidth, outHeight, value, targetMiss, animationLost, thumb }
 *
 * An animation (GIF, WebP, APNG) is decoded as its first frame only: `animationLost` says so. An APNG that is written
 * back as PNG at its own size keeps its frames, because the stripped original is kept.
 *
 * Metadata (EXIF, GPS, XMP...) never survives: the re-encode drops it. The one path that returns the original bytes
 * ("kept": the original is already smaller than anything we can make) strips them first, or is not taken at all.
 *
 * hooks: { thumb, onProgress({phase, step, steps}), shouldStop(), check(), tick() }
 */
export async function processFile(file, options, hooks = {}) {
  const formatId = resolveFormat(file, options);
  const source = await readSource(file, options, hooks);
  const kept = await strippedOriginal(file, formatId, source.resized);
  const animation = await animationOf(file);
  if (keepsOriginal(kept, animation, options)) return keptResult(kept, formatId, source);
  const image = await shapeImage(source, formatId, options, hooks);
  const done = await encodeOnce(image, formatId, options, hooks);
  if (kept && kept.byteLength < done.bytes.byteLength) return keptResult(kept, formatId, source);
  return {
    bytes: done.bytes,
    formatId,
    kept: false,
    ...source.original,
    outWidth: image.width,
    outHeight: image.height,
    value: done.value,
    targetMiss: Boolean(options.targetBytes) && !done.fits,
    animationLost: Boolean(animation),
    thumb: source.thumb,
  };
}

function keptResult(bytes, formatId, { original, thumb }) {
  return { bytes, formatId, kept: true, ...original, outWidth: original.width, outHeight: original.height, value: null, targetMiss: false, animationLost: false, thumb };
}

// Pixel work off the main thread: adjust, filters, blur, sharpen, regions and resizing. The page sends an ImageBitmap
// (transferred), the worker answers with a new ImageBitmap. A "session" keeps one image and a small preview copy so
// slider drags only run on the preview.
import { downscaleSteps } from "./lib/geometry.js";
import { runSteps } from "./lib/pixels.js";
import { paintStroke } from "./lib/paint.js";

const PREVIEW_SIDE = 1600;
let session = null;

function canvasOf(w, h) {
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Not enough memory for an image of this size");
  return { canvas, ctx };
}

/** Draw a bitmap at a smaller size in halving steps, which keeps fine detail much better than one jump. */
function drawScaled(bitmap, w, h) {
  let source = bitmap;
  for (const step of downscaleSteps(bitmap.width, bitmap.height, w, h)) {
    const { canvas, ctx } = canvasOf(step.w, step.h);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, step.w, step.h);
    source = canvas;
  }
  if (source === bitmap) {
    const { canvas, ctx } = canvasOf(w, h);
    ctx.drawImage(bitmap, 0, 0);
    source = canvas;
  }
  return source;
}

function readPixels(bitmap) {
  const { ctx } = canvasOf(bitmap.width, bitmap.height);
  ctx.drawImage(bitmap, 0, 0);
  return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
}

async function toBitmap(img) {
  const { canvas, ctx } = canvasOf(img.width, img.height);
  ctx.putImageData(img, 0, 0);
  return createImageBitmap(canvas);
}

function previewSize(w, h) {
  const k = Math.min(1, PREVIEW_SIDE / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

const HANDLERS = {
  async open({ bitmap }) {
    session?.bitmap.close();
    const size = previewSize(bitmap.width, bitmap.height);
    const small = drawScaled(bitmap, size.w, size.h);
    const ctx = small.getContext("2d");
    session = { bitmap, preview: ctx.getImageData(0, 0, size.w, size.h), k: size.w / bitmap.width };
    return { reply: { previewWidth: size.w, previewHeight: size.h } };
  },
  async preview({ steps }) {
    const copy = new ImageData(new Uint8ClampedArray(session.preview.data), session.preview.width, session.preview.height);
    runSteps(copy, steps, session.k);
    return { reply: {}, bitmap: await toBitmap(copy) };
  },
  async apply({ steps }) {
    const img = readPixels(session.bitmap);
    runSteps(img, steps, 1);
    return { reply: {}, bitmap: await toBitmap(img) };
  },
  async once({ bitmap, steps }) {
    const img = readPixels(bitmap);
    bitmap.close();
    runSteps(img, steps, 1);
    return { reply: {}, bitmap: await toBitmap(img) };
  },
  async resize({ bitmap, width, height }) {
    const out = bitmap.width === width && bitmap.height === height ? bitmap : drawScaled(bitmap, width, height);
    const result = await createImageBitmap(out);
    if (out !== bitmap) bitmap.close();
    return { reply: {}, bitmap: result };
  },
  /** Draw the image through a matrix into a new canvas, then strokes (brush, eraser) and small overlay bitmaps. */
  async compose({ bitmap, width, height, matrix, strokes = [], images = [] }) {
    const { canvas, ctx } = canvasOf(width, height);
    ctx.imageSmoothingQuality = "high";
    ctx.save();
    ctx.transform(...(matrix || [1, 0, 0, 1, 0, 0]));
    ctx.drawImage(bitmap, 0, 0);
    ctx.restore();
    bitmap.close();
    for (const op of strokes) paintStroke(ctx, op);
    for (const img of images) {
      ctx.drawImage(img.bitmap, img.x, img.y);
      img.bitmap.close();
    }
    return { reply: {}, bitmap: await createImageBitmap(canvas) };
  },
  async close() {
    session?.bitmap.close();
    session = null;
    return { reply: {} };
  },
};

const NEEDS_SESSION = new Set(["preview", "apply"]);

self.onmessage = async (event) => {
  const { id, kind, ...rest } = event.data;
  try {
    if (NEEDS_SESSION.has(kind) && !session) throw new Error("No image is open in the worker");
    const { reply, bitmap } = await HANDLERS[kind](rest);
    self.postMessage({ id, ok: true, bitmap, ...reply }, bitmap ? [bitmap] : []);
  } catch (error) {
    self.postMessage({ id, ok: false, error: error?.message || String(error) });
  }
};

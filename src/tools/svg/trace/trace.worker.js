// Tracing runs here so the page stays responsive: decode, shrink, quantise, trace, write SVG.
import ImageTracer from "imagetracerjs";
import { buildSvg, cornerColor } from "./build.js";
import { backgroundFor, strokeWidthFor, tracerOptions, traceSize } from "./params.js";

let cache = { key: "", image: null };

async function prepare(file, key, maxSide) {
  const cacheKey = `${key}:${maxSide}`;
  if (cache.key === cacheKey) return cache.image;
  const bitmap = await createImageBitmap(file);
  const target = traceSize(bitmap.width, bitmap.height, maxSide);
  const canvas = new OffscreenCanvas(target.w, target.h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, target.w, target.h);
  const image = { data: ctx.getImageData(0, 0, target.w, target.h), width: bitmap.width, height: bitmap.height, scaled: target.scaled };
  bitmap.close();
  cache = { key: cacheKey, image };
  return image;
}

async function run({ file, key, params, maxSide }) {
  const image = await prepare(file, key, maxSide);
  const started = performance.now();
  const trace = ImageTracer.imagedataToTracedata(image.data, tracerOptions(params));
  const built = buildSvg(trace, {
    outW: image.width,
    outH: image.height,
    mode: params.mode,
    strokeWidth: strokeWidthFor(image.data.width, image.data.height),
    removeBg: params.removeBg,
    corner: backgroundFor(params, cornerColor(image.data)),
  });
  return { ...built, width: image.width, height: image.height, tracedWidth: image.data.width, tracedHeight: image.data.height, scaled: image.scaled, ms: Math.round(performance.now() - started) };
}

self.onmessage = async (event) => {
  const { id } = event.data;
  try {
    self.postMessage({ id, ok: true, ...(await run(event.data)) });
  } catch (error) {
    self.postMessage({ id, ok: false, error: String(error?.message || error) });
  }
};

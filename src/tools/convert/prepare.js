// Getting a file ready for the worker pool. Most images go straight through. Two kinds cannot be decoded in a worker:
// SVG (rasterized here with an <img> and a canvas) and HEIC (decoded by the lazily loaded heic-to package, which runs
// libheif in its own worker). Both turn into a PNG the pool can read; the original file stays on the row for its size.
import { PrepareError } from "./errors.js";

const SVG_BASE = 2048;
const SVG_MAX = 4096;
const HEIC_EXT = /\.(heic|heif)$/i;

export const isSvg = (file) => file.type === "image/svg+xml" || /\.svg$/i.test(file.name || "");
export const isHeic = (file) => /^image\/hei[cf]/.test(file.type) || HEIC_EXT.test(file.name || "");

/** Only SVG and HEIC need main-thread work; everything else goes straight to the pool. */
export const needsPrepare = (file) => isSvg(file) || isHeic(file);

const baseName = (name) => (name || "image").replace(/\.[^./\\]+$/, "") || "image";

const px = (value) => {
  const m = /^\s*([\d.]+)\s*(px)?\s*$/i.exec(value || "");
  return m ? Number(m[1]) : 0;
};

function viewBoxSize(root) {
  const box = (root.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
  return box.length === 4 && box[2] > 0 && box[3] > 0 ? { width: box[2], height: box[3] } : null;
}

/** What a browser uses for an <svg> with no usable width, height or viewBox. */
const DEFAULT_SIZE = { width: 300, height: 150 };

/**
 * The drawing size of an SVG document in px, the way a browser sizes it: width/height when given, else the viewBox
 * (scaled to the one side that is given), else 300x150. Never null, so a bare `<svg><circle/></svg>` still converts.
 */
export function svgSize(root) {
  const width = px(root.getAttribute("width"));
  const height = px(root.getAttribute("height"));
  const box = viewBoxSize(root);
  if (width && height) return { width, height };
  if (!box) return { width: width || DEFAULT_SIZE.width, height: height || DEFAULT_SIZE.height };
  if (!width && !height) return box;
  return { width: width || (height * box.width) / box.height, height: height || (width * box.height) / box.width };
}

/** How big to draw an SVG: crisp for icons, capped for huge canvases. */
export function svgRasterSize({ width, height }) {
  const longest = Math.max(width, height);
  const target = longest <= SVG_BASE ? SVG_BASE : Math.min(longest, SVG_MAX);
  const k = target / longest;
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

function parseSvg(text) {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const root = doc.documentElement;
  if (!root || root.localName !== "svg" || doc.querySelector("parsererror")) throw new PrepareError("svg");
  const size = svgSize(root);
  root.setAttribute("width", String(size.width));
  root.setAttribute("height", String(size.height));
  if (!root.hasAttribute("viewBox")) root.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`);
  return { markup: new XMLSerializer().serializeToString(root), size };
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new PrepareError("svg"));
    img.src = url;
  });
}

function canvasBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new PrepareError("svg"))), "image/png");
  });
}

/** SVG file -> PNG File, drawn on the main thread because createImageBitmap cannot decode SVG in a worker. */
export async function rasterizeSvg(file) {
  const { markup, size } = parseSvg(await file.text());
  const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" }));
  try {
    const img = await loadImage(url);
    const { width, height } = svgRasterSize(size);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(img, 0, 0, width, height);
    const blob = await canvasBlob(canvas);
    canvas.width = 1;
    canvas.height = 1;
    return new File([blob], `${baseName(file.name)}.png`, { type: "image/png" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** HEIC/HEIF file -> PNG File. heic-to (LGPL-3.0) is its own chunk, fetched only when the first HEIC arrives. */
export async function decodeHeic(file) {
  let heicTo;
  try {
    ({ heicTo } = await import("heic-to/csp"));
  } catch {
    throw new PrepareError("heic");
  }
  try {
    const blob = await heicTo({ blob: file, type: "image/png" });
    return new File([blob], `${baseName(file.name)}.png`, { type: "image/png" });
  } catch {
    throw new PrepareError("heic");
  }
}

/** { source, keepFormat }: what the pool should decode, and what "Keep" means for it. */
export async function prepareFile(file) {
  if (isSvg(file)) return { source: await rasterizeSvg(file), keepFormat: "" };
  if (isHeic(file)) return { source: await decodeHeic(file), keepFormat: "jpeg" };
  return { source: file, keepFormat: "" };
}

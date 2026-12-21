// Object URLs and rasterising. Everything untrusted is shown through <img src="blob:...">: an image context never runs
// scripts and never loads external resources.
import { sanitizeSvg, treeToString } from "./sanitize.js";

const MAX_URLS = 24;
const urls = new Map();

/** A blob: URL for SVG text, cached. Old URLs are revoked a while after they fall out of the cache. */
export function svgUrl(text) {
  const hit = urls.get(text);
  if (hit) {
    urls.delete(text);
    urls.set(text, hit);
    return hit;
  }
  const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
  urls.set(text, url);
  while (urls.size > MAX_URLS) {
    const [oldKey, oldUrl] = urls.entries().next().value;
    urls.delete(oldKey);
    setTimeout(() => URL.revokeObjectURL(oldUrl), 30_000);
  }
  return url;
}

let current = null;

/** A blob: URL for a File, created once per file object. Only the newest file keeps its URL, the one before is revoked. */
export function fileUrl(file) {
  if (current?.file === file) return current.url;
  if (current) URL.revokeObjectURL(current.url);
  current = { file, url: URL.createObjectURL(file) };
  return current.url;
}

/** Revokes every URL this module handed out. Call it when the SVG tool goes away. */
export function releaseUrls() {
  if (current) URL.revokeObjectURL(current.url);
  current = null;
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
}

/** Size, node count and path count of SVG text without parsing it. */
export function svgStats(text) {
  const nodes = (text.match(/<[a-zA-Z]/g) || []).length;
  const paths = (text.match(/<path[\s/>]/g) || []).length;
  return { bytes: new Blob([text]).size, nodes, paths };
}

function numberOf(value) {
  const n = parseFloat(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function viewBoxOf(tree) {
  const vb = String(tree.a.viewBox || "").split(/[\s,]+/).map(Number);
  return vb.length === 4 && vb[2] > 0 && vb[3] > 0 ? { w: vb[2], h: vb[3] } : null;
}

/** Intrinsic size of an SVG tree: width/height attributes, else the viewBox, else 300x150 like a browser. */
export function treeSize(tree) {
  const w = numberOf(tree.a.width);
  const h = numberOf(tree.a.height);
  const vb = viewBoxOf(tree);
  if (w && h) return { w, h };
  if (!vb) return { w: w || 300, h: h || 150 };
  if (w) return { w, h: (w * vb.h) / vb.w };
  if (h) return { w: (h * vb.w) / vb.h, h };
  return vb;
}

const MAX_SIDE = 8192;
const MAX_PIXELS = 64_000_000;

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The SVG could not be drawn."));
    img.src = url;
  });
}

/** Renders SVG text to a PNG blob at `scale` times its intrinsic size. The SVG is sanitised first. */
export async function svgToPng(text, scale = 1) {
  const clean = sanitizeSvg(text);
  if (!clean.ok) throw new Error("The SVG could not be read.");
  const size = treeSize(clean.tree);
  let k = scale;
  const over = Math.max((size.w * k) / MAX_SIDE, (size.h * k) / MAX_SIDE, Math.sqrt((size.w * k * size.h * k) / MAX_PIXELS));
  if (over > 1) k /= over;
  const w = Math.max(1, Math.round(size.w * k));
  const h = Math.max(1, Math.round(size.h * k));
  const sized = { ...clean.tree, a: { ...clean.tree.a, width: String(w), height: String(h) } };
  if (!sized.a.viewBox) sized.a.viewBox = `0 0 ${size.w} ${size.h}`;
  const url = URL.createObjectURL(new Blob([treeToString(sized)], { type: "image/svg+xml" }));
  try {
    const img = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(img, 0, 0, w, h);
    return await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG export failed."))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function svgBlob(text) {
  return new Blob([text], { type: "image/svg+xml" });
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const ok = document.execCommand?.("copy") ?? false;
    area.remove();
    return ok;
  }
}

export function baseName(name, fallback = "image") {
  const stem = String(name || "").replace(/\.[^.]+$/, "").trim();
  return stem || fallback;
}

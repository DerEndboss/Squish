// Pixel maths on plain { data: Uint8ClampedArray, width, height } objects (an ImageData works too).
// No DOM: the same functions run in the worker, in unit tests and for the small filter thumbnails.

const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

// ---------- adjust ----------

export const ADJUST_KEYS = ["exposure", "brightness", "contrast", "saturation", "vibrance", "warmth"];
export const DEFAULT_ADJUST = { exposure: 0, brightness: 0, contrast: 0, saturation: 0, vibrance: 0, warmth: 0 };

export function isNeutralAdjust(p) {
  return ADJUST_KEYS.every((k) => !p[k]);
}

/** Three 256-entry tables (R, G, B) that fold exposure, brightness, contrast and warmth into one lookup. */
export function adjustLuts(p) {
  const gain = 2 ** (((p.exposure || 0) / 100) * 2);
  const bright = ((p.brightness || 0) / 100) * 0.3;
  const c = (p.contrast || 0) / 100;
  const factor = 1 + c * (c > 0 ? 1 : 0.9);
  const warm = (p.warmth || 0) / 100;
  const chan = [1 + 0.16 * warm, 1 + 0.02 * warm, 1 - 0.16 * warm];
  return chan.map((cg) => {
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v += 1) {
      let x = ((v / 255) ** 2.2 * gain) ** (1 / 2.2);
      x = (Math.min(1, x) + bright - 0.5) * factor + 0.5;
      lut[v] = Math.round(Math.min(1, Math.max(0, x * cg)) * 255);
    }
    return lut;
  });
}

/** Exposure, brightness, contrast, warmth, saturation and vibrance, all in -100..100 (0 = unchanged). In place. */
export function applyAdjust(img, p) {
  if (isNeutralAdjust(p)) return img;
  const [lr, lg, lb] = adjustLuts(p);
  const sat = (p.saturation || 0) / 100;
  const vib = (p.vibrance || 0) / 100;
  const colour = sat !== 0 || vib !== 0;
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let r = lr[d[i]];
    let g = lg[d[i + 1]];
    let b = lb[d[i + 2]];
    if (colour) {
      const hi = Math.max(r, g, b);
      const lo = Math.min(r, g, b);
      const f = 1 + sat + (hi ? vib * (1 - (hi - lo) / hi) : 0);
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = l + (r - l) * f;
      g = l + (g - l) * f;
      b = l + (b - l) * f;
    }
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }
  return img;
}

// ---------- filters ----------

const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const grey = (o, v) => {
  o[0] = v;
  o[1] = v;
  o[2] = v;
};

const FILTER_FNS = {
  mono: (r, g, b, o) => grey(o, luma(r, g, b)),
  noir: (r, g, b, o) => grey(o, clamp255(((luma(r, g, b) / 255 - 0.5) * 1.5 + 0.45) * 255)),
  warm: (r, g, b, o) => {
    o[0] = r * 1.08 + 8;
    o[1] = g * 1.02 + 2;
    o[2] = b * 0.86;
  },
  cool: (r, g, b, o) => {
    o[0] = r * 0.9;
    o[1] = g + 2;
    o[2] = b * 1.1 + 10;
  },
  fade: (r, g, b, o) => {
    const l = luma(r, g, b);
    o[0] = (l + (r - l) * 0.75) * 0.86 + 32;
    o[1] = (l + (g - l) * 0.75) * 0.86 + 32;
    o[2] = (l + (b - l) * 0.75) * 0.86 + 36;
  },
  vivid: (r, g, b, o) => {
    const l = luma(r, g, b);
    o[0] = (l + (r - l) * 1.4 - 128) * 1.1 + 128;
    o[1] = (l + (g - l) * 1.4 - 128) * 1.1 + 128;
    o[2] = (l + (b - l) * 1.4 - 128) * 1.1 + 128;
  },
  sepia: (r, g, b, o) => {
    o[0] = r * 0.393 + g * 0.769 + b * 0.189;
    o[1] = r * 0.349 + g * 0.686 + b * 0.168;
    o[2] = r * 0.272 + g * 0.534 + b * 0.131;
  },
  matte: (r, g, b, o) => {
    o[0] = r * 0.86 + 26;
    o[1] = g * 0.86 + 28;
    o[2] = b * 0.86 + 34;
  },
  posterize: (r, g, b, o) => {
    o[0] = Math.round(r / 63.75) * 63.75;
    o[1] = Math.round(g / 63.75) * 63.75;
    o[2] = Math.round(b / 63.75) * 63.75;
  },
  invert: (r, g, b, o) => {
    o[0] = 255 - r;
    o[1] = 255 - g;
    o[2] = 255 - b;
  },
};

export const FILTER_IDS = Object.keys(FILTER_FNS);

/** One-click look at `amount` 0..1 (a straight blend between the original and the full effect). In place. */
export function applyFilter(img, id, amount = 1) {
  const fn = FILTER_FNS[id];
  const a = Math.min(1, Math.max(0, amount));
  if (!fn || a === 0) return img;
  const d = img.data;
  const o = new Float32Array(3);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    fn(r, g, b, o);
    d[i] = r + (o[0] - r) * a;
    d[i + 1] = g + (o[1] - g) * a;
    d[i + 2] = b + (o[2] - b) * a;
  }
  return img;
}

// ---------- blur and sharpen ----------

/** Box sizes (odd) whose three passes approximate a gaussian of the given sigma. */
export function boxSizes(sigma, n = 3) {
  const ideal = Math.sqrt((12 * sigma * sigma) / n + 1);
  let lower = Math.floor(ideal);
  if (lower % 2 === 0) lower -= 1;
  lower = Math.max(1, lower);
  const upper = lower + 2;
  const m = Math.round((12 * sigma * sigma - n * lower * lower - 4 * n * lower - 3 * n) / (-4 * lower - 4));
  return Array.from({ length: n }, (_, i) => (i < m ? lower : upper));
}

function boxPass(src, dst, w, h, radius, horizontal) {
  const lines = horizontal ? h : w;
  const len = horizontal ? w : h;
  const lineStride = horizontal ? w * 4 : 4;
  const step = horizontal ? 4 : w * 4;
  const size = radius * 2 + 1;
  for (let line = 0; line < lines; line += 1) {
    for (let c = 0; c < 4; c += 1) {
      const base = line * lineStride + c;
      let sum = 0;
      for (let k = -radius; k <= radius; k += 1) sum += src[base + Math.min(len - 1, Math.max(0, k)) * step];
      dst[base] = Math.round(sum / size);
      for (let i = 1; i < len; i += 1) {
        sum += src[base + Math.min(len - 1, i + radius) * step] - src[base + Math.max(0, i - radius - 1) * step];
        dst[base + i * step] = Math.round(sum / size);
      }
    }
  }
}

function hasTranslucency(d) {
  for (let i = 3; i < d.length; i += 4) if (d[i] !== 255) return true;
  return false;
}

function premultiply(d, inverse) {
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a === 255) continue;
    if (!inverse) {
      const k = a / 255;
      d[i] = d[i] * k;
      d[i + 1] = d[i + 1] * k;
      d[i + 2] = d[i + 2] * k;
    } else if (a > 0) {
      const k = 255 / a;
      d[i] = d[i] * k;
      d[i + 1] = d[i + 1] * k;
      d[i + 2] = d[i + 2] * k;
    }
  }
}

/** Gaussian-like blur (three box passes per axis), edge pixels repeat. Returns the same object, blurred. */
export function blurImage(img, sigma) {
  if (!(sigma >= 0.35)) return img;
  const { width: w, height: h } = img;
  const translucent = hasTranslucency(img.data);
  if (translucent) premultiply(img.data, false);
  const a = img.data;
  const b = new Uint8ClampedArray(a.length);
  for (const size of boxSizes(sigma)) {
    const radius = (size - 1) / 2;
    boxPass(a, b, w, h, radius, true);
    boxPass(b, a, w, h, radius, false);
  }
  if (translucent) premultiply(a, true);
  return img;
}

/** Unsharp mask: adds `amount` (0..3) times the difference between the image and its blur. In place. */
export function sharpenImage(img, sigma, amount) {
  if (!(amount > 0)) return img;
  const blurred = { data: new Uint8ClampedArray(img.data), width: img.width, height: img.height };
  blurImage(blurred, sigma);
  const d = img.data;
  const s = blurred.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] += (d[i] - s[i]) * amount;
    d[i + 1] += (d[i + 1] - s[i + 1]) * amount;
    d[i + 2] += (d[i + 2] - s[i + 2]) * amount;
  }
  return img;
}

/** Blur radius for the 0..100 slider, as a share of the long side so previews match the full image. */
export function blurSigmaFor(amount, w, h) {
  return (Math.max(0, amount) / 100) * Math.max(w, h) * 0.012;
}

export function sharpenSigmaFor(w, h) {
  return Math.min(4, Math.max(0.6, Math.max(w, h) * 0.0007));
}

// ---------- regions ----------

export function clipRect(r, w, h) {
  const x0 = Math.max(0, Math.round(r.x));
  const y0 = Math.max(0, Math.round(r.y));
  const x1 = Math.min(w, Math.round(r.x + r.w));
  const y1 = Math.min(h, Math.round(r.y + r.h));
  return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}

function copyOut(img, r) {
  const out = new Uint8ClampedArray(r.w * r.h * 4);
  for (let y = 0; y < r.h; y += 1) {
    const from = ((r.y + y) * img.width + r.x) * 4;
    out.set(img.data.subarray(from, from + r.w * 4), y * r.w * 4);
  }
  return { data: out, width: r.w, height: r.h };
}

function copyBack(img, part, r) {
  for (let y = 0; y < r.h; y += 1) {
    img.data.set(part.data.subarray(y * r.w * 4, (y + 1) * r.w * 4), ((r.y + y) * img.width + r.x) * 4);
  }
}

/** Mosaic block size and blur sigma for a region and a 0..100 strength: relative to the region so zoom does not matter. */
export function regionBlock(r, strength) {
  return Math.max(2, Math.round(Math.min(r.w, r.h) * (0.03 + 0.17 * (strength / 100))));
}

export function regionSigma(r, strength) {
  return Math.max(1, Math.min(r.w, r.h) * (0.02 + 0.1 * (strength / 100)));
}

export function pixelateRegion(img, rect, block) {
  const r = clipRect(rect, img.width, img.height);
  const d = img.data;
  for (let by = 0; by < r.h; by += block) {
    for (let bx = 0; bx < r.w; bx += block) {
      const bw = Math.min(block, r.w - bx);
      const bh = Math.min(block, r.h - by);
      const sum = [0, 0, 0, 0];
      for (let y = 0; y < bh; y += 1) {
        for (let x = 0; x < bw; x += 1) {
          const i = ((r.y + by + y) * img.width + r.x + bx + x) * 4;
          sum[0] += d[i];
          sum[1] += d[i + 1];
          sum[2] += d[i + 2];
          sum[3] += d[i + 3];
        }
      }
      const n = bw * bh;
      for (let y = 0; y < bh; y += 1) {
        for (let x = 0; x < bw; x += 1) {
          const i = ((r.y + by + y) * img.width + r.x + bx + x) * 4;
          d[i] = sum[0] / n;
          d[i + 1] = sum[1] / n;
          d[i + 2] = sum[2] / n;
          d[i + 3] = sum[3] / n;
        }
      }
    }
  }
  return img;
}

export function blurRegion(img, rect, sigma) {
  const r = clipRect(rect, img.width, img.height);
  if (!r.w || !r.h) return img;
  const part = copyOut(img, r);
  blurImage(part, sigma);
  copyBack(img, part, r);
  return img;
}

export function fillRegion(img, rect, rgba) {
  const r = clipRect(rect, img.width, img.height);
  for (let y = 0; y < r.h; y += 1) {
    for (let x = 0; x < r.w; x += 1) {
      const i = ((r.y + y) * img.width + r.x + x) * 4;
      img.data[i] = rgba[0];
      img.data[i + 1] = rgba[1];
      img.data[i + 2] = rgba[2];
      img.data[i + 3] = rgba[3] ?? 255;
    }
  }
  return img;
}

// ---------- steps ----------
// A step describes one operation in full-resolution document units. A preview runs the same steps on a smaller copy:
// scaleStep turns the document units into units of that copy (k = copy width / document width).

export function scaleStep(step, k) {
  if (k === 1) return step;
  const out = { ...step };
  if (step.sigma != null) out.sigma = step.sigma * k;
  if (step.rect) out.rect = { x: step.rect.x * k, y: step.rect.y * k, w: step.rect.w * k, h: step.rect.h * k };
  return out;
}

function hexToRgba(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  const n = m ? parseInt(m[1], 16) : 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

function runRegion(img, s) {
  const r = clipRect(s.rect, img.width, img.height);
  if (s.mode === "pixelate") return pixelateRegion(img, r, regionBlock(r, s.strength));
  if (s.mode === "blur") return blurRegion(img, r, regionSigma(r, s.strength));
  return fillRegion(img, r, hexToRgba(s.color));
}

const RUNNERS = {
  adjust: (img, s) => applyAdjust(img, s.params),
  filter: (img, s) => applyFilter(img, s.id, s.amount),
  blur: (img, s) => blurImage(img, s.sigma),
  sharpen: (img, s) => sharpenImage(img, s.sigma, s.amount),
  region: runRegion,
};

export function runSteps(img, steps, k = 1) {
  for (const step of steps) RUNNERS[step.op]?.(img, scaleStep(step, k));
  return img;
}

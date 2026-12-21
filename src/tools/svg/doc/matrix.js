// 2D affine matrices as [a, b, c, d, e, f] (the SVG matrix() order). Pure maths, no DOM.
export const IDENTITY = [1, 0, 0, 1, 0, 0];

const RAD = Math.PI / 180;

/** m1 * m2: apply m2 first, then m1. */
export function mul(m1, m2) {
  const [a1, b1, c1, d1, e1, f1] = m1;
  const [a2, b2, c2, d2, e2, f2] = m2;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}

export function translate(tx, ty) {
  return [1, 0, 0, 1, tx, ty];
}

export function scale(sx, sy = sx) {
  return [sx, 0, 0, sy, 0, 0];
}

/** Rotation by `deg` degrees (clockwise on screen, y down) about (cx, cy). */
export function rotate(deg, cx = 0, cy = 0) {
  const cos = Math.cos(deg * RAD);
  const sin = Math.sin(deg * RAD);
  return [cos, sin, -sin, cos, cx - cos * cx + sin * cy, cy - sin * cx - cos * cy];
}

/** Scale by (sx, sy) about the point (cx, cy). */
export function scaleAbout(sx, sy, cx, cy) {
  return [sx, 0, 0, sy, cx - sx * cx, cy - sy * cy];
}

export function skewX(deg) {
  return [1, 0, Math.tan(deg * RAD), 1, 0, 0];
}

export function skewY(deg) {
  return [1, Math.tan(deg * RAD), 0, 1, 0, 0];
}

export function apply(m, x, y) {
  return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] };
}

export function det(m) {
  return m[0] * m[3] - m[1] * m[2];
}

export function invert(m) {
  const d = det(m);
  if (!d) return null;
  const [a, b, c, dd, e, f] = m;
  return [dd / d, -b / d, -c / d, a / d, (c * f - dd * e) / d, (b * e - a * f) / d];
}

export function isIdentity(m, eps = 1e-9) {
  return IDENTITY.every((v, i) => Math.abs(m[i] - v) < eps);
}

/**
 * Splits m into translation, rotation (degrees), axis scales and a skew measure, so that
 * m = translate(tx, ty) * rotate(rot) * scale(sx, sy) when `skew` is ~0. sy is negative for mirrored matrices.
 */
export function decompose(m) {
  const [a, b, c, d, e, f] = m;
  const sx = Math.hypot(a, b);
  const rot = sx ? Math.atan2(b, a) / RAD : 0;
  const cos = sx ? a / sx : 1;
  const sin = sx ? b / sx : 0;
  // the second column expressed in the rotated frame
  const vx = cos * c + sin * d;
  const vy = -sin * c + cos * d;
  // a mirror reads best as a flipped x scale with a small angle, not as a 180 degree turn
  if (a * d - b * c < 0 && Math.abs(rot) > 90) {
    return { tx: e, ty: f, rot: rot > 0 ? rot - 180 : rot + 180, sx: -sx, sy: -vy, skew: -vx };
  }
  return { tx: e, ty: f, rot, sx, sy: vy, skew: vx };
}

/** Matrix of the SVG transform attribute value ("translate(1 2) rotate(30)"), or null when it is malformed. */
export function parseTransform(text) {
  if (!text) return IDENTITY;
  const re = /([a-zA-Z]+)\s*\(([^)]*)\)/g;
  let result = IDENTITY;
  let seen = 0;
  for (const m of text.matchAll(re)) {
    const args = (m[2].match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(Number);
    const one = fromCall(m[1], args);
    if (!one) return null;
    result = mul(result, one);
    seen += 1;
  }
  return seen ? result : null;
}

const CALLS = {
  matrix: (a) => (a.length === 6 ? a : null),
  translate: (a) => (a.length >= 1 ? translate(a[0], a[1] ?? 0) : null),
  scale: (a) => (a.length >= 1 ? scale(a[0], a[1] ?? a[0]) : null),
  rotate: (a) => (a.length === 1 || a.length === 3 ? rotate(a[0], a[1] ?? 0, a[2] ?? 0) : null),
  skewX: (a) => (a.length === 1 ? skewX(a[0]) : null),
  skewY: (a) => (a.length === 1 ? skewY(a[0]) : null),
};

function fromCall(name, args) {
  const fn = Object.hasOwn(CALLS, name) ? CALLS[name] : null;
  return fn ? fn(args) : null;
}

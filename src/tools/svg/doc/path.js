// Path maths. A path is a list of subpaths; a subpath is { nodes, closed }. A node is
// { x, y, ix, iy, ox, oy }: the anchor plus optional absolute "in" and "out" bezier handles (null = none).
// A segment between two nodes is straight when neither the first node's out handle nor the second node's in handle exists.
import { apply } from "./matrix.js";

export function node(x, y, handles = {}) {
  return { x, y, ix: handles.ix ?? null, iy: handles.iy ?? null, ox: handles.ox ?? null, oy: handles.oy ?? null };
}

export function hasIn(n) {
  return n.ix !== null && n.iy !== null;
}

export function hasOut(n) {
  return n.ox !== null && n.oy !== null;
}

/** The four control points of the segment from node a to node b (a straight segment returns degenerate handles). */
export function segment(a, b) {
  return [
    { x: a.x, y: a.y },
    hasOut(a) ? { x: a.ox, y: a.oy } : { x: a.x, y: a.y },
    hasIn(b) ? { x: b.ix, y: b.iy } : { x: b.x, y: b.y },
    { x: b.x, y: b.y },
  ];
}

export function isStraight(a, b) {
  return !hasOut(a) && !hasIn(b);
}

export function segmentsOf(sub) {
  const out = [];
  const n = sub.nodes.length;
  for (let i = 0; i + 1 < n; i++) out.push([sub.nodes[i], sub.nodes[i + 1]]);
  if (sub.closed && n > 1) out.push([sub.nodes[n - 1], sub.nodes[0]]);
  return out;
}

/** Moves every point of the path through the matrix. */
export function transformSubs(subs, m) {
  const map = (x, y) => apply(m, x, y);
  return subs.map((sub) => ({
    closed: sub.closed,
    nodes: sub.nodes.map((n) => {
      const p = map(n.x, n.y);
      const i = hasIn(n) ? map(n.ix, n.iy) : null;
      const o = hasOut(n) ? map(n.ox, n.oy) : null;
      return { x: p.x, y: p.y, ix: i ? i.x : null, iy: i ? i.y : null, ox: o ? o.x : null, oy: o ? o.y : null };
    }),
  }));
}

function cubicExtrema(p0, p1, p2, p3) {
  // roots of the derivative, per axis: a t^2 + b t + c = 0
  const ts = [];
  for (const k of ["x", "y"]) {
    const a = -p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k];
    const b = 2 * (p0[k] - 2 * p1[k] + p2[k]);
    const c = p1[k] - p0[k];
    if (Math.abs(a) < 1e-12) {
      if (Math.abs(b) > 1e-12) ts.push(-c / b);
    } else {
      const disc = b * b - 4 * a * c;
      if (disc >= 0) {
        const s = Math.sqrt(disc);
        ts.push((-b + s) / (2 * a), (-b - s) / (2 * a));
      }
    }
  }
  return ts.filter((t) => t > 0 && t < 1);
}

export function cubicAt(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const f = (k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k];
  return { x: f("x"), y: f("y") };
}

/** Tight bounds of the path: { x, y, w, h } or null for an empty path. */
export function boundsOfSubs(subs) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const add = (p) => {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  };
  for (const sub of subs) {
    for (const n of sub.nodes) add(n);
    for (const [a, b] of segmentsOf(sub)) {
      if (isStraight(a, b)) continue;
      const [p0, p1, p2, p3] = segment(a, b);
      for (const t of cubicExtrema(p0, p1, p2, p3)) add(cubicAt(p0, p1, p2, p3, t));
    }
  }
  return Number.isFinite(minX) ? { x: minX, y: minY, w: maxX - minX, h: maxY - minY } : null;
}

// ---------- serialising ----------

export function fmt(n, precision = 3) {
  if (!Number.isFinite(n)) return "0";
  const s = n.toFixed(precision);
  const t = s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
  return t === "-0" ? "0" : t;
}

export function subsToD(subs, precision = 3) {
  const f = (n) => fmt(n, precision);
  const parts = [];
  for (const sub of subs) {
    if (!sub.nodes.length) continue;
    const first = sub.nodes[0];
    parts.push(`M${f(first.x)} ${f(first.y)}`);
    const segs = segmentsOf(sub);
    segs.forEach(([a, b], i) => {
      const closing = sub.closed && i === segs.length - 1;
      if (!(closing && isStraight(a, b))) parts.push(segmentToD(a, b, f));
    });
    if (sub.closed) parts.push("Z");
  }
  return parts.join("");
}

function segmentToD(a, b, f) {
  if (isStraight(a, b)) return `L${f(b.x)} ${f(b.y)}`;
  const [, c1, c2, end] = segment(a, b);
  return `C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(end.x)} ${f(end.y)}`;
}

// ---------- parsing ----------

const ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

function tokenize(d) {
  const tokens = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)|([,\s]+)|(.)/g;
  for (const m of d.matchAll(re)) {
    if (m[1]) tokens.push(m[1]);
    else if (m[2] !== undefined) tokens.push(Number(m[2]));
    else if (m[4]) return null;
  }
  return tokens;
}

/** Arc flags may be glued to the next number ("a1 1 0 00.5.5"); re-split them. */
function readArcArgs(tokens, i) {
  const args = [];
  let at = i;
  for (let k = 0; k < 7; k++) {
    if (typeof tokens[at] !== "number") return null;
    if (k === 3 || k === 4) {
      const raw = tokens[at];
      if (raw !== 0 && raw !== 1) return null;
    }
    args.push(tokens[at]);
    at += 1;
  }
  return { args, next: at };
}

const angleBetween = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);

/** SVG endpoint arc to centre parametrisation (spec F.6.5): centre, corrected radii, start angle and sweep angle. */
function arcCentre(x1, y1, rx, ry, phi, large, sweep, x2, y2) {
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cosP * dx + sinP * dy;
  const y1p = -sinP * dx + cosP * dy;
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  const fix = lam > 1 ? Math.sqrt(lam) : 1;
  rx *= fix;
  ry *= fix;
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const coef = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;
  const u = [(x1p - cxp) / rx, (y1p - cyp) / ry];
  const v = [(-x1p - cxp) / rx, (-y1p - cyp) / ry];
  let delta = angleBetween(...u, ...v);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  if (sweep && delta < 0) delta += 2 * Math.PI;
  return {
    cx: cosP * cxp - sinP * cyp + (x1 + x2) / 2,
    cy: sinP * cxp + cosP * cyp + (y1 + y2) / 2,
    rx,
    ry,
    cosP,
    sinP,
    theta1: angleBetween(1, 0, ...u),
    delta,
  };
}

function arcToCubics(x1, y1, rx, ry, phiDeg, large, sweep, x2, y2) {
  if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) return null;
  const arc = arcCentre(x1, y1, Math.abs(rx), Math.abs(ry), (phiDeg * Math.PI) / 180, large, sweep, x2, y2);
  const { cx, cy, cosP, sinP } = arc;
  const count = Math.max(1, Math.ceil(Math.abs(arc.delta) / (Math.PI / 2) - 1e-9));
  const step = arc.delta / count;
  const k = (4 / 3) * Math.tan(step / 4);
  const pt = (t) => ({ x: cx + arc.rx * Math.cos(t) * cosP - arc.ry * Math.sin(t) * sinP, y: cy + arc.rx * Math.cos(t) * sinP + arc.ry * Math.sin(t) * cosP });
  const dv = (t) => ({ x: -arc.rx * Math.sin(t) * cosP - arc.ry * Math.cos(t) * sinP, y: -arc.rx * Math.sin(t) * sinP + arc.ry * Math.cos(t) * cosP });
  const out = [];
  for (let i = 0; i < count; i++) {
    const t1 = arc.theta1 + i * step;
    const t2 = t1 + step;
    const p1 = pt(t1);
    const p2 = pt(t2);
    const d1 = dv(t1);
    const d2 = dv(t2);
    out.push({
      c1: { x: p1.x + k * d1.x, y: p1.y + k * d1.y },
      c2: { x: p2.x - k * d2.x, y: p2.y - k * d2.y },
      to: i === count - 1 ? { x: x2, y: y2 } : p2,
    });
  }
  return out;
}

/** A parse cursor that builds subpaths while the commands are read. */
class Builder {
  constructor() {
    this.subs = [];
    this.cur = null;
    this.x = 0;
    this.y = 0;
    this.startX = 0;
    this.startY = 0;
    this.lastCtrl = null;
    this.lastCmd = "";
  }

  moveTo(x, y) {
    this.cur = { nodes: [node(x, y)], closed: false };
    this.subs.push(this.cur);
    this.x = this.startX = x;
    this.y = this.startY = y;
  }

  ensure() {
    if (!this.cur) this.moveTo(this.x, this.y);
  }

  lineTo(x, y) {
    this.ensure();
    this.cur.nodes.push(node(x, y));
    this.x = x;
    this.y = y;
  }

  curveTo(c1, c2, to) {
    this.ensure();
    const prev = this.cur.nodes.at(-1);
    prev.ox = c1.x;
    prev.oy = c1.y;
    this.cur.nodes.push(node(to.x, to.y, { ix: c2.x, iy: c2.y }));
    this.x = to.x;
    this.y = to.y;
    this.lastCtrl = c2;
  }

  close() {
    if (!this.cur) return;
    const nodes = this.cur.nodes;
    const first = nodes[0];
    const last = nodes.at(-1);
    this.cur.closed = true;
    if (nodes.length > 1 && Math.abs(last.x - first.x) < 1e-9 && Math.abs(last.y - first.y) < 1e-9) {
      if (hasIn(last)) {
        first.ix = last.ix;
        first.iy = last.iy;
      }
      nodes.pop();
    }
    this.x = this.startX;
    this.y = this.startY;
    this.cur = null;
  }
}

function reflect(b, quad) {
  const prev = quad ? b.lastQuad : b.lastCtrl;
  return prev && (quad ? /[QqTt]/ : /[CcSs]/).test(b.lastCmd) ? { x: 2 * b.x - prev.x, y: 2 * b.y - prev.y } : { x: b.x, y: b.y };
}

function quadToCubic(b, q, to) {
  const c1 = { x: b.x + (2 / 3) * (q.x - b.x), y: b.y + (2 / 3) * (q.y - b.y) };
  const c2 = { x: to.x + (2 / 3) * (q.x - to.x), y: to.y + (2 / 3) * (q.y - to.y) };
  return [c1, c2];
}

const RUNNERS = {
  M: (b, a, rel) => {
    b.moveTo(a[0] + (rel ? b.x : 0), a[1] + (rel ? b.y : 0));
  },
  L: (b, a, rel) => b.lineTo(a[0] + (rel ? b.x : 0), a[1] + (rel ? b.y : 0)),
  H: (b, a, rel) => b.lineTo(a[0] + (rel ? b.x : 0), b.y),
  V: (b, a, rel) => b.lineTo(b.x, a[0] + (rel ? b.y : 0)),
  C: (b, a, rel) => {
    const o = rel ? { x: b.x, y: b.y } : { x: 0, y: 0 };
    b.curveTo({ x: a[0] + o.x, y: a[1] + o.y }, { x: a[2] + o.x, y: a[3] + o.y }, { x: a[4] + o.x, y: a[5] + o.y });
  },
  S: (b, a, rel) => {
    const o = rel ? { x: b.x, y: b.y } : { x: 0, y: 0 };
    b.curveTo(reflect(b, false), { x: a[0] + o.x, y: a[1] + o.y }, { x: a[2] + o.x, y: a[3] + o.y });
  },
  Q: (b, a, rel) => {
    const o = rel ? { x: b.x, y: b.y } : { x: 0, y: 0 };
    const q = { x: a[0] + o.x, y: a[1] + o.y };
    const to = { x: a[2] + o.x, y: a[3] + o.y };
    const [c1, c2] = quadToCubic(b, q, to);
    b.curveTo(c1, c2, to);
    b.lastQuad = q;
  },
  T: (b, a, rel) => {
    const o = rel ? { x: b.x, y: b.y } : { x: 0, y: 0 };
    const q = reflect(b, true);
    const to = { x: a[0] + o.x, y: a[1] + o.y };
    const [c1, c2] = quadToCubic(b, q, to);
    b.curveTo(c1, c2, to);
    b.lastQuad = q;
  },
  A: (b, a, rel) => {
    const to = { x: a[5] + (rel ? b.x : 0), y: a[6] + (rel ? b.y : 0) };
    const pieces = arcToCubics(b.x, b.y, a[0], a[1], a[2], a[3] === 1, a[4] === 1, to.x, to.y);
    if (!pieces) return b.lineTo(to.x, to.y);
    for (const p of pieces) b.curveTo(p.c1, p.c2, p.to);
    return undefined;
  },
};

function nextCommand(tokens, i, cmd) {
  if (typeof tokens[i] === "string") return { cmd: tokens[i], i: i + 1 };
  return !cmd || /[Zz]/.test(cmd) ? null : { cmd, i };
}

/** Parses path data into subpaths. Arcs and quadratic curves become cubics. Returns null when the data is malformed. */
export function parseD(d) {
  const tokens = tokenize(d || "");
  if (!tokens || !tokens.length) return null;
  const b = new Builder();
  let i = 0;
  let cmd = "";
  while (i < tokens.length) {
    const step = nextCommand(tokens, i, cmd);
    if (!step) return null;
    cmd = step.cmd;
    i = step.i;
    const upper = cmd.toUpperCase();
    if (upper === "Z") {
      b.close();
      b.lastCmd = cmd;
      continue;
    }
    const read = readArgs(tokens, i, upper);
    if (!read) return null;
    i = read.next;
    RUNNERS[upper](b, read.args, cmd !== upper);
    b.lastCmd = cmd;
    // after a moveto, further coordinate pairs are implicit linetos
    if (upper === "M") cmd = cmd === "M" ? "L" : "l";
  }
  return b.subs.filter((s) => s.nodes.length);
}

function readArgs(tokens, i, upper) {
  if (upper === "A") return readArcArgs(tokens, i);
  const count = ARGS[upper];
  const args = tokens.slice(i, i + count);
  if (args.length < count || args.some((t) => typeof t !== "number")) return null;
  return { args, next: i + count };
}

// ---------- shape generators and smoothing ----------

/** A regular polygon or star inside the box (x, y, w, h). `inner` (0..1) turns it into a star. */
export function polygonSubs(x, y, w, h, sides, inner = null) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const count = inner === null ? sides : sides * 2;
  const nodes = [];
  for (let i = 0; i < count; i++) {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / count;
    const k = inner !== null && i % 2 === 1 ? inner : 1;
    nodes.push(node(cx + Math.cos(ang) * rx * k, cy + Math.sin(ang) * ry * k));
  }
  return [{ nodes, closed: true }];
}

/** Ramer-Douglas-Peucker simplification of a point list. */
export function simplify(points, tolerance) {
  if (points.length < 3) return points.slice();
  const keep = new Array(points.length).fill(false);
  keep[0] = keep[points.length - 1] = true;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    let worst = 0;
    let at = -1;
    for (let i = s + 1; i < e; i++) {
      const d = distToSegment(points[i], points[s], points[e]);
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > tolerance && at >= 0) {
      keep[at] = true;
      stack.push([s, at], [at, e]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

function distToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Freehand points to smooth bezier nodes (Catmull-Rom tangents on the simplified points). */
export function smoothStroke(points, tolerance = 1.5, closed = false) {
  const pts = simplify(points, tolerance);
  const n = pts.length;
  if (n === 0) return [];
  if (n < 3) return pts.map((p) => node(p.x, p.y));
  return pts.map((p, i) => smoothNode(pts, i, closed));
}

function smoothNode(pts, i, closed) {
  const n = pts.length;
  const p = pts[i];
  const prev = pts[i - 1] || (closed ? pts[n - 1] : p);
  const next = pts[i + 1] || (closed ? pts[0] : p);
  const tx = (next.x - prev.x) / 6;
  const ty = (next.y - prev.y) / 6;
  const hasPrev = closed || i > 0;
  const hasNext = closed || i < n - 1;
  const back = hasPrev ? { ix: p.x - tx, iy: p.y - ty } : {};
  const fwd = hasNext ? { ox: p.x + tx, oy: p.y + ty } : {};
  return node(p.x, p.y, { ...back, ...fwd });
}

// ---------- editing helpers ----------

const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** Closest point of the path to p: { sub, seg, t, point, dist } or null. Samples every segment. */
export function nearestOnSubs(subs, p, samples = 24) {
  let best = null;
  subs.forEach((sub, si) => {
    segmentsOf(sub).forEach(([a, b], seg) => {
      const [p0, p1, p2, p3] = segment(a, b);
      for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const point = cubicAt(p0, p1, p2, p3, t);
        const d = dist2(point, p);
        if (!best || d < best.d2) best = { sub: si, seg, t, point, d2: d };
      }
    });
  });
  return best ? { ...best, dist: Math.sqrt(best.d2) } : null;
}

function lerp(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Inserts a node into segment `seg` of the subpath at parameter t, keeping the curve's shape (de Casteljau). */
export function splitSegment(subs, si, seg, t) {
  const sub = subs[si];
  const a = sub.nodes[seg];
  const bIndex = (seg + 1) % sub.nodes.length;
  const b = sub.nodes[bIndex];
  const [p0, p1, p2, p3] = segment(a, b);
  const straight = isStraight(a, b);
  const q0 = lerp(p0, p1, t);
  const q1 = lerp(p1, p2, t);
  const q2 = lerp(p2, p3, t);
  const r0 = lerp(q0, q1, t);
  const r1 = lerp(q1, q2, t);
  const m = lerp(r0, r1, t);
  const fresh = straight ? node(m.x, m.y) : node(m.x, m.y, { ix: r0.x, iy: r0.y, ox: r1.x, oy: r1.y });
  const nextA = straight ? a : { ...a, ox: q0.x, oy: q0.y };
  const nextB = straight ? b : { ...b, ix: q2.x, iy: q2.y };
  const nodes = sub.nodes.map((n, i) => (i === seg ? nextA : i === bIndex ? nextB : n));
  nodes.splice(seg + 1, 0, fresh);
  return subs.map((s, i) => (i === si ? { ...s, nodes } : s));
}

function smoothed(n, prev, next) {
  const a = prev || n;
  const b = next || n;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const toPrev = prev ? Math.hypot(n.x - prev.x, n.y - prev.y) : Infinity;
  const toNext = next ? Math.hypot(next.x - n.x, next.y - n.y) : Infinity;
  const reach = Math.min(toPrev, toNext) / 3;
  const k = (Number.isFinite(reach) ? reach : len / 3) / len;
  return { ...n, ix: n.x - dx * k, iy: n.y - dy * k, ox: n.x + dx * k, oy: n.y + dy * k };
}

/** Smooth nodes get handles along the line between their neighbours; corner nodes lose their handles. */
export function toggleSmooth(subs, si, ni) {
  const sub = subs[si];
  const n = sub.nodes[ni];
  const count = sub.nodes.length;
  const prev = sub.nodes[ni - 1] || (sub.closed ? sub.nodes[count - 1] : null);
  const next = sub.nodes[ni + 1] || (sub.closed ? sub.nodes[0] : null);
  const changed = hasIn(n) || hasOut(n) ? { ...n, ix: null, iy: null, ox: null, oy: null } : smoothed(n, prev, next);
  return subs.map((s, i) => (i === si ? { ...s, nodes: s.nodes.map((m, j) => (j === ni ? changed : m)) } : s));
}

/** Removes a node (an open or closed path keeps at least two nodes). */
export function removeNode(subs, si, ni) {
  const sub = subs[si];
  if (sub.nodes.length <= 2) return subs.filter((_, i) => i !== si);
  return subs.map((s, i) => (i === si ? { ...s, nodes: s.nodes.filter((_, j) => j !== ni) } : s));
}

/** Moves one anchor (with its handles) by (dx, dy). */
export function moveAnchor(subs, si, ni, dx, dy) {
  return mapNode(subs, si, ni, (n) => ({
    ...n,
    x: n.x + dx,
    y: n.y + dy,
    ix: hasIn(n) ? n.ix + dx : null,
    iy: hasIn(n) ? n.iy + dy : null,
    ox: hasOut(n) ? n.ox + dx : null,
    oy: hasOut(n) ? n.oy + dy : null,
  }));
}

/** Moves a handle ("in" or "out") to p. A smooth node mirrors the opposite handle unless `free`. */
export function moveHandle(subs, si, ni, which, p, free = false) {
  return mapNode(subs, si, ni, (n) => {
    const smooth = !free && hasIn(n) && hasOut(n) && isCollinear(n);
    const next = { ...n };
    if (which === "in") {
      next.ix = p.x;
      next.iy = p.y;
    } else {
      next.ox = p.x;
      next.oy = p.y;
    }
    if (smooth) {
      const other = which === "in" ? "o" : "i";
      const len = Math.hypot(n[`${other}x`] - n.x, n[`${other}y`] - n.y);
      const dx = n.x - p.x;
      const dy = n.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      next[`${other}x`] = n.x + (dx / d) * len;
      next[`${other}y`] = n.y + (dy / d) * len;
    }
    return next;
  });
}

function isCollinear(n) {
  const ax = n.ix - n.x;
  const ay = n.iy - n.y;
  const bx = n.ox - n.x;
  const by = n.oy - n.y;
  const cross = ax * by - ay * bx;
  const dot = ax * bx + ay * by;
  return Math.abs(cross) < 1e-6 * (Math.hypot(ax, ay) * Math.hypot(bx, by) + 1e-9) * 50 && dot < 0;
}

function mapNode(subs, si, ni, fn) {
  return subs.map((s, i) => (i === si ? { ...s, nodes: s.nodes.map((n, j) => (j === ni ? fn(n) : n)) } : s));
}

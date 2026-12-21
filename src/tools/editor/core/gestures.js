// Pointer, wheel and touch handling for the viewport: pan (space, middle button, move tool, two fingers), pinch zoom,
// wheel zoom, and forwarding everything else to the active tool as document coordinates.

const WHEEL_STEP = 0.0015;

function makePoint(ed, e, rect) {
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const d = ed.toDoc(sx, sy);
  return {
    x: d.x,
    y: d.y,
    sx,
    sy,
    shift: e.shiftKey,
    alt: e.altKey,
    ctrl: e.ctrlKey || e.metaKey,
    touch: e.pointerType === "touch",
    pressure: e.pressure,
  };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

class Gestures {
  constructor(ed, el) {
    this.ed = ed;
    this.el = el;
    this.pointers = new Map();
    this.mode = null;
    this.pinch = null;
    this.last = null;
  }

  rect() {
    return this.el.getBoundingClientRect();
  }

  local(e) {
    const r = this.rect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  startPinch() {
    const [a, b] = [...this.pointers.values()];
    const mid = middle(a, b);
    this.pinch = { dist: distance(a, b), zoom: this.ed.view.zoom, doc: this.ed.toDoc(mid.x, mid.y) };
  }

  movePinch() {
    const [a, b] = [...this.pointers.values()];
    const mid = middle(a, b);
    const zoom = Math.min(32, Math.max(0.02, (this.pinch.zoom * distance(a, b)) / Math.max(1, this.pinch.dist)));
    this.ed.setView({ zoom, x: mid.x - this.pinch.doc.x * zoom, y: mid.y - this.pinch.doc.y * zoom });
  }

  wantsPan(e) {
    return e.button === 1 || this.ed.spaceDown || this.ed.tool === "move";
  }

  canStart(e) {
    const mouseButtonOk = e.pointerType !== "mouse" || e.button === 0 || e.button === 1;
    return mouseButtonOk && !this.ed.busy && Boolean(this.ed.doc);
  }

  capture(e) {
    try {
      this.el.setPointerCapture?.(e.pointerId);
    } catch {
      // synthetic or already finished pointers cannot be captured; the drag still works inside the viewport
    }
  }

  down = (e) => {
    const ed = this.ed;
    if (!this.canStart(e)) return;
    this.capture(e);
    this.pointers.set(e.pointerId, this.local(e));
    if (this.pointers.size === 2) {
      if (this.mode === "tool") ed.module?.pointerCancel?.(ed);
      this.mode = "pinch";
      this.startPinch();
    } else if (this.pointers.size === 1) {
      this.begin(e);
    }
  };

  begin(e) {
    const ed = this.ed;
    this.last = { x: e.clientX, y: e.clientY };
    if (e.button === 1) e.preventDefault();
    const handled = !this.wantsPan(e) && ed.module?.pointerDown?.(ed, makePoint(ed, e, this.rect()));
    this.mode = handled ? "tool" : "pan";
    if (this.mode === "pan") this.el.dataset.panning = "true";
  }

  move = (e) => {
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, this.local(e));
    if (this.mode === "pinch" && this.pointers.size >= 2) this.movePinch();
    else if (this.mode === "pan" && this.last) this.pan(e);
    else if (this.mode === "tool") this.ed.module?.pointerMove?.(this.ed, makePoint(this.ed, e, this.rect()));
    else this.hover(e);
  };

  pan(e) {
    this.ed.panBy(e.clientX - this.last.x, e.clientY - this.last.y);
    this.last = { x: e.clientX, y: e.clientY };
  }

  hover(e) {
    const ed = this.ed;
    if (e.pointerType !== "mouse" || !ed.doc) return;
    const pt = makePoint(ed, e, this.rect());
    ed.hover = pt;
    this.el.style.cursor = (!ed.spaceDown && ed.module?.cursorAt?.(ed, pt)) || "";
    if (ed.module?.paintsHover) ed.renderSoon();
  }

  up = (e) => {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.delete(e.pointerId);
    if (this.mode === "tool" && this.pointers.size === 0) this.ed.module?.pointerUp?.(this.ed, makePoint(this.ed, e, this.rect()));
    if (this.pointers.size === 0) {
      this.mode = null;
      this.pinch = null;
      delete this.el.dataset.panning;
    } else if (this.mode === "pinch" && this.pointers.size === 1) {
      const r = this.rect();
      const [only] = [...this.pointers.values()];
      this.mode = "pan";
      this.last = { x: only.x + r.left, y: only.y + r.top };
    }
  };

  leave = () => {
    this.ed.hover = null;
    if (this.ed.module?.paintsHover) this.ed.renderSoon();
  };

  wheel = (e) => {
    const ed = this.ed;
    if (!ed.doc) return;
    e.preventDefault();
    const r = this.rect();
    const unit = [1, 16, r.height][e.deltaMode] || 1;
    const dx = e.deltaX * unit;
    const dy = e.deltaY * unit;
    const sideways = !e.ctrlKey && !e.metaKey && (e.shiftKey || Math.abs(dx) > Math.abs(dy));
    if (sideways) ed.panBy(-(e.shiftKey && !dx ? dy : dx), 0);
    else ed.zoomBy(Math.exp(-dy * WHEEL_STEP * (e.ctrlKey ? 4 : 1.6)), e.clientX - r.left, e.clientY - r.top);
  };

  dblclick = (e) => {
    const ed = this.ed;
    if (ed.doc && !ed.busy) ed.module?.doubleClick?.(ed, makePoint(ed, e, this.rect()));
  };
}

export function attachGestures(ed, el) {
  const g = new Gestures(ed, el);
  const events = [
    ["pointerdown", g.down],
    ["pointermove", g.move],
    ["pointerup", g.up],
    ["pointercancel", g.up],
    ["pointerleave", g.leave],
    ["dblclick", g.dblclick],
  ];
  for (const [name, fn] of events) el.addEventListener(name, fn);
  el.addEventListener("wheel", g.wheel, { passive: false });
  return () => {
    for (const [name, fn] of events) el.removeEventListener(name, fn);
    el.removeEventListener("wheel", g.wheel);
  };
}

// The editor store: one document, its history, the view, the active tool and the live layers drawn over the image.
// It is plain JavaScript (read from React through useEditor), so pointer-driven canvas work never goes through React state.
import { tr } from "../../../i18n/core.js";
import { createFx } from "../fxClient.js";
import { fitView, zoomAt, clampView, toDoc, MAX_ZOOM, MIN_ZOOM } from "../lib/geometry.js";
import { History } from "../lib/history.js";
import { createPool } from "../../../engine/client.js";
import { sizeDefaults } from "../lib/colors.js";
import { canvasToBlob, makeCanvas, paintStroke } from "../lib/paint.js";
import { editedBase } from "../lib/exportCalc.js";
import { TOOL_MODULES } from "../tools/modules.js";
import { blankBitmap, loadBitmap, WARN_PIXELS } from "./load.js";
import { checkerPattern, readPalette } from "./palette.js";

const PROXY_FROM = 3_000_000;
const PROXY_SIDE = 2048;

export const DEFAULT_PREFS = {
  color: "#e5322d",
  draw: { size: 24, opacity: 1, erase: false },
  shape: { kind: "rect", fill: null, width: 6 },
  text: { font: "sans", size: 64, bold: true, italic: false },
  export: { format: "png", quality: 85, pngMode: "lossless", colors: 128, scale: 100, target: "", unit: "kB" },
};

const FORMAT_OF = { "image/jpeg": "jpeg", "image/webp": "webp", "image/avif": "avif" };

export class Editor {
  constructor() {
    this.listeners = new Set();
    this.snapshot = {};
    this.rev = 0;
    this.fx = createFx();
    this.history = new History({ onDrop: (s) => s.bitmap.close?.() });
    this.prefs = structuredClone(DEFAULT_PREFS);
    this.vp = { w: 0, h: 0, dpr: 1 };
    this.view = { zoom: 1, x: 0, y: 0 };
    this.fitMode = true;
    this.doc = null;
    this.tool = "move";
    this.sessions = {};
    this.live = { preview: null, strokes: [] };
    this.hover = null;
    this.comparing = false;
    this.busy = null;
    this.error = null;
    this.notice = null;
    this.spaceDown = false;
    this.canvas = null;
    this.frame = 0;
    this.previewFrame = 0;
    this.fxFor = null;
    this.fxPromise = null;
    this.exportCache = null;
    this.pool = null;
    this.failedFile = null;
    this.errorCode = null;
    this.ids = new WeakMap();
    this.subscribe = this.subscribe.bind(this);
    this.getSnapshot = this.getSnapshot.bind(this);
    this.refreshSnapshot();
  }

  // ---------- store plumbing ----------

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getSnapshot() {
    return this.snapshot;
  }

  refreshSnapshot() {
    const d = this.doc;
    this.snapshot = {
      rev: this.rev,
      hasDoc: Boolean(d),
      name: d?.name || "",
      width: d?.width || 0,
      height: d?.height || 0,
      zoom: this.view.zoom,
      tool: this.tool,
      canUndo: this.history.canUndo,
      canRedo: this.history.canRedo,
      dirty: this.history.dirty,
      busy: this.busy,
      error: this.error,
      notice: this.notice,
      previewing: Boolean(this.live.preview),
      pixels: d ? d.width * d.height : 0,
    };
  }

  /** Tell React something changed. Cheap: it only swaps the snapshot object. */
  emit() {
    this.rev += 1;
    this.refreshSnapshot();
    this.listeners.forEach((fn) => fn());
    this.renderSoon();
  }

  get s() {
    return this.sessions[TOOL_MODULES[this.tool]?.session || this.tool];
  }

  get module() {
    return TOOL_MODULES[this.tool];
  }

  fail(error) {
    this.error = error?.message || String(error);
    this.errorCode = error?.code || null;
    this.busy = null;
    this.emit();
  }

  dismissError() {
    this.error = null;
    this.emit();
  }

  /** Replace one group of tool preferences (brush, shape, text, export) and tell the panels. */
  setPref(group, patch) {
    this.prefs[group] = { ...this.prefs[group], ...patch };
    this.emit();
  }

  setColor(hex) {
    this.prefs.color = hex;
    this.emit();
  }

  setExportShortcut(fn) {
    this.exportShortcut = fn;
  }

  say(text) {
    this.notice = text;
    this.emit();
  }

  async withBusy(label, fn) {
    if (this.busy) return null;
    this.busy = label || true;
    this.emit();
    try {
      return await fn();
    } catch (error) {
      this.fail(error);
      return null;
    } finally {
      this.busy = null;
      this.emit();
    }
  }

  // ---------- viewport ----------

  attach(canvas) {
    this.canvas = canvas;
    this.renderSoon();
  }

  setViewport(w, h, dpr) {
    this.vp = { w, h, dpr };
    if (this.doc && this.fitMode) this.fit();
    else this.renderSoon();
    this.emit();
  }

  fit() {
    if (!this.doc) return;
    this.fitMode = true;
    this.view = fitView(this.vp.w, this.vp.h, this.doc.width, this.doc.height, 28);
    this.emit();
  }

  setView(view) {
    const d = this.doc;
    this.view = d ? clampView(view, this.vp.w, this.vp.h, d.width, d.height) : view;
    this.fitMode = false;
    this.emit();
  }

  zoomTo(zoom, sx = this.vp.w / 2, sy = this.vp.h / 2) {
    this.setView(zoomAt(this.view, Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom)), sx, sy));
  }

  zoomBy(factor, sx, sy) {
    this.zoomTo(this.view.zoom * factor, sx, sy);
  }

  panBy(dx, dy) {
    this.setView({ ...this.view, x: this.view.x + dx, y: this.view.y + dy });
  }

  toDoc(sx, sy) {
    return toDoc(this.view, sx, sy);
  }

  // ---------- rendering ----------

  renderSoon() {
    if (this.frame || !this.canvas) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  }

  palette() {
    return readPalette(this.canvas.parentElement);
  }

  sizeCanvas() {
    const { w, h, dpr } = this.vp;
    const pw = Math.max(1, Math.round(w * dpr));
    const ph = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
  }

  render() {
    const c = this.canvas;
    if (!c || !c.isConnected) return;
    this.sizeCanvas();
    const ctx = c.getContext("2d");
    const dpr = this.vp.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    if (!this.doc) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pal = this.palette();
    this.paintDocument(ctx, pal);
    this.module?.paint?.(this, ctx, pal);
  }

  docRect() {
    const { zoom, x, y } = this.view;
    return { x, y, w: this.doc.width * zoom, h: this.doc.height * zoom };
  }

  paintDocument(ctx, pal) {
    const r = this.docRect();
    const base = this.live.drawBase;
    ctx.save();
    if (!base) {
      ctx.fillStyle = checkerPattern(ctx, pal);
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.fillRect(0, 0, r.w, r.h);
      ctx.restore();
    }
    if (base) base(this, ctx, pal);
    else this.paintLayers(ctx);
    ctx.restore();
    ctx.strokeStyle = pal.rule;
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1);
  }

  /** The image (or its live preview) with any wet strokes on top, drawn into the document rectangle. */
  paintLayers(ctx) {
    const erase = this.live.strokes.some((s) => s.erase);
    if (!erase) {
      this.drawBitmap(ctx);
      this.paintStrokes(ctx);
      return;
    }
    const { w, h, dpr } = this.vp;
    const tmp = makeCanvas(Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr)));
    const t = tmp.getContext("2d");
    t.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawBitmap(t);
    this.paintStrokes(t);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();
  }

  drawBitmap(ctx) {
    const r = this.docRect();
    const { zoom } = this.view;
    const live = !this.comparing && this.live.preview;
    ctx.imageSmoothingEnabled = Boolean(live) || zoom < 2;
    ctx.imageSmoothingQuality = "high";
    let src = live || this.doc.bitmap;
    if (!live && this.doc.proxy && zoom <= this.doc.proxy.width / this.doc.width) src = this.doc.proxy;
    ctx.drawImage(src, r.x, r.y, r.w, r.h);
  }

  paintStrokes(ctx) {
    if (!this.live.strokes.length) return;
    const r = this.docRect();
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    ctx.translate(r.x, r.y);
    ctx.scale(this.view.zoom, this.view.zoom);
    for (const op of this.live.strokes) paintStroke(ctx, op);
    ctx.restore();
  }

  // ---------- document ----------

  async open(file) {
    if (!file) return;
    this.failedFile = file;
    await this.withBusy(tr("Opening…"), async () => {
      const bitmap = await loadBitmap(file);
      await this.setDocument(bitmap, file.name || tr("Image"), file);
      this.failedFile = null;
      if (bitmap.width * bitmap.height > WARN_PIXELS) {
        this.notice = tr("This is a very large image. Big edits can take a while and fewer undo steps are kept.");
      }
    });
  }

  async newBlank(w, h, color) {
    await this.withBusy(tr("Creating…"), async () => {
      const bitmap = await blankBitmap(w, h, color);
      await this.setDocument(bitmap, tr("Untitled"), null);
    });
  }

  async setDocument(bitmap, name, file) {
    await this.leaveTool(false);
    this.clearPreview();
    this.fxFor = null;
    this.fxPromise = null;
    this.exportCache = null;
    this.fx.close();
    this.doc = { bitmap, width: bitmap.width, height: bitmap.height, name, file, proxy: null };
    this.applyDocumentDefaults(file);
    this.history.reset({ bitmap }, bitmap.width * bitmap.height * 4, "open");
    this.notice = null;
    this.error = null;
    this.tool = "move";
    this.sessions = {};
    this.enterTool();
    this.fit();
    this.buildProxy();
    this.emit();
  }

  applyDocumentDefaults(file) {
    const size = sizeDefaults(this.doc.width, this.doc.height);
    this.prefs.draw.size = size.brush;
    this.prefs.shape.width = size.stroke;
    this.prefs.text.size = size.text;
    this.prefs.export = { ...this.prefs.export, format: FORMAT_OF[file?.type] || "png", scale: 100, target: "" };
  }

  closeDocument() {
    this.leaveTool(false);
    this.clearPreview();
    this.history.clear();
    this.fx.close();
    this.doc = null;
    this.exportCache = null;
    this.fxFor = null;
    this.tool = "move";
    this.sessions = {};
    this.emit();
  }

  /** Release workers when the tool is left; the document itself stays for when the user comes back. */
  releaseWorkers() {
    this.fx.dispose();
    this.pool?.dispose();
    this.pool = null;
    this.fxFor = null;
    this.fxPromise = null;
  }

  async buildProxy() {
    const doc = this.doc;
    if (!doc) return;
    doc.proxy?.close();
    doc.proxy = null;
    if (doc.width * doc.height < PROXY_FROM) return;
    const k = PROXY_SIDE / Math.max(doc.width, doc.height);
    try {
      const proxy = await createImageBitmap(doc.bitmap, { resizeWidth: Math.round(doc.width * k), resizeHeight: Math.round(doc.height * k), resizeQuality: "high" });
      if (this.doc === doc && doc.bitmap && this.doc.width === doc.width) {
        doc.proxy = proxy;
        this.renderSoon();
      } else proxy.close();
    } catch {
      doc.proxy = null;
    }
  }

  setCurrent(bitmap) {
    const d = this.doc;
    const resized = d.width !== bitmap.width || d.height !== bitmap.height;
    d.bitmap = bitmap;
    d.width = bitmap.width;
    d.height = bitmap.height;
    this.exportCache = null;
    if (resized && this.fitMode) this.fit();
    else if (resized) this.setView(this.view);
    this.buildProxy();
  }

  /** Make a canvas (or bitmap) the new image and record it in the history. */
  async commitCanvas(source, label) {
    const bitmap = source instanceof ImageBitmap ? source : await createImageBitmap(source);
    this.clearPreview();
    this.live.strokes = [];
    this.setCurrent(bitmap);
    this.history.push({ bitmap }, bitmap.width * bitmap.height * 4, label);
    this.say(tr("Applied: {step}", { step: tr(label) }));
    this.refreshTool();
  }

  async undo() {
    if (this.busy || !this.doc) return;
    if (await this.module?.undo?.(this)) return;
    this.step(this.history.undo(), tr("Undone"));
  }

  async redo() {
    if (this.busy || !this.doc) return;
    this.step(this.history.redo(), tr("Redone"));
  }

  step(entry, word) {
    if (!entry) return;
    this.clearPreview();
    this.live.strokes = [];
    this.setCurrent(entry.state.bitmap);
    this.say(word);
    this.refreshTool();
  }

  markSaved() {
    this.history.markSaved();
    this.emit();
  }

  // ---------- previews and pixel work in the worker ----------

  clearPreview() {
    this.live.preview?.close?.();
    this.live.preview = null;
  }

  async ensureFx() {
    const bitmap = this.doc.bitmap;
    if (this.fxFor !== bitmap) {
      this.fxFor = bitmap;
      this.fxPromise = this.fx.open(bitmap);
    }
    await this.fxPromise;
    return bitmap;
  }

  /** Ask the active tool for its steps and show the result as a preview (coalesced to one per frame). */
  requestPreview() {
    if (this.previewFrame) return;
    this.previewFrame = requestAnimationFrame(async () => {
      this.previewFrame = 0;
      const steps = this.module?.steps?.(this);
      if (!steps || !this.doc) return;
      await this.runPreview(steps);
    });
  }

  async runPreview(steps) {
    try {
      const forBitmap = await this.ensureFx();
      const bitmap = steps.length ? await this.fx.preview(steps) : null;
      if (this.doc?.bitmap !== forBitmap) {
        bitmap?.close();
        return;
      }
      if (!bitmap && steps.length) return;
      this.clearPreview();
      this.live.preview = bitmap;
      this.emit();
    } catch (error) {
      this.fail(error);
    }
  }

  async applySteps(steps, label) {
    if (!this.doc || !steps.length) return;
    await this.withBusy(tr("Applying…"), async () => {
      await this.ensureFx();
      const bitmap = await this.fx.apply(steps);
      await this.commitCanvas(bitmap, label);
    });
  }

  /** One history step made in the worker: the image through a matrix, plus strokes and overlay bitmaps on top. */
  async compose(spec, label) {
    if (!this.doc) return;
    await this.withBusy(tr("Applying…"), async () => {
      const bitmap = await this.fx.compose(this.doc.bitmap, { width: this.doc.width, height: this.doc.height, ...spec });
      await this.commitCanvas(bitmap, label);
    });
  }

  async resizeTo(width, height) {
    await this.flushTool();
    await this.withBusy(tr("Resizing…"), async () => {
      const bitmap = await this.fx.resize(this.doc.bitmap, width, height);
      await this.commitCanvas(bitmap, "Resize");
    });
  }

  setComparing(on) {
    this.comparing = on;
    this.renderSoon();
  }

  // ---------- tools ----------

  enterTool() {
    const mod = this.module;
    const key = mod?.session || this.tool;
    if (mod?.init && !this.sessions[key]) this.sessions[key] = mod.init(this);
    mod?.enter?.(this);
    this.renderSoon();
  }

  /** Leave the active tool. `commit` applies pending work (shapes and text) instead of dropping it. */
  async leaveTool(commit, next = null) {
    const mod = this.module;
    if (!mod) return;
    const keep = next && TOOL_MODULES[next]?.session && TOOL_MODULES[next].session === mod.session;
    await mod.leave?.(this, { commit, keep });
    this.live.drawBase = null;
    this.live.strokes = [];
    this.clearPreview();
    this.comparing = false;
    if (!keep) delete this.sessions[mod.session || this.tool];
  }

  async setTool(id) {
    if (!this.doc || id === this.tool || !TOOL_MODULES[id] || this.busy) return;
    await this.leaveTool(true, id);
    this.tool = id;
    this.error = null;
    this.enterTool();
    this.emit();
  }

  /** Finish pending tool work (e.g. shapes) before something else changes the image. */
  async flushTool() {
    await this.module?.flush?.(this);
  }

  /** Rebuild the tool session after the image changed underneath it (undo, crop, resize...). */
  refreshTool() {
    const mod = this.module;
    if (!mod) {
      this.emit();
      return;
    }
    mod.leave?.(this, { commit: false, keep: false, refresh: true });
    delete this.sessions[mod.session || this.tool];
    this.live.drawBase = null;
    this.enterTool();
    this.emit();
  }

  /** The active tool goes back to its start state (Esc). */
  cancelTool() {
    if (this.module?.cancel?.(this) === true) return;
    this.refreshTool();
  }

  // ---------- export ----------

  getPool() {
    this.pool ||= createPool();
    return this.pool;
  }

  bitmapId(bitmap) {
    if (!this.ids.has(bitmap)) this.ids.set(bitmap, this.ids.size + 1);
    return this.ids.get(bitmap);
  }

  /** The current image as a PNG file for the engine; cached until the image changes. */
  exportFile() {
    const bitmap = this.doc.bitmap;
    if (this.exportCache?.bitmap === bitmap) return this.exportCache.promise;
    const name = `${editedBase(this.doc.name)}.png`;
    const promise = (async () => {
      const canvas = makeCanvas(bitmap.width, bitmap.height);
      canvas.getContext("2d").drawImage(bitmap, 0, 0);
      return new File([await canvasToBlob(canvas, "image/png")], name, { type: "image/png" });
    })();
    this.exportCache = { bitmap, promise };
    promise.catch(() => {
      if (this.exportCache?.promise === promise) this.exportCache = null;
    });
    return promise;
  }

  /** Does the image have see-through pixels? A tiny downscaled copy is enough to tell. */
  hasTransparency(bitmap = this.doc.bitmap) {
    const canvas = makeCanvas(48, 48);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0, 48, 48);
    const d = ctx.getImageData(0, 0, 48, 48).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
    return false;
  }

  // ---------- helpers for tools ----------

  sampleColor(x, y) {
    const px = Math.floor(x);
    const py = Math.floor(y);
    if (!this.doc || px < 0 || py < 0 || px >= this.doc.width || py >= this.doc.height) return null;
    const canvas = makeCanvas(1, 1);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(this.doc.bitmap, px, py, 1, 1, 0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a };
  }

  /** A small copy of the current image for filter thumbnails. */
  thumbnail(side) {
    const k = Math.min(1, side / Math.max(this.doc.width, this.doc.height));
    const w = Math.max(1, Math.round(this.doc.width * k));
    const h = Math.max(1, Math.round(this.doc.height * k));
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(this.doc.proxy || this.doc.bitmap, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  }
}

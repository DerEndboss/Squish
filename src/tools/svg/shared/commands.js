// What Trace, Optimize and Draw offer the command palette: [{ id, label, run, ... }] built for the current state, so the
// palette lists only what works right now. `ctx.lang` is there for the caller's memo (the labels are translated here).
// The id "open" replaces the shell's built-in "Open files", which cannot reach the top bar's picker once a file is open.
import { tr } from "../../../i18n/core.js";
import { PRESETS } from "../trace/params.js";

const SAVE = ["save", "export", "svg"];

/** Download, copy and PNG for an SVG that is ready (`ctx.exp` is useExport's result). */
function exportCommands(ctx, downloadLabel) {
  if (!ctx.ready) return [];
  return [
    { id: "svg.download", label: downloadLabel, icon: "download", keywords: SAVE, run: ctx.exp.download },
    { id: "svg.copy", label: tr("Copy SVG code"), icon: "copy", keywords: ["clipboard", "code", "text"], run: ctx.exp.copy },
    { id: "svg.png", label: tr("Download PNG"), icon: "image", keywords: ["raster", "export", "picture"], run: () => ctx.exp.png() },
  ];
}

/** Trace: open, sample, the six styles, export and the hand-offs. ctx: { choose, sample, hasSource, ready, exp, setPreset, send, lang } */
export function traceCommands(ctx) {
  const list = [{ id: "open", label: ctx.hasSource ? tr("Open another image") : tr("Choose an image"), icon: "upload", keywords: ["add", "import", "picture", "png", "jpeg"], run: ctx.choose }];
  if (!ctx.hasSource) list.push({ id: "trace.sample", label: tr("Try a sample"), icon: "sparkle", keywords: ["demo", "example"], run: ctx.sample });
  for (const p of PRESETS) list.push({ id: `trace.style.${p.id}`, label: tr(p.label), hint: tr(p.note), group: tr("Style"), icon: "trace", keywords: ["preset", "tracing", "vectorize"], run: () => ctx.setPreset(p.id) });
  list.push(...exportCommands(ctx, tr("Download SVG")));
  if (ctx.ready) {
    list.push({ id: "trace.optimize", label: tr("Send to Optimize"), icon: "sparkle", keywords: ["shrink", "minify", "smaller"], run: () => ctx.send("optimize") });
    list.push({ id: "trace.draw", label: tr("Send to Draw"), icon: "pen", keywords: ["edit", "vector"], run: () => ctx.send("draw") });
  }
  return list;
}

/** Optimize: open, sample, paste, preview or code, export and Edit in Draw. ctx: { choose, sample, hasInput, ready, exp, view, setView, send, lang } */
export function optimizeCommands(ctx) {
  const list = [{ id: "open", label: ctx.hasInput ? tr("Open another SVG") : tr("Choose an SVG"), icon: "upload", keywords: ["add", "import", "file", "svg"], run: ctx.choose }];
  if (!ctx.hasInput) list.push({ id: "optimize.sample", label: tr("Try a sample"), icon: "sparkle", keywords: ["demo", "example"], run: ctx.sample });
  if (ctx.hasInput) {
    const code = ctx.view === "code";
    list.push({ id: "optimize.view", label: code ? tr("Preview") : tr("Code"), group: tr("View"), icon: code ? "image" : "code", keywords: ["source", "markup", "compare", "before", "after"], run: () => ctx.setView(code ? "preview" : "code") });
  }
  list.push(...exportCommands(ctx, tr("Download SVG")));
  if (ctx.ready) list.push({ id: "optimize.draw", label: tr("Edit in Draw"), icon: "pen", keywords: ["vector", "edit"], run: () => ctx.send("draw") });
  return list;
}

/** Draw: open, new, undo and redo, fit, export and Shrink in Optimize. ctx: { choose, newDoc, cmds, canUndo, canRedo, exp, send, lang } */
export function drawCommands(ctx) {
  const list = [
    { id: "open", label: tr("Open an SVG file"), icon: "upload", keywords: ["add", "import", "svg"], run: ctx.choose },
    { id: "draw.new", label: tr("New document"), icon: "plus", keywords: ["blank", "artboard", "canvas", "reset"], run: ctx.newDoc },
  ];
  if (ctx.canUndo) list.push({ id: "draw.undo", label: tr("Undo"), icon: "undo", keys: "Mod+Z", run: ctx.cmds.undo });
  if (ctx.canRedo) list.push({ id: "draw.redo", label: tr("Redo"), icon: "redo", keys: "Mod+Shift+Z", run: ctx.cmds.redo });
  list.push({ id: "draw.fit", label: tr("Fit to screen"), icon: "image", keys: "Mod+0", group: tr("View"), keywords: ["zoom", "view"], run: ctx.cmds.fit });
  list.push(
    { id: "svg.download", label: tr("Export SVG"), icon: "download", keys: "Mod+S", keywords: SAVE, run: ctx.exp.download },
    { id: "svg.copy", label: tr("Copy SVG code"), icon: "copy", keywords: ["clipboard", "code", "text"], run: ctx.exp.copy },
    { id: "svg.png", label: tr("Download PNG"), icon: "image", keywords: ["raster", "export", "picture"], run: () => ctx.exp.png() },
    { id: "draw.optimize", label: tr("Shrink in Optimize"), icon: "zip", keywords: ["minify", "smaller", "svgo"], run: ctx.send },
  );
  return list;
}

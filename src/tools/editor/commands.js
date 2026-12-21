// Edit's actions as a plain list for the command palette: [{ id, label, run, keys, ... }]. `ctx` is what the open editor
// knows: { ed, snap, pick(toolId), onOpen }. The caller re-registers when the language changes (labels are translated here).
// The id "open" replaces the shell's built-in "Open files". The keys are the ones core/keys.js binds.
import { tr } from "../../i18n/core.js";
import { sendTo } from "../../shared/handoff.js";
import { EXPORT_ID, TOOL_LIST } from "./tools/meta.js";

// The palette draws the shared icon set only; the rest falls back to the generic mark.
const SHARED_ICON = { crop: "crop", draw: "pen", text: "text" };

function toolCommands(pick, tool) {
  const group = tr("Tools");
  return TOOL_LIST.filter((t) => t.id !== tool).map((t) => ({
    id: `edit.tool.${t.id}`,
    label: tr(t.label),
    icon: SHARED_ICON[t.id],
    group,
    keys: t.key.toUpperCase(),
    keywords: ["tool", "edit", t.id],
    run: () => pick(t.id),
  }));
}

function sendCommands(ed) {
  const send = (id) => async () => sendTo(id, [await ed.exportFile()]);
  return [
    { id: "edit.send.convert", label: tr("Send to Convert"), icon: "convert", keywords: ["convert", "compress", "jpeg", "webp"], run: send("convert") },
    { id: "edit.send.trace", label: tr("Trace to SVG"), icon: "svg", keywords: ["vectorize", "svg", "trace"], run: send("svg") },
  ];
}

export function editCommands({ ed, snap, pick, onOpen }) {
  const busy = Boolean(snap.busy);
  const view = tr("View");
  return [
    { id: "open", label: tr("Open another image"), icon: "upload", keys: "Mod+O", keywords: ["open", "add", "import", "upload", "image", "file"], run: onOpen },
    { id: "edit.export", label: tr("Export"), icon: "download", keys: "Mod+S", disabled: snap.tool === EXPORT_ID, keywords: ["save", "download", "png", "jpeg", "webp", "format"], run: () => pick(EXPORT_ID) },
    { id: "edit.undo", label: tr("Undo"), icon: "undo", keys: "Mod+Z", disabled: !snap.canUndo || busy, keywords: ["history", "back"], run: () => ed.undo() },
    { id: "edit.redo", label: tr("Redo"), icon: "redo", keys: "Mod+Shift+Z", disabled: !snap.canRedo || busy, keywords: ["history", "forward"], run: () => ed.redo() },
    { id: "edit.fit", label: tr("Fit to screen"), keys: "0", group: view, keywords: ["zoom", "view"], run: () => ed.fit() },
    { id: "edit.actual", label: tr("Actual size"), keys: "1", group: view, keywords: ["zoom", "100%", "view"], run: () => ed.zoomTo(1) },
    { id: "edit.zoomin", label: tr("Zoom in"), keys: "+", group: view, keywords: ["zoom", "view", "bigger"], run: () => ed.zoomBy(1.25) },
    { id: "edit.zoomout", label: tr("Zoom out"), keys: "-", group: view, keywords: ["zoom", "view", "smaller"], run: () => ed.zoomBy(0.8) },
    ...sendCommands(ed),
    ...(busy ? [] : toolCommands(pick, snap.tool)),
  ];
}

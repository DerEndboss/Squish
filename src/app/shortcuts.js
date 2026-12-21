// The keyboard shortcuts Squish really has, as data for the shortcut sheet. The shell owns Ctrl/Cmd+K and "?"; the rest are
// implemented by the tools (Edit: src/tools/editor/core/keys.js, Draw: src/tools/svg/draw/shortcuts.js). When a tool
// changes a key, change it here too: the sheet must never promise a key that does nothing.
// Keys are written once: "Mod" is Ctrl, or the Command key on a Mac; plain words are translated, key names are not.
import { msg } from "../i18n/core.js";

export const SHORTCUT_GROUPS = [
  {
    id: "app",
    title: msg("Everywhere"),
    items: [
      { keys: ["Mod", "K"], what: msg("Open the command palette") },
      { keys: ["?"], what: msg("Show keyboard shortcuts") },
      { keys: ["Mod", "V"], what: msg("Paste an image (not in Draw)") },
    ],
  },
  {
    id: "edit",
    title: msg("Edit"),
    items: [
      { keys: ["Mod", "O"], what: msg("Open an image") },
      { keys: ["Mod", "S"], what: msg("Export the image") },
      { keys: ["Mod", "Z"], what: msg("Undo") },
      { keys: ["Mod", "Shift", "Z"], what: msg("Redo") },
      { keys: ["V", "C", "R", "A", "F", "S", "X", "B", "U", "T", "I"], what: msg("Choose a tool by its letter") },
      { keys: ["+", "-"], what: msg("Zoom in and out") },
      { keys: ["0"], what: msg("Fit to view") },
      { keys: ["1"], what: msg("Actual size") },
      { keys: ["Space"], what: msg("Hold and drag to pan") },
      { keys: ["Enter"], what: msg("Apply the current tool") },
      { keys: ["Delete"], what: msg("Delete the selection") },
      { keys: ["←", "↑", "→", "↓"], what: msg("Nudge the selection") },
    ],
  },
  {
    id: "draw",
    title: msg("Draw"),
    items: [
      { keys: ["Mod", "S"], what: msg("Download the SVG") },
      { keys: ["Mod", "Z"], what: msg("Undo") },
      { keys: ["Mod", "Shift", "Z"], what: msg("Redo") },
      { keys: ["V", "A", "R", "E", "L", "G", "P", "B", "T", "H"], what: msg("Choose a tool by its letter") },
      { keys: ["Mod", "C"], what: msg("Copy") },
      { keys: ["Mod", "X"], what: msg("Cut") },
      { keys: ["Mod", "V"], what: msg("Paste") },
      { keys: ["Mod", "D"], what: msg("Duplicate") },
      { keys: ["Mod", "A"], what: msg("Select all") },
      { keys: ["Mod", "G"], what: msg("Group") },
      { keys: ["Mod", "Shift", "G"], what: msg("Ungroup") },
      { keys: ["]", "["], what: msg("Bring forward and send backward") },
      { keys: ["+", "-"], what: msg("Zoom in and out") },
      { keys: ["Mod", "0"], what: msg("Fit to view") },
      { keys: ["Space"], what: msg("Hold and drag to pan") },
      { keys: ["Delete"], what: msg("Delete the selection") },
      { keys: ["←", "↑", "→", "↓"], what: msg("Nudge the selection (Shift moves 10)") },
    ],
  },
];

/** True on Apple platforms, where the shortcut key is Command. */
export function isMac(nav = typeof navigator === "undefined" ? {} : navigator) {
  return /mac|iphone|ipad|ipod/i.test(nav.userAgentData?.platform || nav.platform || "");
}

const MAC = { Mod: "⌘", Shift: "⇧", Alt: "⌥" };
const PC = { Mod: "Ctrl" };

/** Display labels of a key combination: ["Mod", "Shift", "Z"] is ["Ctrl", "Shift", "Z"] or ["⌘", "⇧", "Z"]. */
export function keyLabels(keys, mac = isMac()) {
  const names = mac ? MAC : PC;
  return keys.map((k) => names[k] || k);
}

/** The same as one string for tooltips and the palette: "Ctrl+Shift+Z" or "⌘⇧Z". Accepts "Mod+Shift+Z" too. */
export function formatKeys(keys, mac = isMac()) {
  const list = typeof keys === "string" ? keys.split("+") : keys;
  return keyLabels(list, mac).join(mac ? "" : "+");
}

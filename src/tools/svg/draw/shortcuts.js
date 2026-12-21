import { msg } from "../../../i18n/core.js";

// Keyboard shortcuts. One table: [description, matcher, action]. `cmds` comes from commands.js.
export const TOOL_KEYS = { v: "select", a: "node", r: "rect", e: "ellipse", o: "ellipse", l: "line", g: "polygon", p: "pen", b: "pencil", t: "text", h: "hand" };

export function isTyping(target) {
  return /^(input|textarea|select)$/i.test(target?.tagName || "") || Boolean(target?.isContentEditable);
}

const mod = (e) => e.ctrlKey || e.metaKey;

// Controls that act on Enter, Space and the arrow keys themselves: a focused link, button, tab, slider or radio keeps its key.
const CONTROL = "button,a[href],summary,select,[role=button],[role=link],[role=tab],[role=menuitem],[role=switch],[role=radio],[role=slider],[role=option],[role=checkbox]";
const OWN_KEYS = new Set(["Enter", " ", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);

/** True when the key press belongs to the focused control (so the editor must not claim it): Enter, Space and the arrows
 *  on a button, link, tab, slider and the like. Delete, Escape and the tool letters stay with the editor. */
export function controlOwnsKey(e) {
  return OWN_KEYS.has(e.key) && Boolean(e.target?.closest?.(CONTROL));
}

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Returns true when the key was handled (the caller then prevents the browser default). */
export function handleKey(e, cmds, extra) {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (mod(e)) return withMod(e, key, cmds, extra);
  if (e.altKey) return false;
  if (Object.hasOwn(ARROWS, key)) {
    const [dx, dy] = ARROWS[key];
    const k = e.shiftKey ? 10 : 1;
    cmds.nudge(dx * k, dy * k);
    return true;
  }
  return plainKey(e, key, cmds, extra);
}

const PLAIN = {
  Delete: (c) => c.remove(),
  Backspace: (c) => c.remove(),
  "+": (c) => c.zoom(1.25),
  "=": (c) => c.zoom(1.25),
  "-": (c) => c.zoom(1 / 1.25),
  "[": (c) => c.order("backward"),
  "]": (c) => c.order("forward"),
  Escape: (c, x) => x.escape(),
  Enter: (c, x) => x.enter(),
};

// A PLAIN handler that returns false did nothing, so the key keeps its browser default (Enter with no pen path to finish).
function plainKey(e, key, cmds, extra) {
  if (e.shiftKey && (key === "h" || key === "v")) {
    cmds.flip(key === "h" ? "x" : "y");
    return true;
  }
  if (Object.hasOwn(PLAIN, key)) return PLAIN[key](cmds, extra) !== false;
  if (!e.shiftKey && Object.hasOwn(TOOL_KEYS, key)) {
    cmds.setTool(TOOL_KEYS[key]);
    return true;
  }
  return false;
}

const MODDED = {
  z: (c, e) => (e.shiftKey ? c.redo() : c.undo()),
  y: (c) => c.redo(),
  c: (c) => c.copy(),
  x: (c) => c.cut(),
  d: (c) => c.duplicate(),
  a: (c) => c.selectAll(),
  g: (c, e) => (e.shiftKey ? c.ungroup() : c.group()),
  "0": (c) => c.fit(),
  "1": (c) => c.actualSize(),
  "]": (c) => c.order("front"),
  "[": (c) => c.order("back"),
  s: (c, e, x) => x.download(),
  "=": (c) => c.zoom(1.25),
  "+": (c) => c.zoom(1.25),
  "-": (c) => c.zoom(1 / 1.25),
};

function withMod(e, key, cmds, extra) {
  if (!Object.hasOwn(MODDED, key)) return false;
  MODDED[key](cmds, e, extra);
  return true;
}

// [keys, what it does]; plain words are translated, key names are not.
export const SHORTCUT_HELP = [
  {
    group: msg("Tools"),
    items: [["V", msg("Select and move")], ["A", msg("Edit nodes")], ["R", msg("Rectangle")], ["E", msg("Ellipse")], ["L", msg("Line")], ["G", msg("Polygon and star")], ["P", msg("Pen")], ["B", msg("Pencil")], ["T", msg("Text")], ["H", msg("Hand (or hold Space)")]],
  },
  {
    group: msg("Edit"),
    items: [["Ctrl Z", msg("Undo")], ["Ctrl Shift Z", msg("Redo")], ["Ctrl C X V", msg("Copy, cut, paste")], ["Ctrl D", msg("Duplicate")], ["Del", msg("Delete")], ["Ctrl A", msg("Select all")], ["← ↑ → ↓", msg("Nudge (Shift for 10)")]],
  },
  {
    group: msg("Arrange"),
    items: [["Ctrl G", msg("Group")], ["Ctrl Shift G", msg("Ungroup")], ["] [", msg("Forward, backward")], ["Ctrl ] [", msg("To front, to back")], ["Shift H V", msg("Flip")]],
  },
  {
    group: msg("View"),
    items: [[msg("Scroll"), msg("Zoom")], [msg("Space + drag"), msg("Pan")], ["Ctrl 0", msg("Fit to screen")], ["Ctrl 1", msg("Actual size")], ["Ctrl S", msg("Download SVG")]],
  },
];

// Keyboard shortcuts for the editor. Listens on the window while the tool is mounted and stays out of the way when
// the user types in a field.
import { TOOL_LIST } from "../tools/meta.js";

const KEY_TO_TOOL = Object.fromEntries(TOOL_LIST.filter((t) => t.key).map((t) => [t.key, t.id]));
const NON_TEXT_INPUTS = /^(range|checkbox|radio|button|color)$/i;

export function isTyping(target) {
  if (!target || !target.tagName) return false;
  if (target.isContentEditable) return true;
  return /^(input|textarea|select)$/i.test(target.tagName) && !NON_TEXT_INPUTS.test(target.type || "");
}

const ZOOM_KEYS = {
  "+": (ed) => ed.zoomBy(1.25),
  "=": (ed) => ed.zoomBy(1.25),
  "-": (ed) => ed.zoomBy(0.8),
  _: (ed) => ed.zoomBy(0.8),
  0: (ed) => ed.fit(),
  1: (ed) => ed.zoomTo(1),
};

const COMMAND_KEYS = {
  z: (ed, e) => (e.shiftKey ? ed.redo() : ed.undo()),
  y: (ed) => ed.redo(),
  s: (ed, e, actions) => actions.exportNow(),
  o: (ed, e, actions) => actions.openFile(),
};

const NAMED_KEYS = {
  "?": (ed, e, actions) => actions.toggleHelp(),
  Escape: (ed, e, actions) => actions.escape(),
  Enter: (ed) => ed.module?.apply?.(ed),
  Delete: (ed) => ed.module?.remove?.(ed),
  Backspace: (ed) => ed.module?.remove?.(ed),
};

function plainKey(ed, e, actions) {
  const run = ZOOM_KEYS[e.key] || NAMED_KEYS[e.key];
  if (run) {
    run(ed, e, actions);
    return true;
  }
  const tool = KEY_TO_TOOL[e.key.toLowerCase()];
  if (tool) {
    ed.setTool(tool);
    return true;
  }
  return e.key.startsWith("Arrow") && Boolean(ed.module?.nudge?.(ed, e));
}

function commandKey(ed, e, actions) {
  const run = COMMAND_KEYS[e.key.toLowerCase()];
  run?.(ed, e, actions);
  return Boolean(run);
}

function spaceDown(ed, e) {
  ed.spaceDown = true;
  if (e.target === document.body || e.target?.closest?.(".ed-viewport")) e.preventDefault();
}

function shortcut(ed, e, actions) {
  if (e.altKey) return false;
  return e.ctrlKey || e.metaKey ? commandKey(ed, e, actions) : plainKey(ed, e, actions);
}

const ACTIVATES = 'button, a[href], summary, dialog, [role="button"], [role="tab"], [role="menuitem"], [role="switch"], [role="link"]';

/** Enter on a focused control belongs to that control (activate, close a dialog), never to the tool. */
export function ownsEnter(e) {
  return e.key === "Enter" && Boolean(e.target?.closest?.(ACTIVATES));
}

function onKeyDown(ed, actions, e) {
  const typing = isTyping(e.target);
  if (ed.modal || ownsEnter(e)) return;
  if (typing || !ed.doc) {
    if (typing && e.key === "Escape") actions.escape();
    return;
  }
  if (e.key === " ") spaceDown(ed, e);
  else if (shortcut(ed, e, actions)) e.preventDefault();
}

export function attachKeys(ed, actions) {
  const down = (e) => onKeyDown(ed, actions, e);
  const up = (e) => {
    if (e.key === " ") ed.spaceDown = false;
  };
  addEventListener("keydown", down);
  addEventListener("keyup", up);
  return () => {
    removeEventListener("keydown", down);
    removeEventListener("keyup", up);
  };
}

import { useCallback, useEffect, useRef, useState } from "react";
import { tr } from "../../i18n/core.js";
import Icon from "../../ui/Icon.jsx";
import { IconButton } from "../../ui/Button.jsx";
import Mark from "./icons.jsx";

const MENU_HEIGHT = 124; // px: three items and the menu padding
const BOTTOM_ROOM = 72; // px kept clear at the bottom: the phone bottom bar, or the status bar
const TIP = { "data-tip-pos": "left" }; // tooltips open sideways: below or above they would be cut off by the scrolling table

/** The name of the second hand-off: a vector file goes to Optimize, a picture to Trace. */
const traceLabel = (row) => (row.vector ? tr("Optimize") : tr("Trace to SVG"));
const traceIcon = (row) => (row.vector ? "optimize" : "trace");

/** Escape and a press outside close the menu; only Escape hands the focus back to the button. */
function useDismiss(open, ref, { onEscape, onOutside }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onEscape();
    const onPress = (e) => ref.current && !ref.current.contains(e.target) && onOutside();
    addEventListener("keydown", onKey);
    addEventListener("pointerdown", onPress);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("pointerdown", onPress);
    };
  }, [open, ref, onEscape, onOutside]);
}

function MenuItem({ icon, label, onRun, close }) {
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      className="cv-menu-item"
      onClick={() => {
        close();
        onRun();
      }}
    >
      <Icon name={icon} size={16} />
      <span>{label}</span>
    </button>
  );
}

const STEPS = { ArrowDown: 1, ArrowUp: -1 };

/** Arrow keys, Home and End move between the items of the open menu. */
function moveInMenu(e) {
  const items = [...e.currentTarget.querySelectorAll('[role="menuitem"]')];
  const at = items.indexOf(document.activeElement);
  let next = null;
  if (STEPS[e.key]) next = items[(at + STEPS[e.key] + items.length) % items.length];
  else if (e.key === "Home") next = items[0];
  else if (e.key === "End") next = items.at(-1);
  if (!next) return;
  e.preventDefault();
  next.focus();
}

/** The actions that do not fit a narrow row: hand the file to Edit or Trace, or remove it. A menu button: the first
 *  item takes the focus on open, arrows move, Escape and a choice return the focus to the button. */
function More({ row, a }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const box = useRef(null);
  const trigger = useRef(null);
  const menu = useRef(null);
  const closeAndRestore = useCallback(() => {
    setOpen(false);
    trigger.current?.focus();
  }, []);
  const closeQuietly = useCallback(() => setOpen(false), []);
  useDismiss(open, box, { onEscape: closeAndRestore, onOutside: closeQuietly });
  useEffect(() => {
    if (open) menu.current?.querySelector('[role="menuitem"]')?.focus();
  }, [open]);
  // Tab (or a click on another control) moving the focus out of the button and menu closes the menu, as the menu-button pattern asks
  const onBlur = (e) => {
    if (e.relatedTarget && !box.current.contains(e.relatedTarget)) closeQuietly();
  };
  return (
    <div className="cv-more" ref={box} onBlur={onBlur}>
      <button
        type="button"
        ref={trigger}
        className="icon-btn"
        aria-label={tr("More actions for {name}", { name: row.name })}
        aria-haspopup="menu"
        aria-expanded={open}
        data-tip={tr("More")}
        {...TIP}
        onClick={() => {
          // open upwards when the three items would run past the bottom of the screen (or under the bottom bar)
          setUp(trigger.current.getBoundingClientRect().bottom + MENU_HEIGHT > innerHeight - BOTTOM_ROOM);
          setOpen(!open);
        }}
      >
        <Mark name="more" size={18} />
      </button>
      {open ? (
        <div className="cv-menu" role="menu" data-up={up || undefined} ref={menu} aria-label={tr("Actions for {name}", { name: row.name })} onKeyDown={moveInMenu}>
          <MenuItem icon="edit" label={tr("Edit")} close={closeAndRestore} onRun={() => a.onSend("edit", row)} />
          <MenuItem icon={traceIcon(row)} label={traceLabel(row)} close={closeAndRestore} onRun={() => a.onSend("svg", row)} />
          <MenuItem icon="trash" label={tr("Remove")} close={closeAndRestore} onRun={() => a.onRemove(row.id)} />
        </div>
      ) : null}
    </div>
  );
}

/** Compare and Download first, then Edit and Trace; on narrow rows the last ones sit in a menu. Remove is always there. */
export default function RowActions({ row, a, inline }) {
  const done = row.status === "done";
  const remove = <IconButton icon="trash" label={tr("Remove {name}", { name: row.name })} onClick={() => a.onRemove(row.id)} {...TIP} />;
  return (
    <div className="cv-actions" role="group" aria-label={tr("Actions for {name}", { name: row.name })}>
      {done ? (
        <>
          <IconButton icon="compare" label={tr("Compare")} onClick={() => a.onCompare(row)} {...TIP} />
          <IconButton icon="download" label={tr("Download")} onClick={() => a.onDownload(row)} {...TIP} />
        </>
      ) : null}
      {inline && done ? (
        <>
          <IconButton icon="edit" label={tr("Edit")} onClick={() => a.onSend("edit", row)} {...TIP} />
          <IconButton icon={traceIcon(row)} label={traceLabel(row)} onClick={() => a.onSend("svg", row)} {...TIP} />
        </>
      ) : null}
      {inline || !done ? remove : <More row={row} a={a} />}
    </div>
  );
}

import { useRef, useState } from "react";
import { tr } from "../i18n/core.js";
import { useLang } from "../i18n/index.js";
import { TOOLS } from "../tools/registry.js";
import { IconButton } from "../ui/Button.jsx";
import Mark from "./Mark.jsx";
import { ShellControls } from "./Sidebar.jsx";
import { useSlotRef, useSlots } from "./slotsContext.js";
import useDismiss from "./useDismiss.js";

/** Phones: language, theme, install and About fold into one menu (the sidebar rows are hidden there). */
function MobileMenu({ onAbout }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useDismiss(open, () => setOpen(false), box);
  return (
    <div className="menu" ref={box}>
      <IconButton icon="menu" label={tr("Menu")} aria-expanded={open} onClick={() => setOpen((v) => !v)} />
      {open ? (
        <div className="menu-pop">
          <ShellControls
            onAbout={() => {
              setOpen(false);
              onAbout();
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

/** The 48px bar: tool title and file on the left, the tool's own actions (slot), the one accent action (slot) and the
 *  inspector toggle on the right. The shell owns the bar, the tool fills the slots. */
export default function TopBar({ entry, onAbout, onSearch }) {
  useLang();
  const slots = useSlots();
  const actions = useSlotRef("topbarActions");
  const primary = useSlotRef("topbarPrimary");
  const file = slots?.file;
  return (
    <header className="topbar">
      <a className="topbar-brand" href={TOOLS[0].hash} aria-label="Squish">
        <Mark />
      </a>
      <div className="topbar-title">
        <h1>{tr(entry.label)}</h1>
        <span className="topbar-file" title={file || undefined} data-empty={file ? undefined : ""}>
          {file || tr("No file open")}
        </span>
      </div>
      <div className="topbar-actions" ref={actions} />
      <div className="topbar-spacer" />
      <div className="topbar-primary" ref={primary} />
      <div className="topbar-end">
        <IconButton className="search-btn" icon="search" label={tr("Search")} onClick={onSearch} />
        {slots?.hasInspector ? (
          <IconButton
            className="insp-toggle"
            icon="inspector"
            label={slots.inspectorHidden ? tr("Show inspector") : tr("Hide inspector")}
            aria-expanded={!slots.inspectorHidden}
            aria-controls="inspector"
            data-on={slots.inspectorHidden ? undefined : ""}
            onClick={slots.toggleInspector}
          />
        ) : null}
        <MobileMenu onAbout={onAbout} />
      </div>
    </header>
  );
}

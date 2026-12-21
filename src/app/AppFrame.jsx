import { useCallback, useState } from "react";
import { tr } from "../i18n/core.js";
import TooltipHost from "../ui/TooltipHost.jsx";
import { useLang } from "../i18n/index.js";
import AboutDialog from "./AboutDialog.jsx";
import CommandPalette from "./CommandPalette.jsx";
import { UpdateToast } from "./InstallButton.jsx";
import ShortcutSheet from "./ShortcutSheet.jsx";
import Sidebar from "./Sidebar.jsx";
import StatusBar from "./StatusBar.jsx";
import TopBar from "./TopBar.jsx";
import { useSlotRef, useSlots } from "./slotsContext.js";
import useShellKeys from "./useShellKeys.js";

/** The Workbench grid (design.md): sidebar, top bar, workspace (`children`, inside <main>), inspector and status bar.
 *  `entry` is the active registry entry; `mainRef` lets the App move focus to <main> on a tool switch. The inspector column
 *  only exists while a tool renders an <Inspector>, and the visitor can hide it. One overlay (command palette, shortcut
 *  sheet or About) is open at a time. */
export default function AppFrame({ entry, mainRef, children }) {
  useLang();
  const slots = useSlots();
  const inspector = useSlotRef("inspector");
  const [overlay, setOverlay] = useState(null);
  const state = slots?.hasInspector ? (slots.inspectorHidden ? "hidden" : "shown") : "none";
  const open = useCallback((name) => setOverlay(name), []);
  // a dialog closing reports back after the next one may already have opened: only clear what is still its own
  const closed = (name) => () => setOverlay((now) => (now === name ? null : now));
  const openAbout = useCallback(() => open("about"), [open]);
  const openPalette = useCallback(() => open("palette"), [open]);
  const openShortcuts = useCallback(() => open("shortcuts"), [open]);
  useShellKeys({ onPalette: openPalette, onShortcuts: openShortcuts });
  return (
    <div className="frame" data-inspector={state}>
      <Sidebar entry={entry} onAbout={openAbout} onSearch={openPalette} />
      <TopBar entry={entry} onAbout={openAbout} onSearch={openPalette} />
      <main className="frame-main" id="main" tabIndex={-1} ref={mainRef}>
        {children}
      </main>
      <aside className="inspector" id="inspector" aria-label={tr("Inspector")} ref={inspector} />
      <StatusBar onAbout={openAbout} />
      <UpdateToast />
      <TooltipHost />
      {overlay === "about" ? <AboutDialog onClose={closed("about")} onShortcuts={openShortcuts} /> : null}
      {overlay === "palette" ? <CommandPalette entry={entry} onClose={closed("palette")} onAbout={openAbout} onShortcuts={openShortcuts} /> : null}
      {overlay === "shortcuts" ? <ShortcutSheet onClose={closed("shortcuts")} /> : null}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import "./editor.css";
import { num, tr } from "../../i18n/core.js";
import { useLang } from "../../i18n/index.js";
import { onPending, takePending } from "../../shared/handoff.js";
import { useGlobalIntake } from "../../shared/intake.js";
import { registerCommands } from "../../app/commands.js";
import { Workspace, TopbarPrimary, StatusInfo, ToolTitle } from "../../app/slots.jsx";
import { useSlots } from "../../app/slotsContext.js";
import Button from "../../ui/Button.jsx";
import { editor } from "./core/instance.js";
import { attachKeys } from "./core/keys.js";
import { useEditor } from "./core/useEditor.js";
import { endEdit } from "./tools/annotate.js";
import Confirm from "./ui/Confirm.jsx";
import EmptyState from "./ui/EmptyState.jsx";
import Help from "./ui/Help.jsx";
import Panel from "./ui/Panel.jsx";
import { Notice } from "./ui/panels/PanelShell.jsx";
import Toolbar from "./ui/Toolbar.jsx";
import TopActions from "./ui/TopActions.jsx";
import useMedia from "./ui/useMedia.js";
import Viewport from "./ui/Viewport.jsx";
import { editCommands } from "./commands.js";
import { EXPORT_ID, TOOL_LIST } from "./tools/meta.js";

const PHONE = "(max-width: 59.99rem)";

/**
 * On phones the canvas is pinned under the top bar (when the screen is tall enough) and the options stack below it.
 * Picking a tool while the page is scrolled down brings the options back up to just under whatever stays on top, measured
 * from the real layout.
 */
function revealInspector(root) {
  if (!root || !window.matchMedia?.(PHONE).matches) return;
  requestAnimationFrame(() => {
    const inspector = document.querySelector(".inspector");
    const main = root.closest(".frame-main") || root;
    const pinned = getComputedStyle(main).position === "sticky";
    const top = pinned ? main : document.querySelector(".topbar");
    if (!inspector || !top) return;
    const delta = inspector.getBoundingClientRect().top - top.getBoundingClientRect().bottom;
    if (delta >= -1) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollBy({ top: delta, behavior: calm ? "auto" : "smooth" });
  });
}

/** Keeps `--ed-top` on the frame's main element equal to the live height of the top bar, so the pinned phone canvas sits
 *  right under it however many rows the bar wraps to. */
function useTopbarOffset(root) {
  useEffect(() => {
    const main = root.current?.closest(".frame-main");
    const bar = document.querySelector(".topbar");
    if (!main || !bar || typeof ResizeObserver === "undefined") return undefined;
    const set = () => main.style.setProperty("--ed-top", `${Math.round(bar.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(bar);
    return () => {
      ro.disconnect();
      main.style.removeProperty("--ed-top");
    };
  }, [root]);
}

function toolName(tool) {
  return tool === EXPORT_ID ? tr("Export") : tr(TOOL_LIST.find((t) => t.id === tool)?.label || "Move");
}

function StatusLine({ snap }) {
  const pct = num(Math.round(snap.zoom * 100));
  return (
    <StatusInfo>
      <span className="num">{tr("{w} × {h} px", { w: num(snap.width), h: num(snap.height) })}</span>
      <span className="num">{tr("{percent}%", { percent: pct })}</span>
      <span>{toolName(snap.tool)}</span>
      {snap.dirty ? <span>{tr("Edited")}</span> : null}
    </StatusInfo>
  );
}

function ExportButton({ snap, onExport }) {
  if (snap.tool === EXPORT_ID) return null;
  return (
    <TopbarPrimary>
      <Button variant="primary" icon="download" aria-keyshortcuts="Control+S" onClick={onExport}>
        {tr("Export")}
      </Button>
    </TopbarPrimary>
  );
}

function Editing({ ed, snap, onOpen }) {
  const [helpOpen, setHelp] = useState(false);
  const slots = useSlots();
  const slotsRef = useRef(slots);
  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);
  const wide = useMedia("(min-width: 60rem)");
  const root = useRef(null);
  useTopbarOffset(root);
  const pick = useCallback(
    (id) => {
      ed.setTool(id);
      // the inspector may be hidden from the top bar; picking a tool brings its options back
      if (slotsRef.current?.inspectorHidden) slotsRef.current.toggleInspector();
      revealInspector(root.current);
    },
    [ed],
  );

  const lang = useLang();
  const { tool, canUndo, canRedo, busy } = snap;
  useEffect(() => registerCommands("edit", editCommands({ ed, snap: { tool, canUndo, canRedo, busy }, pick, onOpen })), [ed, tool, canUndo, canRedo, busy, pick, onOpen, lang]);

  useEffect(
    () =>
      attachKeys(ed, {
        exportNow: () => (ed.tool === EXPORT_ID ? ed.exportShortcut?.() : pick(EXPORT_ID)),
        openFile: onOpen,
        toggleHelp: () => setHelp((h) => !h),
        escape: () => {
          setHelp(false);
          if (ed.s?.editing) endEdit(ed);
          else ed.cancelTool();
        },
      }),
    [ed, onOpen, pick],
  );

  return (
    <>
      <ToolTitle file={snap.name} />
      <TopActions ed={ed} snap={snap} helpOpen={helpOpen} onHelp={() => setHelp((h) => !h)} onOpen={onOpen} />
      <ExportButton snap={snap} onExport={() => pick(EXPORT_ID)} />
      <StatusLine snap={snap} />
      <Panel ed={ed} snap={snap} />
      <Workspace scroll="none" className="ed" ref={root}>
        <Toolbar tool={snap.tool === EXPORT_ID ? null : snap.tool} onPick={pick} vertical={wide} disabled={Boolean(snap.busy)} />
        <div className="ed-view">
          <Viewport ed={ed} label={tr("Image canvas: {name}", { name: snap.name })} />
          {snap.error ? (
            <div className="ed-error ed-error-float" role="alert">
              <Notice>{snap.error}</Notice>
              <Button variant="ghost" size="sm" onClick={() => ed.dismissError()}>
                {tr("Dismiss")}
              </Button>
            </div>
          ) : null}
        </div>
        <p className="visually-hidden" id="ed-status">
          {tr("{w} × {h} px, zoom {zoom}%", { w: num(snap.width), h: num(snap.height), zoom: num(Math.round(snap.zoom * 100)) })}
        </p>
      </Workspace>
      {helpOpen ? <Help onClose={() => setHelp(false)} /> : null}
    </>
  );
}

/** The Edit tool: an empty state until an image is open, then the editor. The document lives in a shared store. */
export default function Tool() {
  useLang();
  const ed = editor;
  const snap = useEditor(ed);
  const [dragging, setDragging] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const picker = useRef(null);

  const openFiles = useCallback(
    (files) => {
      const file = files[0];
      if (!file || ed.modal) return;
      if (ed.doc && ed.history.dirty) setConfirm({ file });
      else ed.open(file);
    },
    [ed],
  );
  const openPicker = useCallback(() => picker.current?.click(), []);

  useGlobalIntake({ onFiles: openFiles, onDragChange: setDragging });

  useEffect(() => {
    const first = takePending("edit");
    if (first.length) queueMicrotask(() => openFiles(first));
    return onPending("edit", (files) => files.length && openFiles(files));
  }, [openFiles]);

  useEffect(() => {
    ed.modal = Boolean(confirm);
  }, [ed, confirm]);

  useEffect(() => {
    if (!snap.dirty) return undefined;
    const warn = (e) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [snap.dirty]);

  useEffect(
    () => () => {
      ed.flushTool();
      ed.releaseWorkers();
    },
    [ed],
  );

  return (
    <>
      {snap.hasDoc ? (
        <Editing ed={ed} snap={snap} onOpen={openPicker} />
      ) : (
        <Workspace className="ed-drop">
          <EmptyState ed={ed} snap={snap} dragging={dragging} onFiles={openFiles} />
        </Workspace>
      )}
      <input
        ref={picker}
        className="visually-hidden"
        type="file"
        accept="image/*,.heic,.heif"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const files = [...e.target.files];
          e.target.value = "";
          if (files.length) openFiles(files);
        }}
      />
      {dragging && snap.hasDoc ? (
        <div className="ed-veil" aria-hidden="true">
          <p>{tr("Drop to open")}</p>
        </div>
      ) : null}
      {confirm ? (
        <Confirm
          title={tr("Open another image?")}
          body={tr("You have edits that were not exported. Opening another image discards them.")}
          confirmLabel={tr("Discard and open")}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            const { file } = confirm;
            setConfirm(null);
            ed.open(file);
          }}
        />
      ) : null}
      <p className="visually-hidden" role="status" aria-live="polite">
        {snap.notice}
      </p>
    </>
  );
}

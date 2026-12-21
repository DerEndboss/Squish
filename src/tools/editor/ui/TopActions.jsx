import { num, tr } from "../../../i18n/core.js";
import { TopbarActions } from "../../../app/slots.jsx";
import EdButton from "./EdButton.jsx";
import useHoldCompare from "./useHoldCompare.js";

/** The editor's buttons in the top bar: history, zoom, compare, shortcuts, open. Rendered through the shell's slot. */
export default function TopActions({ ed, snap, helpOpen, onHelp, onOpen }) {
  const pct = Math.round(snap.zoom * 100);
  const hold = useHoldCompare(ed);
  return (
    <TopbarActions>
      <div className="ed-group" role="group" aria-label={tr("History")}>
        <EdButton icon="undo" label={tr("Undo")} keys="Ctrl+Z" disabled={!snap.canUndo || Boolean(snap.busy)} onClick={() => ed.undo()} />
        <EdButton icon="redo" label={tr("Redo")} keys="Ctrl+Shift+Z" disabled={!snap.canRedo || Boolean(snap.busy)} onClick={() => ed.redo()} />
      </div>
      <div className="ed-group" role="group" aria-label={tr("Zoom")}>
        <EdButton icon="zoomOut" label={tr("Zoom out")} keys="-" onClick={() => ed.zoomBy(0.8)} />
        <button
          type="button"
          className="ed-zoomtext"
          aria-label={tr("Zoom {percent}%. Click for actual size", { percent: num(pct) })}
          data-tip={tr("Actual size")}
          data-key="1"
          onClick={() => ed.zoomTo(1)}
        >
          {tr("{percent}%", { percent: num(pct) })}
        </button>
        <EdButton icon="zoomIn" label={tr("Zoom in")} keys="+" onClick={() => ed.zoomBy(1.25)} />
        <EdButton icon="fit" label={tr("Fit to screen")} keys="0" onClick={() => ed.fit()} />
      </div>
      <div className="ed-group">
        <EdButton icon="compare" label={tr("Hold to compare")} disabled={!snap.previewing} className="ed-hold" {...hold} />
        <EdButton icon="open" label={tr("Open another image")} keys="Ctrl+O" onClick={onOpen} />
        <EdButton icon="help" label={tr("Keyboard shortcuts")} keys="?" pressed={helpOpen} className="ed-help-btn" onClick={onHelp} />
      </div>
    </TopbarActions>
  );
}

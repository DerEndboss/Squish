import { useEffect, useRef } from "react";
import { msg, tr } from "../../../i18n/core.js";
import { IconButton } from "../../../ui/Button.jsx";

const ROWS = [
  [msg("Undo"), ["Ctrl", "Z"]],
  [msg("Redo"), ["Shift", "Ctrl", "Z"]],
  [msg("Export"), ["Ctrl", "S"]],
  [msg("Zoom in or out"), ["+", "-"]],
  [msg("Fit to screen"), ["0"]],
  [msg("Actual size"), ["1"]],
  [msg("Pan (hold Space and drag)"), ["Space"]],
  [msg("Move tool"), ["V"]],
  [msg("Crop tool"), ["C"]],
  [msg("Brush"), ["B"]],
  [msg("Text"), ["T"]],
  [msg("Apply"), ["Enter"]],
  [msg("Cancel"), ["Esc"]],
  [msg("Delete selected"), ["Del"]],
];

/** The list of keyboard shortcuts, a native modal dialog. Esc, the backdrop and the close button end it. */
export default function Help({ onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    return () => dialog?.open && dialog.close?.();
  }, []);

  return (
    <dialog
      className="dialog ed-help"
      ref={ref}
      aria-label={tr("Keyboard shortcuts")}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="ed-help-body">
        <div className="ed-help-head">
          <h2>{tr("Keyboard shortcuts")}</h2>
          <IconButton icon="x" label={tr("Close")} onClick={onClose} />
        </div>
        <dl className="ed-keys">
          {ROWS.map(([name, keys]) => (
            <div key={name}>
              <dt>{tr(name)}</dt>
              <dd>
                {keys.map((k) => (
                  <kbd key={k}>{k}</kbd>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <p className="muted ed-note-text">{tr("Use Cmd instead of Ctrl on a Mac. Two fingers pan and pinch on a touch screen.")}</p>
      </div>
    </dialog>
  );
}

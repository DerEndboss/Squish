import { useEffect, useRef } from "react";
import { tr } from "../../../i18n/core.js";
import Button from "../../../ui/Button.jsx";

/** A small modal question. Focus starts on the safe choice and stays inside; Esc and the backdrop cancel. */
export default function Confirm({ title, body, confirmLabel, onConfirm, onCancel }) {
  const safe = useRef(null);
  const box = useRef(null);

  useEffect(() => {
    const before = document.activeElement;
    safe.current?.focus();
    return () => before?.focus?.();
  }, []);

  function onKeyDown(e) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onCancel();
    } else if (e.key === "Tab") {
      const items = [...box.current.querySelectorAll("button")];
      const at = items.indexOf(document.activeElement);
      const to = e.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : at === items.length - 1 ? 0 : at + 1;
      e.preventDefault();
      items[to].focus();
    }
  }

  return (
    <div className="ed-scrim" onPointerDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="ed-dialog" role="alertdialog" aria-modal="true" aria-labelledby="ed-confirm-t" aria-describedby="ed-confirm-b" ref={box} onKeyDown={onKeyDown}>
        <h2 id="ed-confirm-t">{title}</h2>
        <p id="ed-confirm-b">{body}</p>
        <div className="ed-dialog-actions">
          <button type="button" className="btn btn-secondary" ref={safe} onClick={onCancel}>
            {tr("Keep editing")}
          </button>
          <Button variant="primary" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

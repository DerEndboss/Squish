// Small pieces the three SVG modes share: an icon button on the tool's own icon set, a popover menu, the feedback toast,
// the empty state with the squeeze mark and the file picker button.
import { useEffect, useId, useRef, useState } from "react";
import Mark from "../../../app/Mark.jsx";
import Button from "../../../ui/Button.jsx";
import { Ico } from "../icons.jsx";
import { placePanel } from "./place.js";

/** The kit's IconButton markup on the SVG tool's icon names (zoom, fit and the drawing icons are not in the shared set).
 *  `tip={false}` uses the native title instead of the styled tooltip, for buttons inside a scrolling panel that would clip it.
 *  `text` adds a short visible word next to the icon below 60rem, where touch has no tooltip and the top bar has room. */
export function ToolButton({ icon, label, text, shortcut, pressed, tipPos, tip = true, size = 18, className = "", ...rest }) {
  const tipProps = tip ? { "data-tip": label, "data-key": shortcut, "data-tip-pos": tipPos } : { title: label };
  return (
    <button type="button" className={`icon-btn ${text ? "svg-act" : ""} ${className}`.trim()} aria-label={label} aria-pressed={pressed} {...tipProps} {...rest}>
      <Ico name={icon} size={size} />
      {text ? (
        <span className="svg-act-text" aria-hidden="true">
          {text}
        </span>
      ) : null}
    </button>
  );
}

/** A button that opens a floating panel under it. The panel is fixed to the window, so the scrolling top bar cannot clip
 *  it. Closes on Escape, on a click outside and on resize. */
export function Popover({ label, button, width, children }) {
  const [at, setAt] = useState(null);
  const root = useRef(null);
  const id = useId();
  const open = Boolean(at);

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setAt(null);
    const onDown = (e) => {
      if (!root.current?.contains(e.target)) close();
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      close();
      root.current?.querySelector("button")?.focus();
    };
    addEventListener("pointerdown", onDown);
    addEventListener("keydown", onKey);
    addEventListener("resize", close);
    return () => {
      removeEventListener("pointerdown", onDown);
      removeEventListener("keydown", onKey);
      removeEventListener("resize", close);
    };
  }, [open]);

  const toggle = () => setAt((was) => (was ? null : placePanel(root.current.getBoundingClientRect(), innerWidth, width)));
  return (
    <div className="svg-pop" ref={root}>
      {button({ open, toggle, props: { "aria-expanded": open, "aria-controls": open ? id : undefined, "aria-haspopup": "dialog", "aria-label": label, "data-tip": label } })}
      {open ? (
        <div className="svg-pop-panel" id={id} role="dialog" aria-label={label} style={at}>
          {typeof children === "function" ? children({ close: () => setAt(null) }) : children}
        </div>
      ) : null}
    </div>
  );
}

/** A row in a popover menu: icon, label, optional hint on the right. */
export function MenuItem({ icon, children, hint, className = "", ...rest }) {
  return (
    <button type="button" className={`svg-menu-item ${className}`.trim()} {...rest}>
      <Ico name={icon} size={16} />
      <span>{children}</span>
      {hint ? <kbd>{hint}</kbd> : null}
    </button>
  );
}

/** The feedback line for copy and export: a toast inside one live region that stays in the page. */
export function Toast({ note }) {
  return (
    <div className="svg-live" role="status" aria-live="polite">
      {note ? <p className="toast">{note}</p> : null}
    </div>
  );
}

/** A button that opens a file picker; `onFile` gets the first chosen file. `iconOnly` makes it a tool button with the
 *  label as its name, otherwise it is a text button (`variant`, `size`). */
export function PickFile({ onFile, accept, label, text, icon = "upload", iconOnly = false, ...rest }) {
  const input = useRef(null);
  const open = () => input.current?.click();
  return (
    <>
      {iconOnly ? (
        <ToolButton icon={icon} label={label} text={text} onClick={open} />
      ) : (
        <Button icon={icon} onClick={open} {...rest}>
          {label}
        </Button>
      )}
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
    </>
  );
}

/** The calm empty state of Trace and Optimize: what the mode does, the Open button and the drop and paste hints. It is
 *  the kit's EmptyState with the squeeze mark in place of an icon (the kit shows icons only). */
export function Intake({ title, text, openLabel, accept, onFile, hints = [], children }) {
  const input = useRef(null);
  return (
    <section className="empty svg-empty">
      <div className="empty-body">
        <Mark size={40} className="svg-empty-mark" />
        <h2 className="empty-title">{title}</h2>
        <p className="empty-text">{text}</p>
        <div className="empty-actions">
          <Button variant="secondary" size="lg" icon="upload" onClick={() => input.current?.click()}>
            {openLabel}
          </Button>
          {children}
        </div>
        {hints.length ? (
          <ul className="empty-hints">
            {hints.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
    </section>
  );
}

/** A native modal dialog (Escape and a click on the backdrop close it) with a title. The element marked data-autofocus gets the focus. `onClose` runs once it is closed. */
export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el || el.open) return;
    if (typeof el.showModal === "function") el.showModal();
    else el.setAttribute("open", "");
    el.querySelector("[data-autofocus]")?.focus();
  }, []);
  return (
    <dialog ref={ref} className="dialog svg-modal" aria-labelledby={id} onClose={onClose} onClick={(e) => e.target === e.currentTarget && ref.current?.close()}>
      <div className="svg-modal-body">
        <h2 id={id}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

import { useId } from "react";

/** A titled block of the inspector, separated from the next by a 1px rule. `action` sits right of the title
 *  (a ghost button or a small switch). Never nest sections or put them in a card. */
export function InspectorSection({ title, action, children, className = "" }) {
  const id = useId();
  return (
    <section className={`insp-section ${className}`.trim()} aria-labelledby={title ? id : undefined}>
      {title || action ? (
        <header className="insp-head">
          {title ? (
            <h2 className="insp-title" id={id}>
              {title}
            </h2>
          ) : null}
          {action}
        </header>
      ) : null}
      <div className="insp-body">{children}</div>
    </section>
  );
}

/** Text tabs with a 2px accent underline on the chosen one. tabs: [{ id, label }]. With `idPrefix` the buttons get
 *  `${idPrefix}-tab-${id}` and aria-controls `${idPrefix}-panel-${id}`, so the tool can label its panel. */
export function InspectorTabs({ label, tabs, value, onChange, idPrefix = "insp" }) {
  const move = (e, index) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length];
    onChange(next.id);
    document.getElementById(`${idPrefix}-tab-${next.id}`)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="insp-tabs">
      {tabs.map((t, i) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={`${idPrefix}-tab-${t.id}`}
          aria-controls={`${idPrefix}-panel-${t.id}`}
          aria-selected={value === t.id}
          tabIndex={value === t.id ? 0 : -1}
          className="insp-tab"
          onClick={() => onChange(t.id)}
          onKeyDown={(e) => move(e, i)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** The muted 13px label of a control. */
export function Label({ children, htmlFor, className = "", ...rest }) {
  return (
    <label className={`label ${className}`.trim()} htmlFor={htmlFor} {...rest}>
      {children}
    </label>
  );
}

/** One inspector row: label on the left, control on the right (28px high). `stack` puts the label above a full-width
 *  control (for segmented controls and long selects). Give the control an id and pass it as `htmlFor`. */
export function Row({ label, htmlFor, stack = false, children }) {
  return (
    <div className="insp-row" data-stack={stack ? "" : undefined}>
      {label ? <Label htmlFor={htmlFor}>{label}</Label> : null}
      <div className="insp-row-control">{children}</div>
    </div>
  );
}

/** Pinned to the bottom of the inspector (Apply, Reset). Put it as the last child of <Inspector>. */
export function InspectorFooter({ children }) {
  return <div className="insp-footer">{children}</div>;
}

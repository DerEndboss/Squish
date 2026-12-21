import { useRef } from "react";
import { tr } from "../i18n/core.js";
import Button from "./Button.jsx";
import Icon from "./Icon.jsx";
import Mark from "./Mark.jsx";

function Illustration({ icon, mark, markSize }) {
  if (icon) return <Icon name={icon} size={32} className="empty-icon" />;
  return mark ? <Mark size={markSize} className="empty-mark" quiet /> : null;
}

function Hints({ hints }) {
  if (!hints?.length) return null;
  return (
    <ul className="empty-hints">
      {hints.map((h) => (
        <li key={h}>{h}</li>
      ))}
    </ul>
  );
}

/** The calm empty state every tool shows before it has a file: a dashed drop target with an illustration, one sentence, an
 *  Open button and the drop and paste hints. The illustration is the quiet Squish mark (the only illustration in the app);
 *  pass `icon` (a name from Icon) to use an icon instead, or `mark={false}` for none. `markSize` is 40 to 64 (default 48).
 *  Intake itself (drop, paste) stays with the tool; this component only opens the file picker. `active` highlights the target while something is dragged over the window. */
export default function EmptyState({ icon, mark = true, markSize = 48, title, text, openLabel, accept, multiple = true, onFiles, hints, active = false, children, inputProps = {} }) {
  const input = useRef(null);
  const pick = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length) onFiles?.(files);
  };
  return (
    <section className="empty" data-active={active ? "" : undefined}>
      <div className="empty-body">
        <Illustration icon={icon} mark={mark} markSize={markSize} />
        {title ? <h2 className="empty-title">{title}</h2> : null}
        <p className="empty-text">{text}</p>
        <div className="empty-actions">
          <Button variant="secondary" size="lg" icon="upload" onClick={() => input.current?.click()}>
            {openLabel || tr("Open")}
          </Button>
          {children}
        </div>
        <Hints hints={hints} />
      </div>
      <input ref={input} type="file" hidden accept={accept} multiple={multiple} onChange={pick} {...inputProps} />
    </section>
  );
}

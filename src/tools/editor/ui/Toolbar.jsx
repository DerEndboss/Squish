import { useRef, useState } from "react";
import { tr } from "../../../i18n/core.js";
import { TOOL_LIST } from "../tools/meta.js";
import ToolIcon from "./icons.jsx";

/** The tool rail: one tab stop, arrow keys move focus between tools (roving tabindex), Home and End jump to the ends.
 *  A 44px vertical rail on desktop, a horizontal strip on phones (`vertical` follows the layout). */
export default function Toolbar({ tool, onPick, vertical = true, disabled = false }) {
  const refs = useRef([]);
  const selected = Math.max(0, TOOL_LIST.findIndex((t) => t.id === tool));
  // The roving stop follows focus while it is inside the strip and falls back to the active tool outside it.
  const [focused, setFocused] = useState(null);
  const stop = focused ?? selected;

  function onKeyDown(e) {
    const from = refs.current.indexOf(e.target);
    if (from < 0) return;
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    let to = null;
    if (step) to = (from + step + TOOL_LIST.length) % TOOL_LIST.length;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = TOOL_LIST.length - 1;
    if (to === null) return;
    e.preventDefault();
    refs.current[to]?.focus();
  }

  function onBlur(e) {
    if (!e.currentTarget.contains(e.relatedTarget)) setFocused(null);
  }

  return (
    <div className="ed-rail" role="toolbar" aria-label={tr("Editing tools")} aria-orientation={vertical ? "vertical" : "horizontal"} onKeyDown={onKeyDown} onBlur={onBlur}>
      {TOOL_LIST.map((t, i) => (
        <span key={t.id} className="ed-rail-item" data-start={i > 0 && TOOL_LIST[i - 1].group !== t.group ? "true" : undefined}>
          <button
            type="button"
            ref={(el) => {
              refs.current[i] = el;
            }}
            className="icon-btn ed-tool"
            tabIndex={i === stop ? 0 : -1}
            onFocus={() => setFocused(i)}
            aria-pressed={t.id === tool}
            aria-label={tr(t.label)}
            aria-keyshortcuts={t.key.toUpperCase()}
            data-tip={tr(t.label)}
            data-key={t.key.toUpperCase()}
            data-tip-pos={vertical ? "right" : undefined}
            disabled={disabled}
            onClick={() => onPick(t.id)}
          >
            <ToolIcon name={t.icon} size={20} />
          </button>
        </span>
      ))}
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { tr, trn } from "../i18n/core.js";
import { useLang } from "../i18n/index.js";
import Icon from "../ui/Icon.jsx";
import { rankCommands } from "./commands.js";
import { formatKeys } from "./shortcuts.js";
import useShellCommands from "./shellCommands.js";
import useModalDialog from "./useModalDialog.js";

const WRAP = { ArrowDown: 1, ArrowUp: -1 };

function Row({ cmd, index, selected, onPick, onHover }) {
  return (
    // the option is not focusable: focus stays in the input and aria-activedescendant points here
    <li id={`palette-opt-${index}`} role="option" aria-selected={selected} className="palette-row" data-selected={selected ? "" : undefined} onClick={() => onPick(cmd)} onMouseMove={() => onHover(index)}>
      <Icon name={cmd.icon || "sparkle"} size={16} className="palette-icon" />
      <span className="palette-label">{cmd.label}</span>
      {cmd.hint ? <span className="palette-hint">{cmd.hint}</span> : null}
      {cmd.keys ? <kbd className="palette-keys">{formatKeys(cmd.keys)}</kbd> : null}
    </li>
  );
}

function Results({ results, grouped, active, onPick, onHover }) {
  let last = null;
  return results.map((cmd, i) => {
    const heading = grouped && cmd.group !== last ? cmd.group : null;
    last = cmd.group;
    return [
      heading ? (
        <li key={`g-${heading}`} role="presentation" className="palette-group">
          {heading}
        </li>
      ) : null,
      <Row key={cmd.id} cmd={cmd} index={i} selected={i === active} onPick={onPick} onHover={onHover} />,
    ];
  });
}

/** The command palette (Ctrl/Cmd+K): a filter field and a list of everything the app can do right now. ARIA combobox with a
 *  listbox popup: focus never leaves the input, so the tools' key handlers (which ignore fields) stay quiet behind the dialog. */
export default function CommandPalette({ entry, onClose, onAbout, onShortcuts }) {
  useLang();
  const { dialog, close, onKeyDown: guard } = useModalDialog();
  const field = useRef(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const commands = useShellCommands({ entry, onAbout, onShortcuts });
  const results = useMemo(() => rankCommands(commands, query), [commands, query]);
  const index = Math.min(active, results.length - 1);
  const current = results[index];
  useEffect(() => field.current?.focus(), []); // after the dialog opened (the hook above runs first)
  useEffect(() => {
    document.getElementById(`palette-opt-${active}`)?.scrollIntoView?.({ block: "nearest" });
  }, [active, results]);
  const run = (cmd) => {
    close();
    cmd?.run?.();
  };
  const onKeyDown = (e) => {
    if (WRAP[e.key] && results.length) {
      e.preventDefault();
      setActive((i) => (i + WRAP[e.key] + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(current);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  return (
    <dialog ref={dialog} className="dialog palette" aria-label={tr("Command palette")} onClose={onClose} onKeyDown={guard} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="palette-head">
        <Icon name="search" size={16} className="palette-icon" />
        <input
          type="text"
          className="palette-input"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-autocomplete="list"
          aria-activedescendant={current ? `palette-opt-${index}` : undefined}
          aria-label={tr("Search tools and actions")}
          placeholder={tr("Search tools and actions")}
          autoComplete="off"
          spellCheck={false}
          ref={field}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      <ul id="palette-list" role="listbox" aria-label={tr("Commands")} className="palette-list">
        <Results results={results} grouped={!query.trim()} active={index} onPick={run} onHover={setActive} />
      </ul>
      {results.length ? null : <p className="palette-empty">{tr("No matching commands")}</p>}
      <p className="visually-hidden" role="status">
        {trn(results.length, "{n} command", "{n} commands", { n: results.length })}
      </p>
      <footer className="palette-foot" aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd> {tr("Navigate")}</span>
        <span><kbd>↵</kbd> {tr("Run")}</span>
        <span><kbd>Esc</kbd> {tr("Close")}</span>
      </footer>
    </dialog>
  );
}

import { tr } from "../i18n/core.js";
import { useLang } from "../i18n/index.js";
import { IconButton } from "../ui/Button.jsx";
import { SHORTCUT_GROUPS, keyLabels } from "./shortcuts.js";
import useModalDialog from "./useModalDialog.js";

/** The keyboard shortcut sheet ("?"): the keys of the shell and of the tools that have their own, grouped. */
export default function ShortcutSheet({ onClose }) {
  useLang();
  const { dialog, close, onKeyDown: guard } = useModalDialog();
  return (
    <dialog ref={dialog} className="dialog sheet" aria-labelledby="sheet-title" onClose={onClose} onKeyDown={guard} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="sheet-body">
        <header className="sheet-head">
          <h2 id="sheet-title">{tr("Keyboard shortcuts")}</h2>
          <IconButton icon="x" label={tr("Close")} onClick={close} />
        </header>
        <div className="sheet-groups">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.id} className="sheet-group" aria-labelledby={`sheet-${group.id}`}>
              <h3 id={`sheet-${group.id}`}>{tr(group.title)}</h3>
              <dl className="shortcuts">
                {group.items.map((item) => (
                  <div key={item.keys.join("+")} data-wide={item.keys.length > 4 ? "" : undefined}>
                    <dt>
                      {keyLabels(item.keys).map((k) => (
                        <kbd key={k}>{k}</kbd>
                      ))}
                    </dt>
                    <dd>{tr(item.what)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </dialog>
  );
}

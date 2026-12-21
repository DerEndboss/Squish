import { version } from "../../package.json";
import { msg, tr } from "../i18n/core.js";
import { useLang } from "../i18n/index.js";
import { TOOLS } from "../tools/registry.js";
import Button, { IconButton } from "../ui/Button.jsx";
import Icon from "../ui/Icon.jsx";
import Mark from "./Mark.jsx";
import useModalDialog from "./useModalDialog.js";

// What each tool can do, in one plain line, in the order of the sidebar.
const CAPABILITIES = {
  convert: msg("Convert batches of images between JPEG, PNG, WebP and AVIF, down to a target file size."),
  edit: msg("Crop, resize, adjust, filter, blur and annotate a photo."),
  trace: msg("Turn a photo or a logo into an SVG."),
  optimize: msg("Make an SVG file smaller without changing how it looks."),
  draw: msg("Draw and edit vector graphics and export them as SVG."),
};

/** What Squish is and can do, the version and the license. A native modal dialog: Escape and the backdrop close it. */
export default function AboutDialog({ onClose, onShortcuts }) {
  useLang();
  const { dialog, close, onKeyDown: guard } = useModalDialog();
  return (
    <dialog ref={dialog} className="dialog about" aria-labelledby="about-title" onClose={onClose} onKeyDown={guard} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="about-body">
        <header className="about-head">
          <Mark size={32} />
          <div>
            <h2 id="about-title">Squish</h2>
            <p className="muted">{tr("Version {version}", { version })}</p>
          </div>
          <IconButton icon="x" label={tr("Close")} onClick={close} />
        </header>
        <p>
          {tr("Everything runs in your browser: your images are never uploaded, and there is no account or tracking.")}{" "}
          {tr("It is free and open source, works offline once installed, and speaks five languages.")}
        </p>
        <ul className="about-tools">
          {TOOLS.map((t) => (
            <li key={t.id}>
              <Icon name={t.icon} size={16} />
              <span>
                <strong>{tr(t.label)}</strong>
                <span>{tr(CAPABILITIES[t.id])}</span>
              </span>
            </li>
          ))}
        </ul>
        <div>
          <Button variant="secondary" icon="keyboard" onClick={onShortcuts}>
            {tr("Keyboard shortcuts")}
          </Button>
        </div>
        <footer className="about-foot">
          <span className="muted">{tr("MIT license")}</span>
          <a href="./third-party-notices.txt" target="_blank" rel="noopener">
            {tr("Licenses and notices")}
          </a>
        </footer>
      </div>
    </dialog>
  );
}

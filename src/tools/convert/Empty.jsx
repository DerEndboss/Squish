import { tr } from "../../i18n/core.js";
import AppMark from "../../app/Mark.jsx";
import Button from "../../ui/Button.jsx";

/** The empty workspace: the same calm dashed drop target as ui/EmptyState (its classes), with the squeeze mark. */
export default function Empty({ onChoose, dragging }) {
  return (
    <section className="empty cv-empty" data-active={dragging ? "" : undefined} aria-label={tr("Convert images")}>
      <div className="empty-body">
        <AppMark size={40} className="cv-empty-mark" />
        <p className="empty-text cv-promise">
          {tr("Convert images to JPEG, PNG, WebP or AVIF, shrink them to a target file size, resize them, remove location data and download everything as one zip.")}
        </p>
        <p className="cv-opens">{tr("Opens JPEG, PNG, WebP, AVIF, GIF, BMP, SVG and HEIC")}</p>
        <div className="empty-actions">
          <Button variant="secondary" size="lg" icon="upload" onClick={onChoose}>
            {tr("Open images")}
          </Button>
        </div>
        <ul className="empty-hints">
          <li>{tr("Drop images or folders")}</li>
          <li>{tr("Paste with Ctrl+V")}</li>
          <li>{tr("Ctrl+O opens the file picker")}</li>
        </ul>
      </div>
    </section>
  );
}

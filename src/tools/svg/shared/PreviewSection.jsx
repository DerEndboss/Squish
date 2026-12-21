import { msg, tr } from "../../../i18n/core.js";
import { InspectorSection, Row } from "../../../ui/InspectorSection.jsx";
import Segmented from "../../../ui/Segmented.jsx";

const BACKDROPS = [
  { id: "light", label: msg("Light") },
  { id: "dark", label: msg("Dark") },
];

/** The inspector's Preview section: the paper the SVG is shown on, so a transparent logo can be checked on light and
 *  dark. It only changes the preview, never the file. */
export default function PreviewSection({ backdrop, onBackdrop }) {
  return (
    <InspectorSection title={tr("Preview")}>
      <Row label={tr("Background")} stack>
        <Segmented label={tr("Preview background")} fill options={BACKDROPS.map((b) => ({ id: b.id, label: tr(b.label) }))} value={backdrop} onChange={onBackdrop} />
      </Row>
    </InspectorSection>
  );
}

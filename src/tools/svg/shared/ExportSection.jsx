import { tr } from "../../../i18n/core.js";
import Button from "../../../ui/Button.jsx";
import { InspectorSection, Row } from "../../../ui/InspectorSection.jsx";
import Segmented from "../../../ui/Segmented.jsx";

const SCALES = [
  { id: "1", label: "1×" },
  { id: "2", label: "2×" },
  { id: "4", label: "4×" },
];

/** The inspector's Export section: PNG at 1x, 2x or 4x, and hand-offs to the other modes. `exp` is useExport's result;
 *  sends: [{ id, label, icon }], onSend(id). The accent Download button lives in the top bar, not here. */
export default function ExportSection({ exp, disabled, sends = [], onSend }) {
  return (
    <InspectorSection title={tr("Export")}>
      <Row label={tr("PNG size")}>
        <Segmented label={tr("PNG size")} options={SCALES} value={exp.scale} onChange={exp.setScale} />
      </Row>
      <Button icon="image" disabled={disabled || exp.busy} onClick={() => exp.png()}>
        {exp.busy ? tr("Rendering…") : tr("Download PNG")}
      </Button>
      {sends.map((s) => (
        <Button key={s.id} icon={s.icon} disabled={disabled} onClick={() => onSend(s.id)}>
          {s.label}
        </Button>
      ))}
    </InspectorSection>
  );
}

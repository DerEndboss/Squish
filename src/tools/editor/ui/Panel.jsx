import { tr } from "../../../i18n/core.js";
import { Inspector } from "../../../app/slots.jsx";
import AdjustPanel from "./panels/AdjustPanel.jsx";
import BlurPanel from "./panels/BlurPanel.jsx";
import CropPanel from "./panels/CropPanel.jsx";
import DrawPanel from "./panels/DrawPanel.jsx";
import ExportPanel from "./panels/ExportPanel.jsx";
import FiltersPanel from "./panels/FiltersPanel.jsx";
import MovePanel from "./panels/MovePanel.jsx";
import PickerPanel from "./panels/PickerPanel.jsx";
import RedactPanel from "./panels/RedactPanel.jsx";
import ResizePanel from "./panels/ResizePanel.jsx";
import ShapesPanel from "./panels/ShapesPanel.jsx";
import TextPanel from "./panels/TextPanel.jsx";

const PANELS = {
  move: MovePanel,
  crop: CropPanel,
  resize: ResizePanel,
  adjust: AdjustPanel,
  filters: FiltersPanel,
  blur: BlurPanel,
  redact: RedactPanel,
  draw: DrawPanel,
  shapes: ShapesPanel,
  text: TextPanel,
  picker: PickerPanel,
  export: ExportPanel,
};

/** The inspector for the active tool. The key resets form state when the image size changes. */
export default function Panel({ ed, snap }) {
  const Body = PANELS[snap.tool] || MovePanel;
  return (
    <Inspector>
      <div className="ed-inspector" role="group" aria-label={tr("Tool options")}>
        <Body key={`${snap.tool}-${snap.width}x${snap.height}`} ed={ed} snap={snap} />
      </div>
    </Inspector>
  );
}

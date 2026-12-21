import { tr } from "../../../../i18n/core.js";
import Slider from "../../../../ui/Slider.jsx";
import { isChanged, reset, setParam, apply } from "../../tools/adjust.js";
import { signed } from "../format.js";
import PanelShell, { ApplyBar, CompareButton } from "./PanelShell.jsx";

export default function AdjustPanel({ ed, snap }) {
  const p = ed.s.params;
  const rows = [
    ["exposure", tr("Exposure")],
    ["brightness", tr("Brightness")],
    ["contrast", tr("Contrast")],
    ["saturation", tr("Saturation")],
    ["vibrance", tr("Vibrance")],
    ["warmth", tr("Warmth")],
  ];
  return (
    <PanelShell
      title={tr("Adjust")}
      hint={tr("Move a slider and watch the image. Nothing changes until you apply.")}
      actions={<ApplyBar canApply={isChanged(ed)} onApply={() => apply(ed)} onReset={() => reset(ed)} />}
    >
      {rows.map(([key, label]) => (
        <Slider key={key} label={label} value={p[key]} min={-100} max={100} format={signed} onChange={(v) => setParam(ed, key, v)} />
      ))}
      <CompareButton ed={ed} disabled={!snap.previewing} />
    </PanelShell>
  );
}

import { tr } from "../../../../i18n/core.js";
import Segmented from "../../../../ui/Segmented.jsx";
import Slider from "../../../../ui/Slider.jsx";
import { apply, isChanged, reset, setAmount, setMode } from "../../tools/blur.js";
import PanelShell, { ApplyBar, CompareButton } from "./PanelShell.jsx";

export default function BlurPanel({ ed, snap }) {
  const s = ed.s;
  return (
    <PanelShell
      title={tr("Blur and sharpen")}
      hint={tr("Soften the whole image, or bring out fine detail.")}
      actions={<ApplyBar canApply={isChanged(ed)} onApply={() => apply(ed)} onReset={() => reset(ed)} />}
    >
      <Segmented
        fill
        label={tr("Effect")}
        options={[
          { id: "blur", label: tr("Blur") },
          { id: "sharpen", label: tr("Sharpen") },
        ]}
        value={s.mode}
        onChange={(m) => setMode(ed, m)}
      />
      <Slider label={tr("Amount")} value={s.amount} min={0} max={100} format={(v) => `${v}`} onChange={(v) => setAmount(ed, v)} />
      <CompareButton ed={ed} disabled={!snap.previewing} />
    </PanelShell>
  );
}

import { tr } from "../../../../i18n/core.js";
import Segmented from "../../../../ui/Segmented.jsx";
import Slider from "../../../../ui/Slider.jsx";
import { apply, isChanged, reset, setOption } from "../../tools/redact.js";
import ColorField from "../ColorField.jsx";
import PanelShell, { ApplyBar } from "./PanelShell.jsx";

export default function RedactPanel({ ed }) {
  const s = ed.s;
  const hint = s.rect ? tr("Drag the box to move it, or its corners to resize. Draw again to start over.") : tr("Drag on the image to draw a box over a face, a plate or a name.");
  return (
    <PanelShell
      title={tr("Hide a region")}
      hint={hint}
      actions={<ApplyBar canApply={isChanged(ed)} onApply={() => apply(ed)} onReset={() => reset(ed)} applyLabel={tr("Hide it")} />}
    >
      <Segmented
        fill
        label={tr("How to hide")}
        options={[
          { id: "pixelate", label: tr("Pixelate") },
          { id: "blur", label: tr("Blur") },
          { id: "fill", label: tr("Cover") },
        ]}
        value={s.mode}
        onChange={(mode) => setOption(ed, { mode })}
      />
      {s.mode === "fill" ? (
        <ColorField label={tr("Cover color")} value={s.color} onChange={(color) => setOption(ed, { color })} />
      ) : (
        <Slider label={tr("Strength")} value={s.strength} min={5} max={100} format={(v) => `${v}%`} onChange={(strength) => setOption(ed, { strength })} />
      )}
      <p className="ed-hint">{tr("The hidden pixels are gone for good once you export. Undo works until then.")}</p>
    </PanelShell>
  );
}

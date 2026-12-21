import { fixed, tr } from "../../../../i18n/core.js";
import Slider from "../../../../ui/Slider.jsx";
import { rotate90, flip } from "../../core/transform.js";
import { ASPECTS, apply, changed, reset, setAngle, setAspect, setSize, swapOrientation } from "../../tools/crop.js";
import ToolButton from "../ToolButton.jsx";
import PanelShell, { ApplyBar } from "./PanelShell.jsx";

function SizeInput({ label, value, onChange }) {
  return (
    <label className="ed-num-field">
      <span>{label}</span>
      <input className="input num" type="number" inputMode="numeric" min="1" step="1" value={Math.round(value)} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Transforms({ ed }) {
  const items = [
    { icon: "rotateLeft", label: tr("Rotate left"), run: () => rotate90(ed, -1) },
    { icon: "rotateRight", label: tr("Rotate right"), run: () => rotate90(ed, 1) },
    { icon: "flipH", label: tr("Flip horizontal"), run: () => flip(ed, "h") },
    { icon: "flipV", label: tr("Flip vertical"), run: () => flip(ed, "v") },
  ];
  return (
    <div className="ed-grid">
      {items.map((it) => (
        <ToolButton key={it.icon} icon={it.icon} title={it.label} onClick={it.run}>
          {it.label}
        </ToolButton>
      ))}
    </div>
  );
}

export default function CropPanel({ ed }) {
  const s = ed.s;
  return (
    <PanelShell
      title={tr("Crop and rotate")}
      hint={tr("Drag the corners or the box. Pick a shape, or straighten a tilted horizon.")}
      actions={<ApplyBar canApply={changed(ed)} onApply={() => apply(ed)} onReset={() => reset(ed)} applyLabel={tr("Crop")} />}
    >
      <div className="field">
        <div className="field-label">{tr("Shape")}</div>
        <div className="ed-grid ed-grid-3" role="group" aria-label={tr("Crop shape")}>
          {ASPECTS.map((a) => (
            <button key={a.id} type="button" className="btn btn-secondary num" aria-pressed={s.aspect === a.id} onClick={() => setAspect(ed, a.id)}>
              {a.id === "free" ? tr("Free") : a.id}
            </button>
          ))}
          <ToolButton icon="swap" className="ed-span-all" title={tr("Swap width and height")} onClick={() => swapOrientation(ed)}>
            {tr("Swap")}
          </ToolButton>
        </div>
      </div>
      <div className="ed-two">
        <SizeInput label={tr("Width")} value={s.rect.w} onChange={(v) => setSize(ed, "w", v)} />
        <SizeInput label={tr("Height")} value={s.rect.h} onChange={(v) => setSize(ed, "h", v)} />
      </div>
      <Slider label={tr("Straighten")} value={s.angle} min={-45} max={45} step={0.1} format={(v) => `${fixed(v, 1)}°`} onChange={(v) => setAngle(ed, v)} />
      <div className="field">
        <div className="field-label">{tr("Rotate and flip")}</div>
        <Transforms ed={ed} />
      </div>
    </PanelShell>
  );
}

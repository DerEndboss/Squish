import { msg, tr } from "../../../../i18n/core.js";
import Button from "../../../../ui/Button.jsx";
import Slider from "../../../../ui/Slider.jsx";
import Switch from "../../../../ui/Switch.jsx";
import { SHAPE_KINDS } from "../../lib/annotate.js";
import { addAtCenter, apply, remove, selectedObject, setColor, setShape } from "../../tools/annotate.js";
import ColorField from "../ColorField.jsx";
import ToolIcon from "../icons.jsx";
import PanelShell, { ApplyBar } from "./PanelShell.jsx";

const KIND_LABELS = { rect: msg("Rectangle"), ellipse: msg("Ellipse"), line: msg("Line"), arrow: msg("Arrow") };

export default function ShapesPanel({ ed }) {
  const p = ed.prefs;
  const s = ed.s;
  const sel = selectedObject(ed);
  const hasFill = Boolean(p.shape.fill);
  const closed = p.shape.kind === "rect" || p.shape.kind === "ellipse";
  return (
    <PanelShell
      title={tr("Shapes")}
      hint={tr("Drag on the image to draw. Click a shape to move or resize it. Shift keeps it square or straight.")}
      actions={
        <>
          <ApplyBar canApply={s.objects.length > 0} onApply={() => apply(ed)} />
          <Button variant="ghost" icon="trash" disabled={!sel} onClick={() => remove(ed)}>
            {tr("Delete")}
          </Button>
        </>
      }
    >
      <div className="field">
        <div className="field-label">{tr("Shape")}</div>
        <div className="ed-row" role="group" aria-label={tr("Shape")}>
          {SHAPE_KINDS.map((k) => (
            <button key={k} type="button" className="btn btn-secondary btn-icon" aria-pressed={p.shape.kind === k} aria-label={tr(KIND_LABELS[k])} title={tr(KIND_LABELS[k])} onClick={() => setShape(ed, { kind: k })}>
              <ToolIcon name={k} size={18} />
            </button>
          ))}
        </div>
      </div>
      <ColorField label={closed ? tr("Outline color") : tr("Color")} value={p.color} onChange={(c) => setColor(ed, c)} />
      <Slider label={tr("Line width")} value={p.shape.width} min={closed ? 0 : 1} max={60} format={(v) => `${v} px`} onChange={(width) => setShape(ed, { width })} />
      {closed ? (
        <>
          <Switch label={tr("Fill the shape")} checked={hasFill} onChange={(on) => setShape(ed, { fill: on ? p.color : null })} />
          {hasFill ? <ColorField label={tr("Fill color")} value={p.shape.fill} onChange={(fill) => setShape(ed, { fill })} /> : null}
        </>
      ) : null}
      <Button variant="secondary" className="ed-self-start" icon="plus" onClick={() => addAtCenter(ed)}>
        {tr("Add to the middle")}
      </Button>
    </PanelShell>
  );
}

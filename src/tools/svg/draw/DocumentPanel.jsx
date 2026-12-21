import { tr } from "../../../i18n/core.js";
import { InspectorSection, Row } from "../../../ui/InspectorSection.jsx";
import Segmented from "../../../ui/Segmented.jsx";
import Switch from "../../../ui/Switch.jsx";
import ExportSection from "../shared/ExportSection.jsx";
import { ARTBOARDS, setArtboard } from "./actions.js";
import { ColorField, NumberField } from "./fields.jsx";
import { docOf, gridFor } from "./store.js";

const BACKDROPS = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

function ArtboardSection({ state, dispatch, backdrop, onBackdrop }) {
  const doc = docOf(state);
  const preset = ARTBOARDS.find((a) => a.w === doc.width && a.h === doc.height)?.id || "custom";
  const resize = (w, h) => {
    dispatch({ type: "commit", doc: setArtboard(doc, w, h) });
    dispatch({ type: "grid", patch: { size: gridFor(w, h) } });
    dispatch({ type: "fit" });
  };
  return (
    <InspectorSection title={tr("Document")}>
      <Row label={tr("Size")}>
        <select
          className="input"
          aria-label={tr("Artboard size")}
          value={preset}
          onChange={(e) => {
            const a = ARTBOARDS.find((x) => x.id === e.target.value);
            if (a) resize(a.w, a.h);
          }}
        >
          {ARTBOARDS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.w} × {a.h}
            </option>
          ))}
          {preset === "custom" ? <option value="custom">{tr("Custom")}</option> : null}
        </select>
      </Row>
      <div className="draw-grid2">
        <NumberField label={tr("W")} value={doc.width} min={1} max={16000} onCommit={(v) => resize(v, doc.height)} />
        <NumberField label={tr("H")} value={doc.height} min={1} max={16000} onCommit={(v) => resize(doc.width, v)} />
      </div>
      <ColorField label={tr("Background")} value={doc.background || "none"} onChange={(v) => dispatch({ type: "commit", doc: { ...doc, background: v } })} />
      <Row label={tr("Preview background")} stack>
        <Segmented label={tr("Preview background")} fill options={BACKDROPS.map((b) => ({ id: b.id, label: tr(b.label) }))} value={backdrop} onChange={onBackdrop} />
      </Row>
    </InspectorSection>
  );
}

/** What the inspector shows with nothing selected: the document, the grid, the colors of the next shape and export. */
export default function DocumentPanel({ state, dispatch, exp, onOptimize, backdrop, onBackdrop }) {
  const grid = state.grid;
  const d = state.defaults;
  return (
    <>
      <ArtboardSection state={state} dispatch={dispatch} backdrop={backdrop} onBackdrop={onBackdrop} />
      <InspectorSection title={tr("Grid")}>
        <Switch label={tr("Show the grid")} checked={grid.show} onChange={(on) => dispatch({ type: "grid", patch: { show: on } })} />
        <Switch label={tr("Snap to the grid")} checked={grid.snap} onChange={(on) => dispatch({ type: "grid", patch: { snap: on } })} />
        <NumberField label={tr("Grid size")} value={grid.size} min={0.5} onCommit={(v) => dispatch({ type: "grid", patch: { size: v } })} />
      </InspectorSection>
      <InspectorSection title={tr("Next shape")}>
        <p className="field-hint">{tr("New shapes start with these colors. Select a shape to change it instead.")}</p>
        <ColorField label={tr("Fill")} value={d.fill} onChange={(v) => dispatch({ type: "defaults", patch: { fill: v } })} />
        <ColorField label={tr("Stroke")} value={d.stroke} onChange={(v) => dispatch({ type: "defaults", patch: { stroke: v } })} />
        <NumberField label={tr("Stroke width")} value={d.sw} min={0} step={0.5} onCommit={(v) => dispatch({ type: "defaults", patch: { sw: v } })} />
      </InspectorSection>
      <ExportSection exp={exp} sends={[{ id: "optimize", label: tr("Shrink in Optimize"), icon: "zip" }]} onSend={onOptimize} />
    </>
  );
}

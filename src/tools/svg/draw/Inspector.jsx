import { msg, tr } from "../../../i18n/core.js";
import { InspectorSection, Row } from "../../../ui/InspectorSection.jsx";
import Segmented from "../../../ui/Segmented.jsx";
import Slider from "../../../ui/Slider.jsx";
import Switch from "../../../ui/Switch.jsx";
import { FONTS, findNode } from "../doc/shapes.js";
import { ToolButton } from "../shared/ui.jsx";
import { dashKind, dashPreset, firstLeaf, readBox, setBox, setNodeProps, setPolygon, setRadius, setRotationOf, setStyle } from "./actions.js";
import DocumentPanel from "./DocumentPanel.jsx";
import { ColorField, NumberField } from "./fields.jsx";
import { docOf } from "./store.js";

// ---------- helpers ----------

function leavesOf(nodes) {
  const out = [];
  const visit = (n) => (n.type === "group" ? n.children.forEach(visit) : n.type !== "raw" ? out.push(n) : undefined);
  nodes.forEach(visit);
  return out;
}

/** The shared value of a property, or "mixed" when the nodes disagree. */
function shared(nodes, key, fallback) {
  const values = leavesOf(nodes).map((n) => n[key] ?? fallback);
  if (!values.length) return fallback;
  return values.every((v) => v === values[0]) ? values[0] : "mixed";
}

/** Live edits that become one undo step when the control is released. */
function useGesture(dispatch) {
  return {
    live: (doc) => dispatch({ type: "live", doc }),
    end: () => dispatch({ type: "end" }),
  };
}

/** Wraps a slider so dragging it is one undo step: the gesture ends when the pointer or key is released. */
function Gesture({ end, children }) {
  return (
    <div onPointerUp={end} onKeyUp={end} onBlur={end}>
      {children}
    </div>
  );
}

const translated = (list) => list.map((o) => ({ id: o.id, label: tr(o.label) }));

// ---------- arrange: icon buttons in even rows ----------

function IconRow({ items, label }) {
  return (
    <div className="draw-iconrow" role="group" aria-label={label} style={{ "--cols": items.length }}>
      {items.map((it) => (
        <ToolButton key={it.id} tip={false} icon={it.icon} label={it.label} disabled={it.disabled} onClick={it.onClick} />
      ))}
    </div>
  );
}

function ArrangeSection({ nodes, cmds }) {
  const many = nodes.length > 1;
  const group = nodes.length === 1 && nodes[0].type === "group";
  return (
    <InspectorSection title={tr("Arrange")}>
      <IconRow
        label={tr("Align")}
        items={[
          { id: "l", icon: "alignleft", label: tr("Align left"), onClick: () => cmds.align("left") },
          { id: "c", icon: "alignhcenter", label: tr("Align horizontal centers"), onClick: () => cmds.align("hcenter") },
          { id: "r", icon: "alignright", label: tr("Align right"), onClick: () => cmds.align("right") },
          { id: "t", icon: "aligntop", label: tr("Align top"), onClick: () => cmds.align("top") },
          { id: "m", icon: "alignvcenter", label: tr("Align vertical centers"), onClick: () => cmds.align("vcenter") },
          { id: "b", icon: "alignbottom", label: tr("Align bottom"), onClick: () => cmds.align("bottom") },
        ]}
      />
      <IconRow
        label={tr("Distribute and flip")}
        items={[
          { id: "dh", icon: "disth", label: tr("Distribute horizontally"), disabled: nodes.length < 3, onClick: () => cmds.distribute("h") },
          { id: "dv", icon: "distv", label: tr("Distribute vertically"), disabled: nodes.length < 3, onClick: () => cmds.distribute("v") },
          { id: "fh", icon: "flipx", label: tr("Flip horizontally"), onClick: () => cmds.flip("x") },
          { id: "fv", icon: "flipy", label: tr("Flip vertically"), onClick: () => cmds.flip("y") },
        ]}
      />
      <IconRow
        label={tr("Order")}
        items={[
          { id: "o1", icon: "front", label: tr("Bring to front"), onClick: () => cmds.order("front") },
          { id: "o2", icon: "forward", label: tr("Bring forward"), onClick: () => cmds.order("forward") },
          { id: "o3", icon: "backward", label: tr("Send backward"), onClick: () => cmds.order("backward") },
          { id: "o4", icon: "back", label: tr("Send to back"), onClick: () => cmds.order("back") },
        ]}
      />
      <IconRow
        label={tr("Actions")}
        items={[
          { id: "g", icon: "group", label: tr("Group"), disabled: !many, onClick: cmds.group },
          { id: "u", icon: "ungroup", label: tr("Ungroup"), disabled: !group, onClick: cmds.ungroup },
          { id: "d", icon: "copy", label: tr("Duplicate"), onClick: cmds.duplicate },
          { id: "x", icon: "trash", label: tr("Delete"), onClick: cmds.remove },
        ]}
      />
    </InspectorSection>
  );
}

// ---------- position, fill, stroke ----------

function BoxSection({ nodes, doc, dispatch }) {
  const ids = nodes.map((n) => n.id);
  const box = readBox(nodes);
  if (!box) return null;
  const edit = (patch) => dispatch({ type: "commit", doc: setBox(doc, ids, patch) });
  return (
    <InspectorSection title={tr("Position and size")}>
      <div className="draw-grid2">
        <NumberField label="X" value={box.x} onCommit={(v) => edit({ x: v })} />
        <NumberField label="Y" value={box.y} onCommit={(v) => edit({ y: v })} />
        <NumberField label={tr("W")} value={box.w} min={0.01} onCommit={(v) => edit({ w: v })} />
        <NumberField label={tr("H")} value={box.h} min={0.01} onCommit={(v) => edit({ h: v })} />
        {box.rot !== null ? <NumberField label={tr("Angle")} value={box.rot} suffix="°" onCommit={(v) => dispatch({ type: "commit", doc: setRotationOf(doc, ids[0], v) })} /> : null}
      </div>
    </InspectorSection>
  );
}

const FONT_NAMES = { sans: msg("Sans"), serif: msg("Serif"), mono: msg("Monospace"), display: msg("Display"), script: msg("Script") };

const CAPS = [
  { id: "butt", label: msg("Flat") },
  { id: "round", label: msg("Round") },
  { id: "square", label: msg("Square") },
];
const JOINS = [
  { id: "miter", label: msg("Sharp") },
  { id: "round", label: msg("Round") },
  { id: "bevel", label: msg("Bevel") },
];
const DASHES = [
  { id: "solid", label: msg("Solid") },
  { id: "dashed", label: msg("Dashed") },
  { id: "dotted", label: msg("Dotted") },
];

function Choice({ label, options, value, onChange }) {
  return (
    <Row label={label} stack>
      <Segmented label={label} fill options={options} value={value} onChange={onChange} />
    </Row>
  );
}

function FillSection({ nodes, doc, dispatch }) {
  const ids = nodes.map((n) => n.id);
  const { live, end } = useGesture(dispatch);
  const opacity = nodes.length === 1 ? nodes[0].opacity ?? 1 : shared(nodes, "opacity", 1);
  return (
    <InspectorSection title={tr("Fill")}>
      <ColorField bare label={tr("Fill")} value={shared(nodes, "fill", "none")} onChange={(v) => dispatch({ type: "commit", doc: setStyle(doc, ids, { fill: v }) })} />
      <Gesture end={end}>
        <Slider label={tr("Opacity")} value={Math.round(opacity === "mixed" ? 100 : opacity * 100)} min={0} max={100} onChange={(v) => live(setStyle(doc, ids, { opacity: v / 100 }))} format={(v) => `${v}%`} />
      </Gesture>
    </InspectorSection>
  );
}

function StrokeSection({ nodes, doc, dispatch }) {
  const ids = nodes.map((n) => n.id);
  const { live, end } = useGesture(dispatch);
  const paint = (patch) => dispatch({ type: "commit", doc: setStyle(doc, ids, patch) });
  const stroke = shared(nodes, "stroke", "none");
  const sw = shared(nodes, "sw", 1);
  const width = sw === "mixed" ? 2 : sw;
  const dash = shared(nodes, "dash", "");
  const newStroke = (v) => paint({ stroke: v, ...(v !== "none" && stroke === "none" ? { sw: Math.max(1, width) } : {}) });
  return (
    <InspectorSection title={tr("Stroke")}>
      <ColorField bare label={tr("Stroke")} value={stroke} onChange={newStroke} />
      {stroke !== "none" ? (
        <>
          <Gesture end={end}>
            <Slider label={tr("Stroke width")} value={width} min={0} max={48} step={0.5} onChange={(v) => live(setStyle(doc, ids, { sw: v }))} />
          </Gesture>
          <Choice label={tr("Line ends")} options={translated(CAPS)} value={shared(nodes, "cap", "butt")} onChange={(v) => paint({ cap: v })} />
          <Choice label={tr("Corners")} options={translated(JOINS)} value={shared(nodes, "join", "miter")} onChange={(v) => paint({ join: v })} />
          <Choice label={tr("Dashes")} options={translated(DASHES)} value={dash === "mixed" ? "" : dashKind(dash)} onChange={(v) => paint(dashPreset(v, width))} />
        </>
      ) : null}
    </InspectorSection>
  );
}

// ---------- shape and text ----------

function ShapeSection({ nodes, doc, dispatch }) {
  const { live, end } = useGesture(dispatch);
  const one = nodes.length === 1 ? nodes[0] : null;
  if (!one) return null;
  const max = one.type === "rect" ? Math.round(Math.min(one.w, one.h) / 2) : 0;
  const commitPoly = (poly) => dispatch({ type: "commit", doc: setPolygon(doc, one.id, poly) });
  return (
    <>
      {one.type === "rect" ? (
        <InspectorSection title={tr("Shape")}>
          <Gesture end={end}>
            <Slider label={tr("Corner radius")} value={Math.min(one.rx, max)} min={0} max={Math.max(1, max)} onChange={(v) => live(setRadius(doc, [one.id], v))} />
          </Gesture>
        </InspectorSection>
      ) : null}
      {one.poly ? (
        <InspectorSection title={tr("Polygon and star")}>
          <Gesture end={end}>
            <Slider label={tr("Points")} value={one.poly.sides} min={3} max={16} onChange={(v) => live(setPolygon(doc, one.id, { ...one.poly, sides: v }))} />
          </Gesture>
          <Switch label={tr("Star shape")} checked={one.poly.inner !== null} onChange={(on) => commitPoly({ ...one.poly, inner: on ? 0.5 : null })} />
          {one.poly.inner !== null ? (
            <Gesture end={end}>
              <Slider label={tr("Star depth")} value={Math.round((1 - one.poly.inner) * 100)} min={10} max={90} onChange={(v) => live(setPolygon(doc, one.id, { ...one.poly, inner: 1 - v / 100 }))} format={(v) => `${v}%`} />
            </Gesture>
          ) : null}
        </InspectorSection>
      ) : null}
    </>
  );
}

const ANCHORS = [
  { id: "start", label: msg("Left") },
  { id: "middle", label: msg("Center") },
  { id: "end", label: msg("Right") },
];

const WEIGHTS = [
  { id: 400, label: msg("Regular") },
  { id: 600, label: msg("Semibold") },
  { id: 700, label: msg("Bold") },
  { id: 900, label: msg("Black") },
];

function TextSection({ nodes, doc, dispatch }) {
  const one = nodes.length === 1 && nodes[0].type === "text" ? nodes[0] : null;
  const { live, end } = useGesture(dispatch);
  if (!one) return null;
  const set = (patch) => dispatch({ type: "commit", doc: setNodeProps(doc, [one.id], patch) });
  const family = FONTS.find((f) => f.stack === one.font)?.id || "custom";
  return (
    <InspectorSection title={tr("Text")}>
      <label className="field">
        <span className="field-label">{tr("Content")}</span>
        <textarea data-text-content="" className="input" value={one.text} rows={2} onChange={(e) => live(setNodeProps(doc, [one.id], { text: e.target.value }))} onBlur={end} />
      </label>
      <label className="field">
        <span className="field-label">{tr("Font")}</span>
        <select className="input" value={family} onChange={(e) => set({ font: FONTS.find((f) => f.id === e.target.value)?.stack || one.font })}>
          {FONTS.map((f) => (
            <option key={f.id} value={f.id}>
              {tr(FONT_NAMES[f.id])}
            </option>
          ))}
          {family === "custom" ? <option value="custom">{one.font.split(",")[0].replace(/["']/g, "")}</option> : null}
        </select>
      </label>
      <div className="draw-grid2">
        <NumberField label={tr("Size")} value={one.size} min={1} onCommit={(v) => set({ size: v })} />
        <label className="field">
          <span className="field-label">{tr("Weight")}</span>
          <select className="input" value={WEIGHTS.some((w) => w.id === one.weight) ? one.weight : 400} onChange={(e) => set({ weight: Number(e.target.value) })}>
            {WEIGHTS.map((w) => (
              <option key={w.id} value={w.id}>
                {tr(w.label)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Choice label={tr("Alignment")} options={translated(ANCHORS)} value={one.anchor} onChange={(v) => set({ anchor: v })} />
    </InspectorSection>
  );
}

/** Properties of the selection, or the document settings when nothing is selected. */
export default function Properties({ state, dispatch, cmds, exp, onOptimize, onBackdrop, backdrop }) {
  const doc = docOf(state);
  const nodes = state.sel.map((id) => findNode(doc.nodes, id)).filter(Boolean);
  if (!nodes.length) return <DocumentPanel state={state} dispatch={dispatch} exp={exp} onOptimize={onOptimize} backdrop={backdrop} onBackdrop={onBackdrop} />;
  const paintable = Boolean(firstLeaf(nodes[0]));
  return (
    <>
      <TextSection nodes={nodes} doc={doc} dispatch={dispatch} />
      {paintable ? <FillSection nodes={nodes} doc={doc} dispatch={dispatch} /> : null}
      {paintable ? <StrokeSection nodes={nodes} doc={doc} dispatch={dispatch} /> : null}
      <BoxSection nodes={nodes} doc={doc} dispatch={dispatch} />
      <ShapeSection nodes={nodes} doc={doc} dispatch={dispatch} />
      <ArrangeSection nodes={nodes} cmds={cmds} />
    </>
  );
}

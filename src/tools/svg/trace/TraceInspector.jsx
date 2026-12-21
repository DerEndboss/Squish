import { tr, num } from "../../../i18n/core.js";
import { formatDimensions } from "../../../engine/format.js";
import { Inspector } from "../../../app/slots.jsx";
import { InspectorSection, Row } from "../../../ui/InspectorSection.jsx";
import Slider from "../../../ui/Slider.jsx";
import Switch from "../../../ui/Switch.jsx";
import WeightBar from "../../../ui/WeightBar.jsx";
import ExportSection from "../shared/ExportSection.jsx";
import PreviewSection from "../shared/PreviewSection.jsx";
import { svgUrl } from "../shared/media.js";
import { PRESETS, presetParams } from "./params.js";

/** The style presets as compact tiles with a small live preview; the chosen one takes a 2px accent ring. */
function PresetTiles({ value, onChange, thumbs, empty }) {
  return (
    <div role="radiogroup" aria-label={tr("Style")} className="svg-presets">
      {PRESETS.map((p) => (
        <label key={p.id} className="svg-preset" title={tr(p.note)}>
          <input type="radio" name="trace-preset" checked={value === p.id} onChange={() => onChange(p.id)} />
          <span className="svg-preset-card">
            <span className="svg-preset-thumb" data-ready={thumbs[p.id] ? "true" : empty ? "empty" : "false"}>
              {thumbs[p.id] ? <img src={svgUrl(thumbs[p.id])} alt="" draggable="false" /> : null}
            </span>
            <span className="svg-preset-name">{tr(p.label)}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

function Options({ params, set }) {
  const fixedPalette = params.preset === "lineart";
  return (
    <>
      <Slider label={tr("Colors")} value={params.colors} min={2} max={64} onChange={(v) => set({ colors: v })} disabled={fixedPalette} />
      {fixedPalette ? <p className="field-hint">{tr("Black and white uses exactly two colors.")}</p> : null}
      <Slider label={tr("Detail")} value={params.detail} min={0} max={100} onChange={(v) => set({ detail: v })} format={(v) => `${v}%`} />
      <Slider label={tr("Ignore small specks")} value={params.speckle} min={0} max={60} onChange={(v) => set({ speckle: v })} />
      <Slider label={tr("Smooth before tracing")} value={params.blur} min={0} max={5} onChange={(v) => set({ blur: v })} />
      <Switch label={tr("Outlines instead of fills")} checked={params.mode === "stroke"} onChange={(on) => set({ mode: on ? "stroke" : "fill" })} />
      <Switch label={tr("Keep sharp corners")} checked={params.corners} onChange={(on) => set({ corners: on })} />
      <Switch label={tr("Remove the background")} hint={tr("Drops the color found in the corners, so the SVG is transparent there.")} checked={params.removeBg} onChange={(on) => set({ removeBg: on })} />
    </>
  );
}

function Fact({ label, children }) {
  return (
    <Row label={label}>
      <span className="num">{children}</span>
    </Row>
  );
}

/** The measured facts of the current trace, and the original raster against the SVG as a weight bar. */
function Output({ source, shown, working, svgBytes }) {
  const status = working ? (shown ? tr("Updating the preview…") : tr("Tracing your image…")) : "";
  return (
    <InspectorSection title={tr("Output")}>
      {shown ? (
        <>
          <WeightBar before={source.file.size} after={svgBytes} label={tr("Original image to SVG")} />
          <Fact label={tr("Dimensions")}>{formatDimensions(shown.width, shown.height)}</Fact>
          <Fact label={tr("Paths")}>{num(shown.paths)}</Fact>
          <Fact label={tr("Path points")}>{num(shown.nodes)}</Fact>
          <Fact label={tr("Colors")}>{num(shown.colors)}</Fact>
          {shown.scaled ? (
            <p className="field-hint">
              {tr("Large image: traced at {w} × {h} px to stay fast. The SVG keeps the full size of {fw} × {fh}.", {
                w: shown.tracedWidth,
                h: shown.tracedHeight,
                fw: shown.width,
                fh: shown.height,
              })}
            </p>
          ) : null}
        </>
      ) : null}
      <p className="svg-status" role="status" aria-live="polite">
        {working ? <span className="svg-spinner" aria-hidden="true" /> : null}
        {status}
      </p>
    </InspectorSection>
  );
}

/** The inspector is there before a picture is open, so every style and option can be found by name; what is chosen
 *  then is used for the first picture. Only the measured parts (Output, Preview) wait for a file. */
export default function TraceInspector({ active, source, params, setParams, trace, exp, svgBytes, backdrop, onBackdrop, sends, onSend }) {
  const { result: shown, working, thumbs } = trace;
  const set = (patch) => setParams((p) => ({ ...p, ...patch }));
  return (
    <Inspector active={active && !trace.failure}>
      <InspectorSection title={tr("Style")}>
        <PresetTiles value={params.preset} onChange={(id) => setParams(presetParams(id))} thumbs={thumbs} empty={!source} />
        {source ? null : <p className="field-hint">{tr("Your choices here are used for the image you open.")}</p>}
      </InspectorSection>
      {source ? <Output source={source} shown={shown} working={working} svgBytes={svgBytes} /> : null}
      {source ? <PreviewSection backdrop={backdrop} onBackdrop={onBackdrop} /> : null}
      <InspectorSection title={tr("Tracing options")}>
        <Options params={params} set={set} />
      </InspectorSection>
      <ExportSection exp={exp} disabled={!shown || working} sends={sends} onSend={onSend} />
    </Inspector>
  );
}


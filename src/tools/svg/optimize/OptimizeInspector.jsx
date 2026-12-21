import { Inspector } from "../../../app/slots.jsx";
import { savedPercent } from "../../../engine/format.js";
import { tr } from "../../../i18n/core.js";
import { InspectorSection } from "../../../ui/InspectorSection.jsx";
import Slider from "../../../ui/Slider.jsx";
import Switch from "../../../ui/Switch.jsx";
import WeightBar from "../../../ui/WeightBar.jsx";
import ExportSection from "../shared/ExportSection.jsx";
import PreviewSection from "../shared/PreviewSection.jsx";
import { OPTION_GROUPS, TOGGLES } from "./config.js";
import { savedText } from "./saved.js";

function Result({ before, after, working }) {
  const measured = Number.isFinite(after);
  return (
    <InspectorSection title={tr("Result")}>
      {measured ? <WeightBar before={before} after={after} label={tr("Before and after")} /> : null}
      <p className="svg-status" role="status" aria-live="polite">
        {measured && !working ? savedText(before, after) : tr("Optimizing…")}
      </p>
      {measured && savedPercent(before, after) <= 0 ? <p className="field-hint">{tr("This file is already compact. Try the rounding setting for more.")}</p> : null}
    </InspectorSection>
  );
}

function Toggles({ group, options, set }) {
  return (
    <InspectorSection title={tr(group.title)}>
      {group.ids.map((id) => {
        const t = TOGGLES.find((x) => x.id === id);
        return <Switch key={id} label={tr(t.label)} hint={t.hint ? tr(t.hint) : undefined} checked={options[id]} onChange={(on) => set({ [id]: on })} />;
      })}
    </InspectorSection>
  );
}

function Numbers({ options, set }) {
  return (
    <InspectorSection title={tr("Numbers")}>
      <Switch label={tr("Simplify paths and round numbers")} checked={options.round} onChange={(on) => set({ round: on })} />
      <Slider label={tr("Decimals")} value={options.precision} min={0} max={6} disabled={!options.round} onChange={(v) => set({ precision: v })} />
    </InspectorSection>
  );
}

function OutputOptions({ options, set }) {
  return (
    <InspectorSection title={tr("Output")}>
      <Switch label={tr("Keep the viewBox")} hint={tr("Lets the image scale to any size")} checked={options.keepViewBox} onChange={(on) => set({ keepViewBox: on })} />
      <Switch label={tr("Remove width and height")} hint={tr("The image then fills whatever space it is given")} checked={options.dimensions} onChange={(on) => set({ dimensions: on })} />
      <Switch label={tr("Run several passes")} checked={options.multipass} onChange={(on) => set({ multipass: on })} />
      <Switch label={tr("Readable output")} hint={tr("Adds line breaks and indents")} checked={options.pretty} onChange={(on) => set({ pretty: on })} />
    </InspectorSection>
  );
}

/** Shown before a file is open too, so every switch can be found by name; the choices are used for the first file. Only
 *  the measured Result and the Preview background wait for a file. */
export default function OptimizeInspector({ active, empty, showPreview, backdrop, onBackdrop, before, after, working, options, set, exp, sends, onSend }) {
  return (
    <Inspector active={active}>
      {empty ? null : <Result before={before} after={after} working={working} />}
      {empty || !showPreview ? null : <PreviewSection backdrop={backdrop} onBackdrop={onBackdrop} />}
      {OPTION_GROUPS.map((g) => (
        <Toggles key={g.id} group={g} options={options} set={set} />
      ))}
      <Numbers options={options} set={set} />
      <OutputOptions options={options} set={set} />
      <ExportSection exp={exp} disabled={!Number.isFinite(after) || working} sends={sends} onSend={onSend} />
    </Inspector>
  );
}


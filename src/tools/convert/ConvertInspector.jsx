import { useId } from "react";
import { msg, tr } from "../../i18n/core.js";
import { FORMATS, PNG_MODES, SIZE_PRESETS, usesQuality } from "../../engine/options.js";
import Field from "../../ui/Field.jsx";
import Icon from "../../ui/Icon.jsx";
import { InspectorSection, Row } from "../../ui/InspectorSection.jsx";
import Segmented from "../../ui/Segmented.jsx";
import Slider from "../../ui/Slider.jsx";
import Switch from "../../ui/Switch.jsx";
import { activeFormats, keepHint } from "./labels.js";
import { MAX_SIDE, MIN_SIDE, targetInvalid } from "./settings.js";

const UNIT_OPTIONS = [
  { id: "kB", label: "kB" },
  { id: "MB", label: "MB" },
];
const SIDE_OPTIONS = [{ id: "original", label: msg("Original") }, ...SIZE_PRESETS.filter(Boolean).map((n) => ({ id: String(n), label: n })), { id: "custom", label: msg("Custom…") }];
const SWATCHES = [
  { id: "#ffffff", label: msg("White") },
  { id: "#000000", label: msg("Black") },
];

function PngFields({ settings, set }) {
  if (settings.targetOn) return <Field label={tr("PNG")} hint={tr("With a target size, PNG gets fewer colors until it fits.")} />;
  return (
    <Field label={tr("PNG")}>
      <Segmented
        fill
        label={tr("PNG")}
        options={PNG_MODES.map((m) => ({ id: m.id, label: tr(m.label) }))}
        value={settings.pngMode}
        onChange={(pngMode) => set({ pngMode })}
      />
      {settings.pngMode === "reduce" ? <Slider label={tr("Colors")} value={settings.colors} min={2} max={256} onChange={(colors) => set({ colors })} /> : null}
    </Field>
  );
}

function BackgroundRow({ settings, set }) {
  return (
    <Row label={tr("Transparent areas become")} stack>
      <div className="cv-bg">
        <Segmented label={tr("Transparent areas become")} options={SWATCHES.map((s) => ({ id: s.id, label: tr(s.label) }))} value={settings.background} onChange={(background) => set({ background })} />
        <input className="cv-color" type="color" value={settings.background} onChange={(e) => set({ background: e.target.value })} aria-label={tr("Custom color")} />
      </div>
    </Row>
  );
}

function OutputSection({ settings, set, rows }) {
  const formats = activeFormats(settings, rows);
  const hint = keepHint(settings, rows);
  return (
    <InspectorSection title={tr("Output")}>
      <Field label={tr("Format")} hint={hint}>
        <Segmented
          fill
          className="cv-formats"
          label={tr("Format")}
          options={FORMATS.map((f) => ({ id: f.id, label: f.id === "keep" ? tr(f.label) : f.label }))}
          value={settings.format}
          onChange={(format) => set({ format })}
        />
      </Field>
      {formats.includes("png") ? <PngFields settings={settings} set={set} /> : null}
      {formats.some(usesQuality) && !settings.targetOn ? <Slider label={tr("Quality")} value={settings.quality} min={1} max={100} onChange={(quality) => set({ quality })} /> : null}
      {settings.format === "jpeg" ? <BackgroundRow settings={settings} set={set} /> : null}
    </InspectorSection>
  );
}

function LongestSide({ settings, set }) {
  const id = useId();
  const custom = useId();
  return (
    <>
      <Row label={tr("Longest side")} htmlFor={id}>
        <span className="cv-select">
          <select id={id} className="input" value={settings.size} onChange={(e) => set({ size: e.target.value })}>
            {SIDE_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {typeof o.label === "number" ? tr("{n} px", { n: o.label }) : tr(o.label)}
              </option>
            ))}
          </select>
        </span>
      </Row>
      {settings.size === "custom" ? (
        <Row label={tr("Pixels")} htmlFor={custom}>
          <input
            id={custom}
            className="input num"
            type="number"
            inputMode="numeric"
            min={MIN_SIDE}
            max={MAX_SIDE}
            step={1}
            value={settings.customSide}
            onChange={(e) => set({ customSide: e.target.value === "" ? "" : Number(e.target.value) })}
          />
        </Row>
      ) : null}
    </>
  );
}

function TargetSize({ settings, set }) {
  const id = useId();
  const bad = targetInvalid(settings);
  return (
    <>
      <Switch label={tr("Target file size")} hint={tr("Finds the best quality that fits")} checked={settings.targetOn} onChange={(targetOn) => set({ targetOn })} />
      {settings.targetOn ? (
        <>
          <Row label={tr("Largest file size")} htmlFor={id}>
            <input
              id={id}
              className="input num cv-target"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={settings.targetValue}
              onChange={(e) => set({ targetValue: e.target.value })}
              aria-invalid={bad || undefined}
              aria-describedby={bad ? `${id}-error` : undefined}
            />
            <Segmented label={tr("Unit")} options={UNIT_OPTIONS} value={settings.targetUnit} onChange={(targetUnit) => set({ targetUnit })} />
          </Row>
          {bad ? (
            <p className="cv-error" id={`${id}-error`} role="alert">
              {tr("Enter a size of at least 1 kB.")}
            </p>
          ) : null}
        </>
      ) : null}
    </>
  );
}

/** The settings of every file in the list, as three titled sections (Output, Size, Metadata). */
export default function ConvertInspector({ settings, set, rows }) {
  return (
    <div className="cv-insp">
      <OutputSection settings={settings} set={set} rows={rows} />
      <InspectorSection title={tr("Size")}>
        <LongestSide settings={settings} set={set} />
        <TargetSize settings={settings} set={set} />
      </InspectorSection>
      <InspectorSection title={tr("Metadata")}>
        <p className="cv-meta-note">
          <Icon name="lock" size={16} />
          <span>{tr("Location and camera details are always removed.")}</span>
        </p>
      </InspectorSection>
    </div>
  );
}

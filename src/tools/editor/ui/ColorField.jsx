import { useId, useState } from "react";
import { tr } from "../../../i18n/core.js";
import { SWATCHES, normalizeHex } from "../lib/colors.js";

/** A colour picker: swatches, the native colour input and a hex field. */
export default function ColorField({ label, value, onChange, allowNone = false, none = false, onNone }) {
  const id = useId();
  const [draft, setDraft] = useState(null);
  const shown = draft ?? value;

  function commit(text) {
    const hex = normalizeHex(text);
    if (hex) onChange(hex);
    setDraft(null);
  }

  return (
    <div className="field ed-color">
      <div className="field-label" id={`${id}-l`}>
        {label}
      </div>
      <div className="ed-swatches" role="group" aria-labelledby={`${id}-l`}>
        {allowNone ? (
          <button type="button" className="ed-swatch ed-swatch-none" aria-pressed={none} aria-label={tr("No color")} title={tr("No color")} onClick={onNone} />
        ) : null}
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            className="ed-swatch"
            style={{ "--swatch": c }}
            aria-pressed={!none && value.toLowerCase() === c}
            aria-label={c}
            title={c}
            onClick={() => onChange(c)}
          />
        ))}
      </div>
      <div className="ed-color-row">
        <input className="ed-native-color" type="color" aria-label={tr("Pick a color")} value={value} onChange={(e) => onChange(e.target.value)} />
        <input
          className="input ed-hex num"
          aria-label={tr("Hex color")}
          value={shown}
          spellCheck="false"
          autoCapitalize="off"
          maxLength={7}
          onChange={(e) => {
            setDraft(e.target.value);
            if (normalizeHex(e.target.value)) onChange(normalizeHex(e.target.value));
          }}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && commit(e.currentTarget.value)}
        />
      </div>
    </div>
  );
}

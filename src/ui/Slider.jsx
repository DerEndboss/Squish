import { useId } from "react";
import { fillSpan } from "./fillSpan.js";

/** Labelled range input with its value on the right. `format` turns the number into display text. */
export default function Slider({ label, value, min, max, step = 1, onChange, format = (v) => String(v), disabled }) {
  const id = useId();
  const { from, to } = fillSpan(value, min, max);
  return (
    <div className="slider">
      <div className="slider-head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="num">
          {format(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{ "--from": `${from}%`, "--to": `${to}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

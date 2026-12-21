import { useId } from "react";

/** A radio group drawn as a bordered track with the chosen segment raised. options: [{ id, label }]. Arrow keys move
 *  the choice (native radios). `fill` stretches it to the width of its container (inspector rows). */
export default function Segmented({ label, options, value, onChange, className = "", fill = false }) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={`seg${fill ? " seg--fill" : ""} ${className}`.trim()}>
      {options.map((o) => (
        <label key={o.id} className="seg-item">
          <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} />
          <span>{o.label}</span>
        </label>
      ))}
    </div>
  );
}

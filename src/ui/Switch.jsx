/** An on/off toggle with a visible label. */
export default function Switch({ label, checked, onChange, hint }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch-track" aria-hidden="true" />
      <span className="switch-text">
        {label}
        {hint ? <small>{hint}</small> : null}
      </span>
    </label>
  );
}

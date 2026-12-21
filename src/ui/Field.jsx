/** A labelled control group inside a settings panel. */
export default function Field({ label, children, hint }) {
  return (
    <div className="field">
      <div className="field-label">{label}</div>
      {children}
      {hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}

import { formatBytes, formatPercent, savedPercent } from "../engine/format.js";
import { tr } from "../i18n/core.js";
import "./weight.css";

/** The Squish signature: file weight drawn as a bar that gets squeezed. The full track is the original, the accent bar
 *  is the result, scaled with a transform (never width). `size` is "sm" (table rows, status bar) or "md" (inspector,
 *  summary strip). Shows the measured numbers only; a result that grew shows a danger-coloured overshoot marker. */
export default function WeightBar({ before, after, size = "md", label }) {
  if (!Number.isFinite(before) || !Number.isFinite(after) || before <= 0) return null;
  const pct = savedPercent(before, after);
  const ratio = Math.max(0.02, Math.min(1, after / before));
  const grew = after > before;
  const text = tr("{before} to {after}", { before: formatBytes(before), after: formatBytes(after) });
  return (
    <div className={`weight weight--${size}${grew ? " weight--grew" : ""}`} role="img" aria-label={label ? `${label}: ${text}` : text}>
      <div className="weight-track" aria-hidden="true">
        <span className="weight-fill" style={{ "--weight": ratio }} />
      </div>
      <div className="weight-meta" aria-hidden="true">
        <span className="weight-sizes">
          <span className="weight-before">{formatBytes(before)}</span>
          <span className="weight-arrow">→</span>
          <span className="weight-after">{formatBytes(after)}</span>
        </span>
        <span className="weight-pct">{grew ? `+${formatPercent(-pct)}` : `−${formatPercent(pct)}`}</span>
      </div>
    </div>
  );
}

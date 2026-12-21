import { useState } from "react";
import { num, tr } from "../../../../i18n/core.js";
import Segmented from "../../../../ui/Segmented.jsx";
import Switch from "../../../../ui/Switch.jsx";
import { MAX_PIXELS } from "../../core/load.js";
import { limitPixels, percentDims, resizeFrom } from "../../lib/geometry.js";
import PanelShell, { ApplyBar, Notice } from "./PanelShell.jsx";

const PRESETS = [25, 50, 75, 200];

function Dim({ label, value, onChange }) {
  return (
    <label className="ed-num-field">
      <span>{label}</span>
      <input className="input num" type="number" inputMode="numeric" min="1" step="1" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** The form keeps its own numbers; the panel is re-keyed by the editor whenever the image size changes. */
export default function ResizePanel({ ed, snap }) {
  const [mode, setMode] = useState("px");
  const [lock, setLock] = useState(true);
  const [size, setSize] = useState({ w: snap.width, h: snap.height });
  const [pct, setPct] = useState(100);

  const target = mode === "pct" ? percentDims(snap.width, snap.height, pct) : size;
  const safe = limitPixels(target.w, target.h, MAX_PIXELS);
  const tooBig = safe.w !== target.w || safe.h !== target.h;
  const same = target.w === snap.width && target.h === snap.height;
  const mp = (safe.w * safe.h) / 1e6;

  return (
    <PanelShell
      title={tr("Resize")}
      hint={tr("Change the number of pixels. Shrinking keeps the detail sharp.")}
      actions={<ApplyBar canApply={!same && !tooBig} onApply={() => ed.resizeTo(target.w, target.h)} applyLabel={tr("Resize")} />}
    >
      <Segmented
        fill
        label={tr("Resize by")}
        options={[
          { id: "px", label: tr("Pixels") },
          { id: "pct", label: tr("Percent") },
        ]}
        value={mode}
        onChange={setMode}
      />
      {mode === "px" ? (
        <>
          <div className="ed-two">
            <Dim label={tr("Width")} value={size.w} onChange={(v) => setSize(resizeFrom(snap.width, snap.height, "w", v, lock))} />
            <Dim label={tr("Height")} value={size.h} onChange={(v) => setSize(resizeFrom(snap.width, snap.height, "h", v, lock))} />
          </div>
          <Switch label={tr("Keep the proportions")} checked={lock} onChange={setLock} />
        </>
      ) : (
        <>
          <Dim label={tr("Percent of the original")} value={pct} onChange={(v) => setPct(Math.max(1, Math.min(800, Number(v) || 1)))} />
          <div className="ed-grid ed-grid-4">
            {PRESETS.map((p) => (
              <button key={p} type="button" className="btn btn-secondary num" aria-pressed={pct === p} onClick={() => setPct(p)}>
                {p}%
              </button>
            ))}
          </div>
        </>
      )}
      <p className="ed-result num" aria-live="polite">
        {tr("New size: {w} × {h} px ({mp} MP)", { w: num(safe.w), h: num(safe.h), mp: num(mp, { maximumFractionDigits: 1 }) })}
      </p>
      {tooBig ? <Notice>{tr("That is more pixels than this editor can hold. Choose a smaller size.")}</Notice> : null}
    </PanelShell>
  );
}

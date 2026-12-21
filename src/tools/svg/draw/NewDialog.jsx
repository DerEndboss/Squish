import { useState } from "react";
import { tr } from "../../../i18n/core.js";
import Button from "../../../ui/Button.jsx";
import { Modal } from "../shared/ui.jsx";
import { ARTBOARDS } from "./actions.js";
import { NumberField } from "./fields.jsx";

/** Asks before throwing the current drawing away. Esc and the backdrop cancel. */
export default function NewDialog({ hasWork, onCreate, onCancel }) {
  const [size, setSize] = useState({ w: 512, h: 512 });
  const preset = ARTBOARDS.find((a) => a.w === size.w && a.h === size.h)?.id || "custom";
  return (
    <Modal title={tr("Start a new drawing")} onClose={onCancel}>
      {hasWork ? <p className="muted">{tr("The drawing on the artboard is replaced and cannot be brought back. Download it first if you want to keep it.")}</p> : null}
      <label className="field">
        <span className="field-label">{tr("Artboard size")}</span>
        <select
          className="input"
          value={preset}
          onChange={(e) => {
            const a = ARTBOARDS.find((x) => x.id === e.target.value);
            if (a) setSize({ w: a.w, h: a.h });
          }}
        >
          {ARTBOARDS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.w} × {a.h}
            </option>
          ))}
          {preset === "custom" ? <option value="custom">{tr("Custom")}</option> : null}
        </select>
      </label>
      <div className="draw-grid2">
        <NumberField label={tr("W")} value={size.w} min={1} max={16000} onCommit={(w) => setSize((s) => ({ ...s, w: Math.round(w) }))} />
        <NumberField label={tr("H")} value={size.h} min={1} max={16000} onCommit={(h) => setSize((s) => ({ ...s, h: Math.round(h) }))} />
      </div>
      <div className="svg-modal-actions">
        <Button data-autofocus="" onClick={onCancel}>
          {tr("Keep drawing")}
        </Button>
        <Button variant="primary" onClick={() => onCreate(size.w, size.h)}>
          {hasWork ? tr("Replace it") : tr("Create")}
        </Button>
      </div>
    </Modal>
  );
}

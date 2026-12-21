import { useRef, useState } from "react";
import { msg, num, tr } from "../../../i18n/core.js";
import Mark from "../../../app/Mark.jsx";
import { Inspector } from "../../../app/slots.jsx";
import { sendTo } from "../../../shared/handoff.js";
import Button from "../../../ui/Button.jsx";
import Field from "../../../ui/Field.jsx";
import { InspectorFooter, InspectorSection } from "../../../ui/InspectorSection.jsx";
import Segmented from "../../../ui/Segmented.jsx";
import { checkSize } from "../core/load.js";
import ColorField from "./ColorField.jsx";
import { Notice } from "./panels/PanelShell.jsx";

const PRESETS = [
  { name: msg("Square"), w: 1080, h: 1080 },
  { name: msg("Landscape"), w: 1920, h: 1080 },
  { name: msg("Portrait"), w: 1080, h: 1350 },
  { name: msg("Story"), w: 1080, h: 1920 },
  { name: msg("Social card"), w: 1200, h: 630 },
  { name: msg("Small"), w: 800, h: 600 },
];

/** The inspector of the empty state: start from a blank canvas instead of a file. */
function NewCanvas({ ed, busy }) {
  const [size, setSize] = useState({ w: "1080", h: "1080" });
  const [bg, setBg] = useState("white");
  const [color, setColor] = useState("#ffffff");
  const w = Math.round(Number(size.w));
  const h = Math.round(Number(size.h));
  const problem = w >= 1 && h >= 1 ? checkSize(w, h) : tr("Enter a width and a height.");
  const fill = bg === "transparent" ? null : bg === "white" ? "#ffffff" : color;

  return (
    <div className="ed-inspector">
      <InspectorSection title={tr("Start with a blank canvas")}>
        <div className="ed-presets" role="group" aria-label={tr("Canvas presets")}>
          {PRESETS.map((p) => (
            <button key={p.name} type="button" className="btn btn-secondary btn-sm ed-preset" aria-pressed={size.w === String(p.w) && size.h === String(p.h)} onClick={() => setSize({ w: String(p.w), h: String(p.h) })}>
              <span>{tr(p.name)}</span>
              <span className="num ed-preset-size">{`${num(p.w)} × ${num(p.h)}`}</span>
            </button>
          ))}
        </div>
        <div className="ed-two">
          <label className="ed-num-field">
            <span>{tr("Width")}</span>
            <input className="input num" type="number" inputMode="numeric" min="1" value={size.w} onChange={(e) => setSize({ ...size, w: e.target.value })} />
          </label>
          <label className="ed-num-field">
            <span>{tr("Height")}</span>
            <input className="input num" type="number" inputMode="numeric" min="1" value={size.h} onChange={(e) => setSize({ ...size, h: e.target.value })} />
          </label>
        </div>
        <Field label={tr("Background")}>
          <Segmented
            fill
            label={tr("Background")}
            options={[
              { id: "white", label: tr("White") },
              { id: "transparent", label: tr("Transparent") },
              { id: "color", label: tr("Color") },
            ]}
            value={bg}
            onChange={setBg}
          />
        </Field>
        {bg === "color" ? <ColorField label={tr("Background color")} value={color} onChange={setColor} /> : null}
        {problem ? <Notice>{problem}</Notice> : null}
      </InspectorSection>
      <InspectorFooter>
        <Button variant="secondary" icon="plus" disabled={Boolean(problem) || busy} onClick={() => ed.newBlank(w, h, fill)}>
          {tr("Create canvas")}
        </Button>
      </InspectorFooter>
    </div>
  );
}

function LoadError({ ed, snap }) {
  return (
    <div className="ed-error" role="alert">
      <Notice>{snap.error}</Notice>
      <div className="ed-row ed-wrap">
        {ed.failedFile && ed.errorCode === "too-large" ? (
          <Button variant="secondary" size="sm" icon="convert" onClick={() => sendTo("convert", [ed.failedFile])}>
            {tr("Open in Convert")}
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" onClick={() => ed.dismissError()}>
          {tr("Dismiss")}
        </Button>
      </div>
    </div>
  );
}

/** What you see before an image is open: the calm drop target of the app (the squeeze mark, one sentence, an Open button
 *  and the intake hints), and the blank canvas options in the inspector. Drop and paste are handled by the tool. */
export default function EmptyState({ ed, snap, dragging, onFiles }) {
  const input = useRef(null);
  const busy = Boolean(snap.busy);
  return (
    <>
      <section className="empty ed-empty" data-active={dragging ? "" : undefined} data-busy={busy ? "true" : undefined}>
        <div className="empty-body">
          <Mark size={32} className="ed-mark" />
          <p className="empty-text">{tr("Crop, resize, adjust, apply filters, blur, redact, draw, add shapes and text, pick colors and export as JPEG, PNG, WebP or AVIF.")}</p>
          <div className="empty-actions">
            <Button variant="secondary" size="lg" icon="upload" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? tr("Opening…") : tr("Choose image")}
            </Button>
          </div>
          <ul className="empty-hints">
            <li>{tr("Drop an image here")}</li>
            <li>{tr("Paste with Ctrl+V")}</li>
            <li>{tr("JPEG, PNG, WebP, AVIF, GIF, SVG and HEIC")}</li>
          </ul>
          {snap.error ? <LoadError ed={ed} snap={snap} /> : null}
        </div>
        <input
          ref={input}
          className="visually-hidden"
          type="file"
          accept="image/*,.heic,.heif"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const files = [...e.target.files];
            e.target.value = "";
            if (files.length) onFiles(files);
          }}
        />
      </section>
      <Inspector>
        <NewCanvas ed={ed} busy={busy} />
      </Inspector>
    </>
  );
}

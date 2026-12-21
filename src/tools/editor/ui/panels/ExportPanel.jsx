import { useEffect, useMemo, useState } from "react";
import { num, tr } from "../../../../i18n/core.js";
import { formatBytes } from "../../../../engine/format.js";
import { FORMATS, mimeOf, usesQuality } from "../../../../engine/options.js";
import { saveBlob } from "../../../../shared/download.js";
import { sendTo } from "../../../../shared/handoff.js";
import { TopbarPrimary } from "../../../../app/slots.jsx";
import Button from "../../../../ui/Button.jsx";
import Field from "../../../../ui/Field.jsx";
import { InspectorSection } from "../../../../ui/InspectorSection.jsx";
import Segmented from "../../../../ui/Segmented.jsx";
import Slider from "../../../../ui/Slider.jsx";
import WeightBar from "../../../../ui/WeightBar.jsx";
import { editedBase, maxSideFor, scaledDims, searchQuality, targetBytes } from "../../lib/exportCalc.js";
import PanelShell, { Notice } from "./PanelShell.jsx";

const FORMAT_OPTIONS = FORMATS.filter((f) => f.id !== "keep").map((f) => ({ id: f.id, label: f.label }));
const SCALES = [100, 75, 50, 25];
const canCopy = () => typeof ClipboardItem !== "undefined" && Boolean(navigator.clipboard?.write);

/** One real encode (or a short search for a target size) through the shared worker pool. */
async function encode(ed, x) {
  const file = await ed.exportFile();
  const pool = ed.getPool();
  const base = { format: x.format, quality: x.quality, pngMode: x.pngMode, colors: x.colors, maxSide: x.maxSide };
  if (!x.limit || !usesQuality(base.format)) {
    const r = await pool.run(file, base);
    return { bytes: r.bytes, quality: x.quality, fits: true };
  }
  const runs = new Map();
  const size = async (q) => {
    const r = await pool.run(file, { ...base, quality: q });
    runs.set(q, r.bytes);
    return r.bytes.byteLength;
  };
  const found = await searchQuality(size, x.limit, { shouldStop: x.stop });
  return { bytes: runs.get(found.quality), quality: found.quality, fits: found.fits };
}

function useEstimate(ed, x, key) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const out = await encode(ed, { ...x, stop: () => stale });
        if (!stale) setResult({ key, ...out });
      } catch (error) {
        if (!stale) setResult({ key, error: error?.message || String(error) });
      }
    }, 450);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [ed, x, key]);
  return result?.key === key ? result : null;
}

function Result({ ready, x, doc, snap }) {
  if (!ready) {
    return (
      <p className="ed-result" role="status">
        <span className="ed-spinner" aria-hidden="true" />
        {tr("Estimating the file size…")}
      </p>
    );
  }
  if (ready.error) return <Notice role="alert">{ready.error}</Notice>;
  const original = doc.file?.size;
  const dims = scaledDims(snap.width, snap.height, x.scale);
  const after = ready.bytes.byteLength;
  return (
    <>
      {original ? (
        <WeightBar before={original} after={after} label={tr("Estimated size")} />
      ) : (
        <p className="ed-size num">{formatBytes(after)}</p>
      )}
      <dl className="ed-facts">
        <div>
          <dt>{tr("Size")}</dt>
          <dd className="num">{tr("{w} × {h} px", { w: num(dims.w), h: num(dims.h) })}</dd>
        </div>
      </dl>
      {x.limit && !ready.fits ? <Notice>{tr("Even the lowest quality is larger than your target. Try a smaller scale.")}</Notice> : null}
    </>
  );
}

function Extras({ ed, flash }) {
  async function copy() {
    const file = await ed.exportFile();
    await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
    flash(tr("Copied to the clipboard."));
  }
  async function send(id) {
    sendTo(id, [await ed.exportFile()]);
  }
  return (
    <div className="ed-row ed-wrap">
      {canCopy() ? (
        <Button variant="secondary" icon="copy" onClick={() => copy().catch((e) => flash(e.message))}>
          {tr("Copy image")}
        </Button>
      ) : null}
      <Button variant="secondary" icon="convert" onClick={() => send("convert")}>
        {tr("Send to Convert")}
      </Button>
      <Button variant="secondary" icon="svg" onClick={() => send("svg")}>
        {tr("Trace to SVG")}
      </Button>
    </div>
  );
}

function FormatOptions({ x, set, ready, transparent }) {
  const lossy = usesQuality(x.format);
  const chosen = x.limit && ready && !ready.error ? ready.quality : x.quality;
  return (
    <>
      {x.format === "png" ? (
        <>
          <Segmented
            fill
            label={tr("PNG type")}
            options={[
              { id: "lossless", label: tr("Lossless") },
              { id: "reduce", label: tr("Fewer colors") },
            ]}
            value={x.pngMode}
            onChange={(pngMode) => set({ pngMode })}
          />
          {x.pngMode === "reduce" ? <Slider label={tr("Colors")} value={x.colors} min={2} max={256} onChange={(colors) => set({ colors })} /> : null}
        </>
      ) : null}
      {lossy ? <Slider label={tr("Quality")} value={chosen} min={1} max={100} disabled={Boolean(x.limit)} format={(v) => `${v}`} onChange={(quality) => set({ quality })} /> : null}
      {x.format === "jpeg" && transparent ? <p className="ed-hint">{tr("JPEG has no transparency, so see-through areas turn white.")}</p> : null}
    </>
  );
}

function TargetField({ x, set }) {
  if (x.format === "png") return <p className="ed-hint">{tr("A target size works with JPEG, WebP and AVIF.")}</p>;
  return (
    <div className="field">
      <label className="field-label" htmlFor="ed-target">
        {tr("Target file size (optional)")}
      </label>
      <div className="ed-row">
        <input id="ed-target" className="input num" inputMode="decimal" placeholder={tr("No limit")} value={x.target} onChange={(e) => set({ target: e.target.value })} />
        <select className="input ed-unit" aria-label={tr("Unit")} value={x.unit} onChange={(e) => set({ unit: e.target.value })}>
          <option value="kB">kB</option>
          <option value="MB">MB</option>
        </select>
      </div>
    </div>
  );
}

export default function ExportPanel({ ed, snap }) {
  const x0 = ed.prefs.export;
  const [note, setNote] = useState("");
  const doc = ed.doc;
  const limit = targetBytes(x0.target, x0.unit);
  const maxSide = maxSideFor(snap.width, snap.height, x0.scale);
  const x = useMemo(() => ({ ...x0, limit, maxSide }), [x0, limit, maxSide]);
  const key = [ed.bitmapId(doc.bitmap), x.format, x.quality, x.pngMode, x.colors, x.maxSide, limit].join("|");
  const ready = useEstimate(ed, x, key);
  const transparent = useMemo(() => ed.hasTransparency(doc.bitmap), [ed, doc.bitmap]);
  const set = (patch) => ed.setPref("export", patch);
  const filename = `${editedBase(doc.name)}.${FORMATS.find((f) => f.id === x.format).ext}`;
  const done = Boolean(ready && !ready.error);

  function download() {
    if (!done) return;
    saveBlob(new Blob([ready.bytes], { type: mimeOf(x.format) }), filename);
    ed.markSaved();
    setNote(tr("Saved {name}", { name: filename }));
  }

  useEffect(() => {
    ed.setExportShortcut(download);
    return () => ed.setExportShortcut(null);
  });

  return (
    <>
      <TopbarPrimary>
        <Button variant="primary" icon="download" disabled={!done} aria-busy={!ready} onClick={download}>
          {tr("Download")}
        </Button>
      </TopbarPrimary>
      <PanelShell
        title={tr("Export")}
        hint={tr("Choose a format and size. The estimate comes from a real export of your image.")}
        after={
          <>
            <InspectorSection title={tr("Estimated size")}>
              <Result ready={ready} x={x} doc={doc} snap={snap} />
            </InspectorSection>
            <InspectorSection title={tr("Send or copy")}>
              <Extras ed={ed} flash={setNote} />
              <p className="ed-hint" role="status">
                {note}
              </p>
            </InspectorSection>
          </>
        }
      >
        <Field label={tr("Format")}>
          <Segmented fill label={tr("Format")} options={FORMAT_OPTIONS} value={x.format} onChange={(format) => set({ format })} />
        </Field>
        <FormatOptions x={x} set={set} ready={ready} transparent={transparent} />
        <Field label={tr("Scale")}>
          <Segmented fill label={tr("Scale")} options={SCALES.map((s) => ({ id: String(s), label: `${s}%` }))} value={String(x.scale)} onChange={(s) => set({ scale: Number(s) })} />
        </Field>
        {usesQuality(x.format) || x.format === "png" ? <TargetField x={x} set={set} /> : null}
      </PanelShell>
    </>
  );
}

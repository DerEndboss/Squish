import { useEffect, useRef, useState } from "react";
import { tr } from "../../../i18n/core.js";
import { ToolButton } from "../shared/ui.jsx";
import { PALETTE, cssColor, hexToHsv, hsvToHex, normalizeHex } from "./color.js";

const trimNumber = (v) => String(Math.round(v * 100) / 100);

/** A number input that applies on Enter or blur, steps with the arrow keys (Shift for 10 times as much). */
export function NumberField({ label, value, onCommit, step = 1, min, max, suffix, disabled }) {
  const [draft, setDraft] = useState(null);
  const shown = draft ?? (value === null || value === undefined ? "" : trimNumber(value));
  const clamp = (v) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
  const apply = (text) => {
    const n = Number(String(text).replace(",", "."));
    setDraft(null);
    if (text !== "" && Number.isFinite(n) && n !== value) onCommit(clamp(n));
  };
  const onKey = (e) => {
    if (e.key === "Enter") apply(e.currentTarget.value);
    else if (e.key === "Escape") setDraft(null);
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const base = Number(shown) || 0;
      const delta = (e.key === "ArrowUp" ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
      setDraft(null);
      onCommit(clamp(Math.round((base + delta) * 1000) / 1000));
    }
  };
  return (
    <label className="draw-num">
      <span className="draw-num-label">{label}</span>
      <span className="draw-num-box">
        <input
          type="text"
          inputMode="decimal"
          className="input draw-num-input num"
          value={shown}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => apply(e.target.value)}
          onKeyDown={onKey}
          onFocus={(e) => e.target.select()}
        />
        {suffix ? <span className="draw-num-suffix">{suffix}</span> : null}
      </span>
    </label>
  );
}

function useCanvasPaint(ref, paint, deps) {
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext?.("2d");
    if (ctx) paint(ctx, canvas.width, canvas.height);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

function SvArea({ hsv, onChange }) {
  const ref = useRef(null);
  useCanvasPaint(
    ref,
    (ctx, w, h) => {
      const img = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const hex = hsvToHex({ h: hsv.h, s: x / (w - 1), v: 1 - y / (h - 1) });
          const i = (y * w + x) * 4;
          img.data[i] = parseInt(hex.slice(1, 3), 16);
          img.data[i + 1] = parseInt(hex.slice(3, 5), 16);
          img.data[i + 2] = parseInt(hex.slice(5, 7), 16);
          img.data[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    [hsv.h],
  );
  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    onChange({ ...hsv, s: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), v: 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) });
  };
  const onKey = (e) => {
    const k = e.shiftKey ? 0.1 : 0.02;
    const d = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, k], ArrowDown: [0, -k] }[e.key];
    if (!d) return;
    e.preventDefault();
    onChange({ ...hsv, s: Math.min(1, Math.max(0, hsv.s + d[0])), v: Math.min(1, Math.max(0, hsv.v + d[1])) });
  };
  return (
    <div
      className="draw-sv"
      tabIndex={0}
      role="slider"
      aria-label={tr("Saturation and brightness")}
      aria-valuetext={`${Math.round(hsv.s * 100)}%, ${Math.round(hsv.v * 100)}%`}
      aria-valuenow={Math.round(hsv.v * 100)}
      onKeyDown={onKey}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pick(e);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && pick(e)}
    >
      <canvas ref={ref} width="96" height="64" />
      <span className="draw-sv-thumb" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} />
    </div>
  );
}

function HueBar({ hsv, onChange }) {
  const ref = useRef(null);
  useCanvasPaint(
    ref,
    (ctx, w, h) => {
      const img = ctx.createImageData(w, h);
      for (let x = 0; x < w; x++) {
        const hex = hsvToHex({ h: (x / (w - 1)) * 359.99, s: 1, v: 1 });
        for (let y = 0; y < h; y++) {
          const i = (y * w + x) * 4;
          img.data[i] = parseInt(hex.slice(1, 3), 16);
          img.data[i + 1] = parseInt(hex.slice(3, 5), 16);
          img.data[i + 2] = parseInt(hex.slice(5, 7), 16);
          img.data[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    [],
  );
  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    onChange({ ...hsv, h: Math.min(359.99, Math.max(0, ((e.clientX - r.left) / r.width) * 360)) });
  };
  return (
    <div
      className="draw-hue"
      tabIndex={0}
      role="slider"
      aria-label={tr("Hue")}
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={Math.round(hsv.h)}
      onKeyDown={(e) => {
        const d = { ArrowLeft: -4, ArrowRight: 4 }[e.key];
        if (d) {
          e.preventDefault();
          onChange({ ...hsv, h: (hsv.h + d + 360) % 360 });
        }
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pick(e);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && pick(e)}
    >
      <canvas ref={ref} width="120" height="1" />
      <span className="draw-hue-thumb" style={{ left: `${(hsv.h / 360) * 100}%` }} />
    </div>
  );
}

function Picker({ value, onChange }) {
  const [state, setState] = useState({ hex: value, hsv: hexToHsv(value) });
  if (value !== state.hex && normalizeHex(value)) setState({ hex: value, hsv: hexToHsv(value) });
  const emit = (hsv) => {
    const hex = hsvToHex(hsv);
    setState({ hex, hsv });
    onChange(hex);
  };
  return (
    <div className="draw-picker">
      <SvArea hsv={state.hsv} onChange={emit} />
      <HueBar hsv={state.hsv} onChange={emit} />
    </div>
  );
}

function Swatches({ value, onChange }) {
  return (
    <div className="draw-swatches" role="group" aria-label={tr("Palette")}>
      {PALETTE.map((c) => (
        <button key={c} type="button" className="draw-swatch" style={{ background: c }} aria-label={c} aria-pressed={value === c} onClick={() => onChange(c)} />
      ))}
    </div>
  );
}

function SwatchButton({ label, value, open, onClick }) {
  const none = value === "none";
  const mixed = value === "mixed";
  return (
    <button
      type="button"
      className="draw-swatch-btn"
      data-none={none ? "true" : undefined}
      data-mixed={mixed ? "true" : undefined}
      style={{ background: none || mixed ? undefined : cssColor(value) }}
      aria-expanded={open}
      aria-label={tr("{what}: choose a color", { what: label })}
      onClick={onClick}
    />
  );
}

// "none" and "mixed" stay in the model; the field shows them as a translated placeholder over an empty value.
function colorText(value) {
  return value === "mixed" || value === "none" ? "" : value;
}

function colorPlaceholder(value) {
  if (value === "mixed") return tr("Mixed");
  return value === "none" ? tr("None") : "#rrggbb";
}

function isNoneWord(text) {
  const word = text.trim().toLowerCase();
  return word === "none" || word === tr("None").toLowerCase();
}

/** Color row: swatch (opens the picker), hex field, "none". value is a color, "none" or "mixed". */
export function ColorField({ label, value, onChange, allowNone = true, bare = false }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const shown = draft ?? colorText(value);
  const commit = (text) => {
    setDraft(null);
    const n = normalizeHex(text);
    if (n) onChange(n);
    else if (allowNone && isNoneWord(text)) onChange("none");
  };
  return (
    <div className="draw-color">
      <div className="draw-color-row">
        <SwatchButton label={label} value={value} open={open} onClick={() => setOpen((o) => !o)} />
        {bare ? null : <span className="draw-color-label">{label}</span>}
        <input
          className="input draw-hex"
          value={shown}
          placeholder={colorPlaceholder(value)}
          aria-label={tr("{what} as hex", { what: label })}
          spellCheck="false"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && commit(e.currentTarget.value)}
        />
        {allowNone ? <ToolButton tip={false} icon="x" label={tr("Remove {what}", { what: label })} pressed={value === "none"} onClick={() => onChange("none")} /> : null}
      </div>
      {open ? (
        <div className="draw-color-panel">
          <Picker value={normalizeHex(value) || "#e5322d"} onChange={onChange} />
          <Swatches value={value} onChange={onChange} />
        </div>
      ) : null}
    </div>
  );
}

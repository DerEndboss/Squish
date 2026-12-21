import { useEffect, useMemo, useRef } from "react";
import { msg, tr } from "../../../../i18n/core.js";
import Slider from "../../../../ui/Slider.jsx";
import { FILTER_IDS, applyFilter } from "../../lib/pixels.js";
import { apply, isChanged, reset, setAmount, setFilter } from "../../tools/filters.js";
import PanelShell, { ApplyBar, CompareButton } from "./PanelShell.jsx";

const NAMES = {
  mono: msg("Mono"),
  noir: msg("Noir"),
  warm: msg("Warm"),
  cool: msg("Cool"),
  fade: msg("Fade"),
  vivid: msg("Vivid"),
  sepia: msg("Sepia"),
  matte: msg("Matte"),
  posterize: msg("Poster"),
  invert: msg("Invert"),
};

function Thumb({ base, id, active, label, onPick }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !base) return;
    const copy = new ImageData(new Uint8ClampedArray(base.data), base.width, base.height);
    if (id) applyFilter(copy, id, 1);
    canvas.width = copy.width;
    canvas.height = copy.height;
    canvas.getContext("2d").putImageData(copy, 0, 0);
  }, [base, id]);
  return (
    <button type="button" className="ed-thumb" aria-pressed={active} onClick={onPick}>
      <canvas ref={ref} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

export default function FiltersPanel({ ed, snap }) {
  const s = ed.s;
  const bitmap = ed.doc?.bitmap;
  // a small copy of the image, rebuilt only when the image itself changes
  const base = useMemo(() => (bitmap ? ed.thumbnail(112) : null), [ed, bitmap]);
  return (
    <PanelShell
      title={tr("Filters")}
      hint={tr("One click for a look. Use the slider to make it stronger or softer.")}
      actions={<ApplyBar canApply={isChanged(ed)} onApply={() => apply(ed)} onReset={() => reset(ed)} />}
    >
      <div className="ed-thumbs">
        <Thumb base={base} id={null} label={tr("Original")} active={!s.id} onPick={() => setFilter(ed, null)} />
        {FILTER_IDS.map((id) => (
          <Thumb key={id} base={base} id={id} label={tr(NAMES[id])} active={s.id === id} onPick={() => setFilter(ed, id)} />
        ))}
      </div>
      <Slider label={tr("Intensity")} value={s.amount} min={0} max={100} disabled={!s.id} format={(v) => `${v}%`} onChange={(v) => setAmount(ed, v)} />
      <CompareButton ed={ed} disabled={!snap.previewing} />
    </PanelShell>
  );
}

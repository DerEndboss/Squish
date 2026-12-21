import { useCallback, useEffect, useRef, useState } from "react";
import { fixed, tr } from "../../i18n/core.js";
import { formatBytes } from "../../engine/format.js";
import Button, { IconButton } from "../../ui/Button.jsx";
import WeightBar from "../../ui/WeightBar.jsx";
import { frameGeometry, frameOffset, panBy, positionForKey, positionFromPointer } from "./compareMath.js";

/** Size of an element, kept in state through a ResizeObserver (the callback runs outside render and effects). */
function useBox() {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const ref = useCallback((node) => {
    if (!node) return undefined;
    const observer = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [box, ref];
}

function Tag({ side, label, size }) {
  return (
    <span className="cv-tag" data-side={side}>
      <b>{label}</b>
      <span className="num">{formatBytes(size)}</span>
    </span>
  );
}

function Layer({ url, alt, geo, offset }) {
  return (
    <div className="cv-compare-frame" style={{ width: geo.frameW, height: geo.frameH, transform: `translate(${offset.x}px, ${offset.y}px)` }}>
      <img src={url} alt={alt} draggable={false} />
    </div>
  );
}

/** Pointer handling: a drag on the handle (or anywhere when fitted) moves the divider, a drag on a zoomed picture pans it. */
function useDrag({ geo, setPos, setPan }) {
  const drag = useRef(null);
  const down = (e) => {
    const onHandle = Boolean(e.target.closest(".cv-compare-handle"));
    drag.current = { mode: onHandle || !geo.canPan ? "divider" : "pan", x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (drag.current.mode === "divider") move(e);
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    if (d.mode === "divider") {
      const rect = e.currentTarget.getBoundingClientRect();
      setPos(positionFromPointer(e.clientX, rect.left, rect.width));
      return;
    }
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    d.x = e.clientX;
    d.y = e.clientY;
    setPan((pan) => panBy(pan, dx, dy, geo));
  };
  const up = () => {
    drag.current = null;
  };
  return { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up };
}

function Viewer({ data, zoomed, pos, setPos }) {
  const [box, boxRef] = useBox();
  const [pan, setPan] = useState({ x: 0.5, y: 0.5 });
  const geo = frameGeometry({ imgW: data.width, imgH: data.height, boxW: box.w, boxH: box.h, zoomed });
  const offset = frameOffset(geo, pan);
  const drag = useDrag({ geo, setPos, setPan });
  const onKey = (e) => {
    const next = positionForKey(pos, e.key, e.shiftKey);
    if (next === null) return;
    e.preventDefault();
    setPos(next);
  };
  return (
    <div className="cv-compare-box" ref={boxRef}>
      <div className="cv-compare-view" style={{ width: geo.viewW, height: geo.viewH }} data-pan={geo.canPan || undefined} {...drag}>
        <Layer url={data.afterUrl} alt={tr("Result")} geo={geo} offset={offset} />
        <div className="cv-compare-clip" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <Layer url={data.beforeUrl} alt={tr("Original")} geo={geo} offset={offset} />
        </div>
        <Tag side="before" label={tr("Original")} size={data.beforeSize} />
        <Tag side="after" label={tr("Result")} size={data.afterSize} />
        <div className="cv-compare-handle" style={{ left: `${pos}%` }}>
          <span
            className="cv-compare-grip"
            role="slider"
            tabIndex={0}
            aria-label={tr("Comparison position")}
            aria-orientation="horizontal"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pos)}
            aria-valuetext={tr("{n}% original, the rest result", { n: fixed(pos, 0) })}
            data-grip
            onKeyDown={onKey}
          />
        </div>
      </div>
    </div>
  );
}

/** Original and result in one picture with a draggable divider, in a Workbench dialog. */
export default function CompareDialog({ data, onClose, onDownload }) {
  const dialog = useRef(null);
  const [zoomed, setZoomed] = useState(false);
  const [pos, setPos] = useState(50);
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    el?.querySelector("[data-grip]")?.focus();
  }, []);
  const close = () => dialog.current?.close();
  return (
    <dialog ref={dialog} className="dialog cv-compare" aria-labelledby="compare-title" onClose={onClose} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="cv-compare-shell">
        <header className="cv-compare-head">
          <div className="cv-compare-title">
            <h2 id="compare-title">{data.name}</h2>
            <p className="num muted">{data.dims}</p>
          </div>
          <div className="cv-compare-tools">
            <Button size="sm" aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}>
              {zoomed ? tr("Fit") : tr("100%")}
            </Button>
            <Button size="sm" icon="download" onClick={onDownload}>
              {tr("Download")}
            </Button>
            <IconButton icon="x" label={tr("Close")} onClick={close} />
          </div>
        </header>
        <Viewer key={zoomed ? "zoom" : "fit"} data={data} zoomed={zoomed} pos={pos} setPos={setPos} />
        <footer className="cv-compare-foot">
          <WeightBar size="md" before={data.beforeSize} after={data.afterSize} />
          <p className="muted">{tr("Drag the divider or use the arrow keys.")}</p>
        </footer>
      </div>
    </dialog>
  );
}
